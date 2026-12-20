package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"sync"
	"time"
)

const llamaServerPort = "8081"

type managedProcess struct {
	command *exec.Cmd
	done    chan struct{}
	mu      sync.RWMutex
	err     error
}

func startLLMServer(cfg Config) (*managedProcess, error) {
	port := llamaServerPort
	modelPath, err := filepath.Abs(cfg.ModelPath)
	if err != nil {
		return nil, fmt.Errorf("resolve model path: %w", err)
	}
	command := exec.Command(cfg.LLMServerBinary,
		"--model", modelPath,
		"--host", "127.0.0.1",
		"--port", port,
		"--ctx-size", strconv.Itoa(cfg.ContextSize),
		"--alias", cfg.ModelName,
		"--no-webui",
	)
	command.Stdout = os.Stdout
	command.Stderr = os.Stderr
	if err := command.Start(); err != nil {
		return nil, err
	}
	child := &managedProcess{command: command, done: make(chan struct{})}
	go func() {
		waitErr := command.Wait()
		child.mu.Lock()
		child.err = waitErr
		child.mu.Unlock()
		close(child.done)
	}()

	client := &http.Client{Timeout: 2 * time.Second}
	deadline := time.NewTimer(4 * time.Minute)
	defer deadline.Stop()
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	for {
		request, err := http.NewRequest(http.MethodGet, "http://127.0.0.1:"+port+"/health", nil)
		if err != nil {
			_ = child.Stop()
			return nil, fmt.Errorf("create llama-server health request: %w", err)
		}
		response, err := client.Do(request)
		if err == nil {
			response.Body.Close()
			if response.StatusCode == http.StatusOK {
				return child, nil
			}
		}
		select {
		case <-child.done:
			processErr := child.ExitError()
			if processErr == nil {
				processErr = fmt.Errorf("process exited before readiness")
			}
			return nil, fmt.Errorf("llama-server exited before readiness: %w", processErr)
		case <-deadline.C:
			_ = child.Stop()
			return nil, fmt.Errorf("timed out waiting for llama-server model readiness")
		case <-ticker.C:
		}
	}
}

func (p *managedProcess) Stop() error {
	if p == nil || p.command == nil || p.command.Process == nil {
		return nil
	}
	_ = p.command.Process.Signal(os.Interrupt)
	select {
	case <-p.done:
		return nil
	case <-time.After(8 * time.Second):
		_ = p.command.Process.Kill()
		select {
		case <-p.done:
			return nil
		case <-time.After(2 * time.Second):
			return fmt.Errorf("llama-server process did not stop")
		}
	}
}

func (p *managedProcess) Alive() bool {
	if p == nil {
		return false
	}
	select {
	case <-p.done:
		return false
	default:
		return true
	}
}

func (p *managedProcess) ExitError() error {
	if p == nil {
		return nil
	}
	p.mu.RLock()
	defer p.mu.RUnlock()
	return p.err
}

type llamaEngine struct {
	baseURL   string
	modelName string
	client    *http.Client
	process   *managedProcess
}

func (e *llamaEngine) Mode() string      { return "llm" }
func (e *llamaEngine) ModelName() string { return e.modelName }
func (e *llamaEngine) Healthy() bool     { return e.process == nil || e.process.Alive() }

func (e *llamaEngine) Analyze(ctx context.Context, text string) (AnalysisResult, error) {
	if !e.Healthy() {
		return AnalysisResult{}, fmt.Errorf("llama-server process is not running: %w", e.process.ExitError())
	}
	messages := []chatMessage{{Role: "system", Content: buildSystemPrompt(e.modelName)}, {Role: "user", Content: "Message to analyze:\n\n" + text}}
	var lastErr error
	for attempt := 0; attempt < 2; attempt++ {
		temperature := 0.1
		if attempt == 1 {
			temperature = 0
		}
		response, err := e.complete(ctx, messages, temperature)
		if err != nil {
			return AnalysisResult{}, fmt.Errorf("call LLM (attempt %d): %w", attempt+1, err)
		}
		result, err := extractAnalysisJSON(response)
		if err == nil {
			result.Source = SourceRemote
			result.Model = e.modelName
			if validationErr := validateResult(result); validationErr == nil {
				return normalizeResult(result), nil
			} else {
				err = validationErr
			}
		}
		lastErr = err
		messages = append(messages,
			chatMessage{Role: "assistant", Content: response},
			chatMessage{Role: "user", Content: fmt.Sprintf("Your previous response did not match the required JSON schema (%v). Reply with ONLY the corrected JSON object.", err)},
		)
	}
	return AnalysisResult{}, fmt.Errorf("LLM returned invalid analysis after retry: %w", lastErr)
}

func (e *llamaEngine) complete(ctx context.Context, messages []chatMessage, temperature float64) (string, error) {
	client := e.client
	if client == nil {
		client = &http.Client{Timeout: 3 * time.Minute}
	}
	requestBody := chatCompletionRequest{Model: e.modelName, Messages: messages, Temperature: temperature, MaxTokens: 1200}
	body, err := json.Marshal(requestBody)
	if err != nil {
		return "", err
	}
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, e.baseURL+"/v1/chat/completions", bytes.NewReader(body))
	if err != nil {
		return "", err
	}
	request.Header.Set("Content-Type", "application/json")
	response, err := client.Do(request)
	if err != nil {
		return "", fmt.Errorf("call local llama-server: %w", err)
	}
	defer response.Body.Close()
	if response.StatusCode < 200 || response.StatusCode >= 300 {
		return "", fmt.Errorf("llama-server returned HTTP %d", response.StatusCode)
	}
	var completion chatCompletionResponse
	if err := json.NewDecoder(response.Body).Decode(&completion); err != nil {
		return "", fmt.Errorf("decode llama-server completion: %w", err)
	}
	if len(completion.Choices) == 0 {
		return "", fmt.Errorf("llama-server returned no choices")
	}
	return completion.Choices[0].Message.Content, nil
}
