package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestHealthReportsMockEngine(t *testing.T) {
	handler := newHandler(Config{}, mockEngine{})
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/health", nil))

	if response.Code != http.StatusOK {
		t.Fatalf("status = %d; want 200", response.Code)
	}
	var health Health
	if err := json.Unmarshal(response.Body.Bytes(), &health); err != nil {
		t.Fatal(err)
	}
	if health != (Health{Status: "ok", Mode: "mock", Model: "mock"}) {
		t.Fatalf("health = %+v", health)
	}
}

func TestAPIAliasesPreserveHealthAndAnalysisRoutes(t *testing.T) {
	handler := newHandler(Config{}, mockEngine{})

	healthResponse := httptest.NewRecorder()
	handler.ServeHTTP(healthResponse, httptest.NewRequest(http.MethodGet, "/api/health", nil))
	if healthResponse.Code != http.StatusOK || !strings.Contains(healthResponse.Body.String(), `"mode":"mock"`) {
		t.Fatalf("/api/health status=%d body=%s", healthResponse.Code, healthResponse.Body.String())
	}

	analyzeResponse := httptest.NewRecorder()
	handler.ServeHTTP(analyzeResponse, httptest.NewRequest(http.MethodPost, "/api/analyze", strings.NewReader(`{"text":"You are my soulmate"}`)))
	if analyzeResponse.Code != http.StatusOK || !strings.Contains(analyzeResponse.Body.String(), `"source":"remote"`) {
		t.Fatalf("/api/analyze status=%d body=%s", analyzeResponse.Code, analyzeResponse.Body.String())
	}
}

func TestWebHandlerServesAssetsAndFallsBackToAppIndex(t *testing.T) {
	webDir := t.TempDir()
	if err := os.Mkdir(filepath.Join(webDir, "assets"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(webDir, "index.html"), []byte("app shell"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(webDir, "assets", "app.js"), []byte("app asset"), 0o644); err != nil {
		t.Fatal(err)
	}
	handler := newHandler(Config{WebDir: webDir}, mockEngine{})

	for _, test := range []struct {
		path string
		body string
	}{
		{path: "/", body: "app shell"},
		{path: "/settings", body: "app shell"},
		{path: "/assets/app.js", body: "app asset"},
	} {
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, httptest.NewRequest(http.MethodGet, test.path, nil))
		if response.Code != http.StatusOK || response.Body.String() != test.body {
			t.Errorf("GET %s status=%d body=%q; want 200 %q", test.path, response.Code, response.Body.String(), test.body)
		}
	}
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/missing.js", nil))
	if response.Code != http.StatusNotFound {
		t.Fatalf("missing asset status=%d; want 404", response.Code)
	}
}

func TestHealthReportsUnavailableLLM(t *testing.T) {
	engine := &llamaEngine{modelName: "qwen-test", process: &managedProcess{done: make(chan struct{})}}
	close(engine.process.done)
	response := httptest.NewRecorder()
	newHandler(Config{}, engine).ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/health", nil))
	if response.Code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d; want 503", response.Code)
	}
}

func TestAnalyzeReturnsCompatibleContractAndNormalizesScores(t *testing.T) {
	handler := newHandler(Config{}, mockEngine{})
	request := httptest.NewRequest(http.MethodPost, "/analyze", strings.NewReader(`{"text":"You are my soulmate"}`))
	request.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)

	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, body=%s", response.Code, response.Body.String())
	}
	var result AnalysisResult
	if err := json.Unmarshal(response.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	if result.RiskScore != 50 || result.Rating != "high" || result.Source != "remote" || result.Model != "mock" {
		t.Fatalf("unexpected analysis result: %+v", result)
	}
	if len(result.Flags) != 1 || result.Flags[0].Category != "love-bombing" {
		t.Fatalf("unexpected flags: %+v", result.Flags)
	}
}

func TestAnalyzeValidationAndBearerAuth(t *testing.T) {
	handler := newHandler(Config{Token: "secret"}, mockEngine{})
	for _, input := range []string{`{"text":"hi"}`, `{"text":"   "}`, `{}`, `{"text":4}`} {
		request := httptest.NewRequest(http.MethodPost, "/analyze", strings.NewReader(input))
		request.Header.Set("Authorization", "Bearer secret")
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, request)
		if response.Code != http.StatusUnprocessableEntity {
			t.Errorf("input %s: status = %d; want 422", input, response.Code)
		}
	}
	request := httptest.NewRequest(http.MethodGet, "/health", nil)
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	if response.Code != http.StatusUnauthorized {
		t.Fatalf("unauthenticated health status = %d; want 401", response.Code)
	}
}

func TestCORSAndNotFound(t *testing.T) {
	handler := newHandler(Config{}, mockEngine{})
	request := httptest.NewRequest(http.MethodOptions, "/analyze", nil)
	request.Header.Set("Origin", "https://app.example")
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	if response.Code != http.StatusNoContent || response.Header().Get("Access-Control-Allow-Origin") != "*" {
		t.Fatalf("preflight status=%d cors=%q", response.Code, response.Header().Get("Access-Control-Allow-Origin"))
	}
	if response.Header().Get("Access-Control-Allow-Methods") != "*" || response.Header().Get("Access-Control-Allow-Headers") != "*" {
		t.Fatal("CORS methods and headers should be permissive")
	}

	response = httptest.NewRecorder()
	handler.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/missing", nil))
	if response.Code != http.StatusNotFound {
		t.Fatalf("not found status = %d; want 404", response.Code)
	}
}

