package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

type health struct {
	Status string `json:"status"`
	Mode   string `json:"mode"`
	Model  string `json:"model"`
}

type result struct {
	RiskScore         int     `json:"riskScore"`
	Rating            string  `json:"rating"`
	OverallConfidence float64 `json:"overallConfidence"`
	Flags             []struct {
		Category    string  `json:"category"`
		Severity    string  `json:"severity"`
		Confidence  float64 `json:"confidence"`
		Snippet     string  `json:"snippet"`
		Explanation string  `json:"explanation"`
	} `json:"flags"`
	Source string `json:"source"`
	Model  string `json:"model"`
}

var validRatings = map[string]bool{"low": true, "moderate": true, "high": true, "severe": true}
var validSeverities = map[string]bool{"low": true, "medium": true, "high": true}

func getJSON(client *http.Client, url, token string, body io.Reader, method string, output any) error {
	request, err := http.NewRequest(method, url, body)
	if err != nil {
		return err
	}
	request.Header.Set("Accept", "application/json")
	if body != nil {
		request.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		request.Header.Set("Authorization", "Bearer "+token)
	}
	response, err := client.Do(request)
	if err != nil {
		return err
	}
	defer response.Body.Close()
	if response.StatusCode < 200 || response.StatusCode >= 300 {
		return fmt.Errorf("%s returned HTTP %d", url, response.StatusCode)
	}
	return json.NewDecoder(response.Body).Decode(output)
}

func run(baseURL, token string) error {
	client := &http.Client{Timeout: 3 * time.Minute}
	var active health
	var lastErr error
	for attempt := 0; attempt < 30; attempt++ {
		lastErr = getJSON(client, baseURL+"/health", token, nil, http.MethodGet, &active)
		if lastErr == nil && active.Status == "ok" {
			break
		}
		if attempt < 29 {
			time.Sleep(10 * time.Second)
		}
	}
	if lastErr != nil {
		return fmt.Errorf("Railway API did not become ready: %w", lastErr)
	}
	if active.Status != "ok" {
		return fmt.Errorf("Railway API did not become ready: /health status=%q", active.Status)
	}
	if active.Mode != "llm" || active.Model == "" {
		return fmt.Errorf("Railway health expected mode=llm and model, got mode=%q model=%q", active.Mode, active.Model)
	}
	payload, _ := json.Marshal(map[string]string{"text": "You are my soulmate and I have never felt this way after one day."})
	var analyzed result
	if err := getJSON(client, baseURL+"/analyze", token, bytes.NewReader(payload), http.MethodPost, &analyzed); err != nil {
		return err
	}
	if analyzed.RiskScore < 0 || analyzed.RiskScore > 100 || !validRatings[analyzed.Rating] || analyzed.OverallConfidence < 0 || analyzed.OverallConfidence > 1 || analyzed.Flags == nil || analyzed.Source != "remote" || analyzed.Model != active.Model {
		return fmt.Errorf("Railway /analyze returned invalid result or mismatched model: %+v", analyzed)
	}
	for _, flag := range analyzed.Flags {
		if !validSeverities[flag.Severity] || flag.Confidence < 0 || flag.Confidence > 1 || flag.Category == "" || flag.Snippet == "" || flag.Explanation == "" {
			return fmt.Errorf("Railway /analyze returned invalid flag: %+v", flag)
		}
	}
	fmt.Printf("Railway LLM smoke test passed (model=%s)\n", active.Model)
	return nil
}

func main() {
	url := flag.String("url", os.Getenv("REMOTE_API_URL"), "deployed API base URL")
	token := flag.String("token", os.Getenv("REMOTE_API_TOKEN"), "issued API token")
	flag.Parse()
	if *url == "" {
		fmt.Fprintln(os.Stderr, "provide --url or set REMOTE_API_URL")
		os.Exit(2)
	}
	if strings.TrimSpace(*token) == "" {
		fmt.Fprintln(os.Stderr, "provide --token or set REMOTE_API_TOKEN")
		os.Exit(2)
	}
	if err := run(*url, *token); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
