package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"time"
)

func newHandler(cfg Config, engine AnalysisEngine) (http.Handler, error) {
	if strings.TrimSpace(cfg.AdminToken) == "" {
		return nil, fmt.Errorf("REDFLAGGER_ADMIN_TOKEN is required")
	}
	tokens, err := loadTokenStore(cfg.TokenStorePath)
	if err != nil {
		return nil, err
	}
	mux := http.NewServeMux()
	authenticate := func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			token, ok := bearerToken(r)
			if !ok || !tokens.IsActive(token) {
				writeJSON(w, http.StatusUnauthorized, map[string]string{"detail": "Invalid or missing API token"})
				return
			}
			next.ServeHTTP(w, r)
		})
	}
	requireAdmin := func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			token, ok := bearerToken(r)
			if !ok || !secureTokenEqual(token, cfg.AdminToken) {
				writeJSON(w, http.StatusUnauthorized, map[string]string{"detail": "Invalid or missing admin token"})
				return
			}
			next.ServeHTTP(w, r)
		})
	}
	adminMux := http.NewServeMux()
	registerTokenAdminRoutes(adminMux, tokens)
	for _, prefix := range []string{"/admin", "/api/admin"} {
		mux.Handle("POST "+prefix+"/tokens", requireAdmin(adminMux))
		mux.Handle("GET "+prefix+"/tokens", requireAdmin(adminMux))
		mux.Handle("DELETE "+prefix+"/tokens/{id}", requireAdmin(adminMux))
	}
	healthHandler := authenticate(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		health := getHealth(engine)
		if checker, ok := engine.(interface{ Healthy() bool }); ok && !checker.Healthy() {
			health.Status = "error"
			writeJSON(w, http.StatusServiceUnavailable, health)
			return
		}
		writeJSON(w, http.StatusOK, health)
	}))
	mux.Handle("GET /health", healthHandler)
	mux.Handle("GET /api/health", healthHandler)
	analyzeHandler := authenticate(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, err := io.ReadAll(io.LimitReader(r.Body, (1<<20)+1))
		if err != nil {
			writeJSON(w, http.StatusUnprocessableEntity, map[string]string{"detail": "Invalid request body"})
			return
		}
		if len(body) > 1<<20 {
			writeJSON(w, http.StatusRequestEntityTooLarge, map[string]string{"detail": "Request body too large"})
			return
		}
		decoder := json.NewDecoder(bytes.NewReader(body))
		var input struct {
			Text string `json:"text"`
		}
		if err := decoder.Decode(&input); err != nil {
			writeJSON(w, http.StatusUnprocessableEntity, map[string]string{"detail": "Invalid request body"})
			return
		}
		var extra any
		if err := decoder.Decode(&extra); err != io.EOF {
			writeJSON(w, http.StatusUnprocessableEntity, map[string]string{"detail": "Invalid request body"})
			return
		}
		input.Text = strings.TrimSpace(input.Text)
		if len([]rune(input.Text)) < 3 {
			writeJSON(w, http.StatusUnprocessableEntity, map[string]string{"detail": "text must be at least 3 characters"})
			return
		}
		result, err := analyzeText(r.Context(), engine, input.Text)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"detail": "Analysis failed"})
			return
		}
		// The server always reports this endpoint as the remote tier, independent
		// of whether the deterministic mock or the local LLM handled inference.
		result.Source = SourceRemote
		if result.Model == "" {
			result.Model = engine.ModelName()
		}
		writeJSON(w, http.StatusOK, normalizeResult(result))
	}))
	mux.Handle("POST /analyze", analyzeHandler)
	mux.Handle("POST /api/analyze", analyzeHandler)
	if cfg.WebDir != "" {
		mux.Handle("/", staticWebHandler(cfg.WebDir))
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "*")
		w.Header().Set("Access-Control-Allow-Headers", "*")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		mux.ServeHTTP(w, r)
	}), nil
}

func staticWebHandler(webDir string) http.Handler {
	files := http.FileServer(http.Dir(webDir))
	indexPath := filepath.Join(webDir, "index.html")
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
			return
		}
		if r.URL.Path == "/api" || strings.HasPrefix(r.URL.Path, "/api/") {
			http.NotFound(w, r)
			return
		}
		relativePath := strings.TrimPrefix(path.Clean("/"+r.URL.Path), "/")
		filePath := filepath.Join(webDir, relativePath)
		if info, err := os.Stat(filePath); err == nil && !info.IsDir() {
			files.ServeHTTP(w, r)
			return
		}
		if filepath.Ext(r.URL.Path) != "" {
			http.NotFound(w, r)
			return
		}
		http.ServeFile(w, r, indexPath)
	})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func configFromEnv() Config {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8000"
	}
	contextSize := 4096
	if raw := os.Getenv("LLM_N_CTX"); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil && parsed > 0 {
			contextSize = parsed
		}
	}
	tokenStorePath := strings.TrimSpace(os.Getenv("TOKEN_STORE_PATH"))
	if tokenStorePath == "" {
		tokenStorePath = filepath.Join("data", "tokens.json")
	}
	return Config{
		ModelPath: os.Getenv("MODEL"), ModelName: os.Getenv("MODEL_NAME"), ContextSize: contextSize,
		Port: port, AdminToken: os.Getenv("REDFLAGGER_ADMIN_TOKEN"),
		TokenStorePath: tokenStorePath, LLMServerBinary: os.Getenv("LLAMA_SERVER_BINARY"),
		WebDir: os.Getenv("WEB_DIR"),
	}
}

func run() error {
	cfg := configFromEnv()
	engine, stopEngine, err := engineFromConfig(cfg)
	if err != nil {
		return err
	}
	defer func() { _ = stopEngine() }()
	handler, err := newHandler(cfg, engine)
	if err != nil {
		return err
	}
	server := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
		WriteTimeout:      4 * time.Minute,
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	go func() {
		<-ctx.Done()
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_ = server.Shutdown(shutdownCtx)
	}()
	if engine.Mode() == "mock" && cfg.ModelPath != "" && !strings.EqualFold(cfg.ModelPath, "none") && !strings.EqualFold(cfg.ModelPath, "mock") {
		log.Printf("MODEL %q is configured but not a GGUF file; falling back to deterministic mock mode", cfg.ModelPath)
	}
	log.Printf("Redflagger Go API listening on :%s (mode=%s model=%s)", cfg.Port, engine.Mode(), engine.ModelName())
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		return err
	}
	return nil
}

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