func TestAnalyzeAllowsUnknownRequestFields(t *testing.T) {
	handler := newHandler(Config{}, mockEngine{})
	request := httptest.NewRequest(http.MethodPost, "/analyze", strings.NewReader(`{"text":"ordinary message","ignored":true}`))
	request.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	if response.Code != http.StatusOK {
		t.Fatalf("unknown request field status = %d, body=%s", response.Code, response.Body.String())
	}
}

func TestAnalyzeRejectsOversizedBody(t *testing.T) {
	text := strings.Repeat("x", (1<<20)+1)
	body, err := json.Marshal(map[string]string{"text": text})
	if err != nil {
		t.Fatal(err)
	}
	request := httptest.NewRequest(http.MethodPost, "/analyze", strings.NewReader(string(body)))
	response := httptest.NewRecorder()
	newHandler(Config{}, mockEngine{}).ServeHTTP(response, request)
	if response.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("status = %d; want 413", response.Code)
	}
}

func TestScoringUsesTierOneBandsAndHalfUpConfidence(t *testing.T) {
	flags := []RedFlag{
		{Severity: "high", Confidence: 0.6},
		{Severity: "medium", Confidence: 0.75},
	}
	result := normalizeResult(AnalysisResult{Flags: flags})
	if result.RiskScore != 80 || result.Rating != "severe" || result.OverallConfidence != 0.68 {
		t.Fatalf("normalized result = %+v", result)
	}
	if normalizeResult(AnalysisResult{}).Rating != "low" {
		t.Fatal("empty flags should result in low rating")
	}
}

func TestPromptAndOutputValidation(t *testing.T) {
	prompt := buildSystemPrompt("qwen-test")
	for _, category := range categories {
		if !strings.Contains(prompt, category) {
			t.Errorf("prompt omits category %q", category)
		}
	}
	if !strings.Contains(prompt, "qwen-test") || strings.Contains(prompt, "<<MODEL>>") {
		t.Fatalf("model name was not injected into prompt")
	}

	parsed, err := extractAnalysisJSON("Here you go:\n```json\n{\"riskScore\":0,\"rating\":\"low\",\"overallConfidence\":0,\"flags\":[],\"source\":\"remote\"}\n```")
	if err != nil || len(parsed.Flags) != 0 {
		t.Fatalf("extractAnalysisJSON = %+v, %v", parsed, err)
	}
}

func TestLlamaEngineUsesOpenAICompatibleEndpointAndRetriesInvalidJSON(t *testing.T) {
	responses := []string{
		"not json",
		`{"riskScore":0,"rating":"low","overallConfidence":0,"flags":[],"source":"rules","model":"wrong"}`,
	}
	var temperatures []float64
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/chat/completions" {
			t.Errorf("path = %s", r.URL.Path)
		}
		var request chatCompletionRequest
		if err := json.NewDecoder(r.Body).Decode(&request); err != nil {
			t.Error(err)
		}
		temperatures = append(temperatures, request.Temperature)
		content := responses[0]
		responses = responses[1:]
		_ = json.NewEncoder(w).Encode(map[string]any{"choices": []any{map[string]any{"message": map[string]string{"role": "assistant", "content": content}}}})
	}))
	defer server.Close()

	engine := &llamaEngine{baseURL: server.URL, modelName: "qwen-test", client: server.Client()}
	result, err := engine.Analyze(t.Context(), "hello")
	if err != nil {
		t.Fatal(err)
	}
	if result.Source != SourceRemote || result.Model != "qwen-test" || result.Flags == nil || result.Rating != RatingLow {
		t.Fatalf("result = %+v", result)
	}
	if len(temperatures) != 2 || temperatures[0] != 0.1 || temperatures[1] != 0 {
		t.Fatalf("temperatures = %v", temperatures)
	}
}

func TestEngineFactoryKeepsMockAndDerivesModelName(t *testing.T) {
	engine, stop, err := engineFromConfig(Config{ModelPath: "none"})
	if err != nil || engine.Mode() != "mock" || engine.ModelName() != "mock" {
		t.Fatalf("engine=%v err=%v", engine, err)
	}
	if err := stop(); err != nil {
		t.Fatal(err)
	}
	_, _, err = engineFromConfig(Config{ModelPath: "/missing/model.gguf", LLMServerBinary: "/missing/llama-server"})
	if err == nil {
		t.Fatal("expected an error when llama-server executable is missing")
	}
}

func TestValidateResultRequiresAllDomainFields(t *testing.T) {
	if _, err := extractAnalysisJSON(`{"flags":[]}`); err == nil {
		t.Fatal("missing fields should fail validation")
	}
	if _, err := extractAnalysisJSON(`{"riskScore":0,"rating":"low","overallConfidence":0,"flags":null}`); err == nil {
		t.Fatal("null flags should fail validation")
	}
	if _, err := extractAnalysisJSON(`{"riskScore":0,"rating":"low","overallConfidence":0,"flags":[{"category":"love-bombing","severity":"low","confidence":0.5}]}`); err == nil {
		t.Fatal("incomplete flag should fail validation")
	}
}
