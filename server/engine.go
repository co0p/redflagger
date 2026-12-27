package main

import (
	"context"
	"fmt"
	"strings"
)

type AnalysisEngine interface {
	Analyze(context.Context, string) (AnalysisResult, error)
	Mode() string
	ModelName() string
}

type mockEngine struct{}

func (mockEngine) Mode() string      { return "mock" }
func (mockEngine) ModelName() string { return "mock" }

func (mockEngine) Analyze(_ context.Context, text string) (AnalysisResult, error) {
	lower := strings.ToLower(text)
	var flag *RedFlag
	switch {
	case strings.Contains(lower, "soulmate"), strings.Contains(lower, "love of my life"), strings.Contains(lower, "never felt this way"):
		flag = &RedFlag{Category: "love-bombing", Severity: SeverityHigh, Confidence: 0.75, Snippet: "soulmate", Explanation: "Mock engine: grand declarations of love very early on can be a sign of love-bombing."}
	case strings.Contains(lower, "never happened"), strings.Contains(lower, "you're crazy"), strings.Contains(lower, "you are crazy"), strings.Contains(lower, "imagining things"):
		flag = &RedFlag{Category: "gaslighting", Severity: SeverityHigh, Confidence: 0.75, Snippet: "never happened", Explanation: "Mock engine: denying your reality can be gaslighting."}
	case strings.Contains(lower, "money"), strings.Contains(lower, "$"), strings.Contains(lower, "cash"), strings.Contains(lower, "rent"):
		flag = &RedFlag{Category: "financial-request", Severity: SeverityHigh, Confidence: 0.75, Snippet: "money", Explanation: "Mock engine: urgent requests for money are a common sign of a financial scam."}
	}
	result := AnalysisResult{Flags: []RedFlag{}, Source: SourceRemote, Model: "mock"}
	if flag != nil {
		result.Flags = []RedFlag{*flag}
	}
	return normalizeResult(result), nil
}

type Config struct {
	ModelPath       string
	ModelName       string
	ContextSize     int
	Port            string
	AdminToken      string
	TokenStorePath  string
	LLMServerBinary string
	WebDir          string
}

func engineFromConfig(cfg Config) (AnalysisEngine, func() error, error) {
	model := strings.TrimSpace(cfg.ModelPath)
	if model == "" || strings.EqualFold(model, "none") || strings.EqualFold(model, "mock") {
		return mockEngine{}, func() error { return nil }, nil
	}
	if cfg.ModelName == "" {
		parts := strings.Split(model, "/")
		cfg.ModelName = parts[len(parts)-1]
	}
	if cfg.ContextSize <= 0 {
		cfg.ContextSize = 4096
	}
	if cfg.LLMServerBinary == "" {
		cfg.LLMServerBinary = "llama-server"
	}
	child, err := startLLMServer(cfg)
	if err != nil {
		return nil, nil, fmt.Errorf("start llama-server: %w", err)
	}
	return &llamaEngine{baseURL: "http://127.0.0.1:8081", modelName: cfg.ModelName, process: child}, child.Stop, nil
}
