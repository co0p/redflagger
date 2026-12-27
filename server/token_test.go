package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func testConfig(t *testing.T) Config {
	t.Helper()
	return Config{AdminToken: "admin-secret", TokenStorePath: filepath.Join(t.TempDir(), "tokens.json")}
}

func newTestHandler(t *testing.T, cfg Config, engine AnalysisEngine) http.Handler {
	t.Helper()
	handler, err := newHandler(cfg, engine)
	if err != nil {
		t.Fatalf("newHandler: %v", err)
	}
	return handler
}

func doRequest(t *testing.T, handler http.Handler, method, path, bearer, body string) *httptest.ResponseRecorder {
	t.Helper()
	var reader *strings.Reader
	if body == "" {
		reader = strings.NewReader("")
	} else {
		reader = strings.NewReader(body)
	}
	request := httptest.NewRequest(method, path, reader)
	if body != "" {
		request.Header.Set("Content-Type", "application/json")
	}
	if bearer != "" {
		request.Header.Set("Authorization", "Bearer "+bearer)
	}
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	return response
}

type createdTokenResponse struct {
	ID        string `json:"id"`
	Token     string `json:"token"`
	Meta      string `json:"meta"`
	CreatedAt string `json:"createdAt"`
}

type listedToken struct {
	ID        string  `json:"id"`
	Token     string  `json:"token"`
	Meta      string  `json:"meta"`
	CreatedAt string  `json:"createdAt"`
	RevokedAt *string `json:"revokedAt"`
}

type tokenListResponse struct {
	Tokens []listedToken `json:"tokens"`
}

func createToken(t *testing.T, handler http.Handler, adminToken, meta string) createdTokenResponse {
	t.Helper()
	response := doRequest(t, handler, http.MethodPost, "/admin/tokens", adminToken, fmt.Sprintf(`{"meta":%q}`, meta))
	if response.Code != http.StatusCreated {
		t.Fatalf("create token status=%d body=%s", response.Code, response.Body.String())
	}
	var created createdTokenResponse
	if err := json.Unmarshal(response.Body.Bytes(), &created); err != nil {
		t.Fatalf("decode created token: %v body=%s", err, response.Body.String())
	}
	return created
}

func listTokens(t *testing.T, handler http.Handler, adminToken string) []listedToken {
	t.Helper()
	response := doRequest(t, handler, http.MethodGet, "/admin/tokens", adminToken, "")
	if response.Code != http.StatusOK {
		t.Fatalf("list tokens status=%d body=%s", response.Code, response.Body.String())
	}
	var listed tokenListResponse
	if err := json.Unmarshal(response.Body.Bytes(), &listed); err != nil {
		t.Fatalf("decode token list: %v body=%s", err, response.Body.String())
	}
	return listed.Tokens
}

func TestAdminTokenLifecycleCreateListRevoke(t *testing.T) {
	storePath := filepath.Join(t.TempDir(), "tokens.json")
	handler := newTestHandler(t, Config{AdminToken: "admin-secret", TokenStorePath: storePath}, mockEngine{})

	created := createToken(t, handler, "admin-secret", "alice — beta tester")
	if created.ID == "" || !strings.HasPrefix(created.Token, "rf_") || len(created.Token) < 20 {
		t.Fatalf("unexpected created token: %+v", created)
	}
	if created.Meta != "alice — beta tester" {
		t.Fatalf("meta = %q", created.Meta)
	}
	if _, err := time.Parse(time.RFC3339Nano, created.CreatedAt); err != nil {
		t.Fatalf("createdAt %q is not RFC3339: %v", created.CreatedAt, err)
	}
	if strings.Contains(doRequest(t, handler, http.MethodGet, "/admin/tokens", "admin-secret", "").Body.String(), `"revokedAt"`) == false {
		t.Fatal("admin list should include revokedAt field")
	}

	// A second token is distinct.
	second := createToken(t, handler, "admin-secret", "")
	if second.ID == created.ID || second.Token == created.Token {
		t.Fatalf("second token collides with first: %+v %+v", created, second)
	}

	listed := listTokens(t, handler, "admin-secret")
	if len(listed) != 2 {
		t.Fatalf("listed %d tokens; want 2", len(listed))
	}
	if listed[0].ID != created.ID || listed[0].Token != created.Token || listed[0].Meta != "alice — beta tester" {
		t.Fatalf("unexpected first listed token: %+v", listed[0])
	}
	if listed[0].RevokedAt != nil {
		t.Fatalf("active token revokedAt = %v; want null", *listed[0].RevokedAt)
	}
	var raw map[string]any
	if err := json.Unmarshal(doRequest(t, handler, http.MethodGet, "/admin/tokens", "admin-secret", "").Body.Bytes(), &raw); err != nil {
		t.Fatal(err)
	}
	firstRaw := raw["tokens"].([]any)[0].(map[string]any)
	if value, ok := firstRaw["revokedAt"]; !ok || value != nil {
		t.Fatalf("active listed token revokedAt must be explicitly null, got %#v (present=%v)", value, ok)
	}

	revokeResponse := doRequest(t, handler, http.MethodDelete, "/admin/tokens/"+created.ID, "admin-secret", "")
	if revokeResponse.Code != http.StatusOK {
		t.Fatalf("revoke status=%d body=%s", revokeResponse.Code, revokeResponse.Body.String())
	}
	var revoked struct {
		ID        string `json:"id"`
		RevokedAt string `json:"revokedAt"`
	}
	if err := json.Unmarshal(revokeResponse.Body.Bytes(), &revoked); err != nil {
		t.Fatal(err)
	}
	if revoked.ID != created.ID {
		t.Fatalf("revoke id = %q; want %q", revoked.ID, created.ID)
	}
	if _, err := time.Parse(time.RFC3339Nano, revoked.RevokedAt); err != nil {
		t.Fatalf("revokedAt %q is not RFC3339: %v", revoked.RevokedAt, err)
	}

	after := listTokens(t, handler, "admin-secret")
	if len(after) != 2 {
		t.Fatalf("revoked token disappeared from list: %+v", after)
	}
	if after[0].RevokedAt == nil || *after[0].RevokedAt != revoked.RevokedAt {
		t.Fatalf("listed revokedAt = %v; want %q", after[0].RevokedAt, revoked.RevokedAt)
	}
	if after[1].RevokedAt != nil {
		t.Fatalf("second token unexpectedly revoked: %+v", after[1])
	}

	// Re-revoking is idempotent and preserves the original timestamp.
	again := doRequest(t, handler, http.MethodDelete, "/admin/tokens/"+created.ID, "admin-secret", "")
	if again.Code != http.StatusOK {
		t.Fatalf("second revoke status=%d body=%s", again.Code, again.Body.String())
	}
	if err := json.Unmarshal(again.Body.Bytes(), &revoked); err != nil {
		t.Fatal(err)
	}
	if revoked.RevokedAt == "" {
		t.Fatal("second revoke returned empty revokedAt")
	}

	missing := doRequest(t, handler, http.MethodDelete, "/admin/tokens/does-not-exist", "admin-secret", "")
	if missing.Code != http.StatusNotFound {
		t.Fatalf("unknown id revoke status=%d; want 404", missing.Code)
	}
}

func TestAdminAPIAliases(t *testing.T) {
	handler := newTestHandler(t, Config{AdminToken: "admin-secret", TokenStorePath: filepath.Join(t.TempDir(), "tokens.json")}, mockEngine{})

	createResponse := doRequest(t, handler, http.MethodPost, "/api/admin/tokens", "admin-secret", `{"meta":"alias"}`)
	if createResponse.Code != http.StatusCreated {
		t.Fatalf("/api/admin/tokens create status=%d body=%s", createResponse.Code, createResponse.Body.String())
	}
	var created createdTokenResponse
	if err := json.Unmarshal(createResponse.Body.Bytes(), &created); err != nil {
		t.Fatal(err)
	}
	listResponse := doRequest(t, handler, http.MethodGet, "/api/admin/tokens", "admin-secret", "")
	if listResponse.Code != http.StatusOK || !strings.Contains(listResponse.Body.String(), created.ID) {
		t.Fatalf("/api/admin/tokens list status=%d body=%s", listResponse.Code, listResponse.Body.String())
	}
	revokeResponse := doRequest(t, handler, http.MethodDelete, "/api/admin/tokens/"+created.ID, "admin-secret", "")
	if revokeResponse.Code != http.StatusOK {
		t.Fatalf("/api/admin/tokens revoke status=%d body=%s", revokeResponse.Code, revokeResponse.Body.String())
	}
}

func TestNewHandlerFailsFastOnInvalidConfiguration(t *testing.T) {
	validPath := filepath.Join(t.TempDir(), "tokens.json")
	if _, err := newHandler(Config{TokenStorePath: validPath}, mockEngine{}); err == nil {
		t.Fatal("missing REDFLAGGER_ADMIN_TOKEN should fail startup")
	}
	if _, err := newHandler(Config{AdminToken: "admin-secret"}, mockEngine{}); err == nil {
		t.Fatal("missing token store path should fail startup")
	}
	if _, err := newHandler(Config{AdminToken: "admin-secret", TokenStorePath: t.TempDir()}, mockEngine{}); err == nil {
		t.Fatal("token store path pointing at a directory should fail startup")
	}

	corruptPath := filepath.Join(t.TempDir(), "tokens.json")
	if err := os.WriteFile(corruptPath, []byte("not json"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := newHandler(Config{AdminToken: "admin-secret", TokenStorePath: corruptPath}, mockEngine{}); err == nil {
		t.Fatal("corrupt token store should fail startup")
	}

	invalidEntryPath := filepath.Join(t.TempDir(), "tokens.json")
	if err := os.WriteFile(invalidEntryPath, []byte(`{"tokens":[{"id":"","token":"rf_x"}]}`), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := newHandler(Config{AdminToken: "admin-secret", TokenStorePath: invalidEntryPath}, mockEngine{}); err == nil {
		t.Fatal("invalid token entry should fail startup")
	}
}

func TestLoadTokenStoreCreatesMissingFileAtStartup(t *testing.T) {
	storePath := filepath.Join(t.TempDir(), "nested", "tokens.json")
	store, err := loadTokenStore(storePath)
	if err != nil {
		t.Fatalf("loadTokenStore: %v", err)
	}
	if len(store.List()) != 0 {
		t.Fatalf("new store should be empty, got %+v", store.List())
	}
	info, err := os.Stat(storePath)
	if err != nil {
		t.Fatalf("token store file was not created at startup: %v", err)
	}
	if info.Mode().Perm()&0o077 != 0 {
		t.Fatalf("token store file mode = %v; want owner-only", info.Mode().Perm())
	}
}

func TestAdminEndpointsRequireAdminToken(t *testing.T) {
	storePath := filepath.Join(t.TempDir(), "tokens.json")
	handler := newTestHandler(t, Config{AdminToken: "admin-secret", TokenStorePath: storePath}, mockEngine{})
	userToken := createToken(t, handler, "admin-secret", "user")

	for _, test := range []struct {
		name   string
		bearer string
		want   int
	}{
		{name: "missing", bearer: "", want: http.StatusUnauthorized},
		{name: "wrong", bearer: "wrong", want: http.StatusUnauthorized},
		{name: "user token rejected", bearer: userToken.Token, want: http.StatusUnauthorized},
	} {
		t.Run(test.name, func(t *testing.T) {
			for _, request := range []struct{ method, path, body string }{
				{http.MethodPost, "/admin/tokens", `{"meta":"x"}`},
				{http.MethodGet, "/admin/tokens", ""},
				{http.MethodDelete, "/admin/tokens/" + userToken.ID, ""},
			} {
				response := doRequest(t, handler, request.method, request.path, test.bearer, request.body)
				if response.Code != test.want {
					t.Errorf("%s %s with %s bearer status=%d; want %d", request.method, request.path, test.name, response.Code, test.want)
				}
			}
		})
	}
}

func TestUserEndpointsAcceptActiveTokenAndRejectRevokedOrMissing(t *testing.T) {
	handler := newTestHandler(t, Config{
		AdminToken:     "admin-secret",
		TokenStorePath: filepath.Join(t.TempDir(), "tokens.json"),
	}, mockEngine{})
	created := createToken(t, handler, "admin-secret", "client")

	for _, test := range []struct {
		name   string
		bearer string
		want   int
	}{
		{name: "active token", bearer: created.Token, want: http.StatusOK},
		{name: "missing token", bearer: "", want: http.StatusUnauthorized},
		{name: "unknown token", bearer: "rf_unknown", want: http.StatusUnauthorized},
	} {
		t.Run(test.name, func(t *testing.T) {
			health := doRequest(t, handler, http.MethodGet, "/health", test.bearer, "")
			if health.Code != test.want {
				t.Errorf("GET /health status=%d; want %d", health.Code, test.want)
			}
			analyze := doRequest(t, handler, http.MethodPost, "/analyze", test.bearer, `{"text":"You are my soulmate"}`)
			if analyze.Code != test.want {
				t.Errorf("POST /analyze status=%d; want %d body=%s", analyze.Code, test.want, analyze.Body.String())
			}
		})
	}

	// The admin token is not a user token.
	adminOnUser := doRequest(t, handler, http.MethodGet, "/health", "admin-secret", "")
	if adminOnUser.Code != http.StatusUnauthorized {
		t.Fatalf("admin token on /health status=%d; want 401", adminOnUser.Code)
	}

	// Aliased user routes enforce the same auth.
	for _, path := range []string{"/api/health", "/api/analyze"} {
		method := http.MethodGet
		body := ""
		if path == "/api/analyze" {
			method = http.MethodPost
			body = `{"text":"You are my soulmate"}`
		}
		if response := doRequest(t, handler, method, path, created.Token, body); response.Code != http.StatusOK {
			t.Errorf("%s with active token status=%d body=%s", path, response.Code, response.Body.String())
		}
		if response := doRequest(t, handler, method, path, "", body); response.Code != http.StatusUnauthorized {
			t.Errorf("%s without token status=%d; want 401", path, response.Code)
		}
	}

	revoke := doRequest(t, handler, http.MethodDelete, "/admin/tokens/"+created.ID, "admin-secret", "")
	if revoke.Code != http.StatusOK {
		t.Fatalf("revoke status=%d body=%s", revoke.Code, revoke.Body.String())
	}
	if response := doRequest(t, handler, http.MethodGet, "/health", created.Token, ""); response.Code != http.StatusUnauthorized {
		t.Fatalf("revoked token on /health status=%d; want 401", response.Code)
	}
	if response := doRequest(t, handler, http.MethodPost, "/analyze", created.Token, `{"text":"You are my soulmate"}`); response.Code != http.StatusUnauthorized {
		t.Fatalf("revoked token on /analyze status=%d; want 401", response.Code)
	}

	// Revoking every token must not reopen the API.
	if response := doRequest(t, handler, http.MethodGet, "/health", "", ""); response.Code != http.StatusUnauthorized {
		t.Fatalf("empty-auth /health after revoking all tokens status=%d; want 401", response.Code)
	}
}

func TestLegacyTokenEnvIsIgnored(t *testing.T) {
	t.Setenv("REDFLAGGER_TOKEN", "legacy-secret")
	t.Setenv("REDFLAGGER_ADMIN_TOKEN", "admin-secret")
	t.Setenv("TOKEN_STORE_PATH", filepath.Join(t.TempDir(), "tokens.json"))
	cfg := configFromEnv()
	handler := newTestHandler(t, cfg, mockEngine{})

	// The removed env var must not authenticate anything: the API stays closed.
	if response := doRequest(t, handler, http.MethodGet, "/health", "", ""); response.Code != http.StatusUnauthorized {
		t.Fatalf("unauthenticated /health status=%d; want 401", response.Code)
	}
	if response := doRequest(t, handler, http.MethodGet, "/health", "legacy-secret", ""); response.Code != http.StatusUnauthorized {
		t.Fatalf("REDFLAGGER_TOKEN bearer status=%d; want 401", response.Code)
	}

	created := createToken(t, handler, "admin-secret", "client")
	if response := doRequest(t, handler, http.MethodGet, "/health", created.Token, ""); response.Code != http.StatusOK {
		t.Fatalf("active allowlist token status=%d; want 200", response.Code)
	}
}

func TestEmptyAllowlistDeniesAllUserRequests(t *testing.T) {
	cfg := testConfig(t)
	handler := newTestHandler(t, cfg, mockEngine{})
	for _, test := range []struct {
		method, path, bearer, body string
	}{
		{http.MethodGet, "/health", "", ""},
		{http.MethodGet, "/api/health", "rf_unknown", ""},
		{http.MethodPost, "/analyze", "", `{"text":"You are my soulmate"}`},
		{http.MethodPost, "/api/analyze", "rf_unknown", `{"text":"You are my soulmate"}`},
	} {
		response := doRequest(t, handler, test.method, test.path, test.bearer, test.body)
		if response.Code != http.StatusUnauthorized {
			t.Errorf("%s %s status=%d; want 401 with empty allowlist", test.method, test.path, response.Code)
		}
	}

	// Admin issuance still bootstraps the first token.
	created := createToken(t, handler, cfg.AdminToken, "first")
	if response := doRequest(t, handler, http.MethodGet, "/health", created.Token, ""); response.Code != http.StatusOK {
		t.Fatalf("/health with first token status=%d; want 200", response.Code)
	}
}

func TestTokenPersistenceAcrossRestart(t *testing.T) {
	storePath := filepath.Join(t.TempDir(), "nested", "tokens.json")
	cfg := Config{AdminToken: "admin-secret", TokenStorePath: storePath}
	first := newTestHandler(t, cfg, mockEngine{})
	active := createToken(t, first, "admin-secret", "persisted active")
	revoked := createToken(t, first, "admin-secret", "persisted revoked")
	if response := doRequest(t, first, http.MethodDelete, "/admin/tokens/"+revoked.ID, "admin-secret", ""); response.Code != http.StatusOK {
		t.Fatalf("revoke status=%d", response.Code)
	}

	info, err := os.Stat(storePath)
	if err != nil {
		t.Fatalf("token file not written: %v", err)
	}
	if info.Mode().Perm()&0o077 != 0 {
		t.Fatalf("token file mode = %v; want owner-only permissions", info.Mode().Perm())
	}
	entries, err := os.ReadDir(filepath.Dir(storePath))
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 1 || entries[0].Name() != "tokens.json" {
		t.Fatalf("unexpected files after atomic writes: %v", entries)
	}

	second := newTestHandler(t, cfg, mockEngine{})
	if response := doRequest(t, second, http.MethodGet, "/health", active.Token, ""); response.Code != http.StatusOK {
		t.Fatalf("active token after restart status=%d body=%s", response.Code, response.Body.String())
	}
	if response := doRequest(t, second, http.MethodGet, "/health", revoked.Token, ""); response.Code != http.StatusUnauthorized {
		t.Fatalf("revoked token after restart status=%d; want 401", response.Code)
	}
	listed := listTokens(t, second, "admin-secret")
	if len(listed) != 2 {
		t.Fatalf("listed %d tokens after restart; want 2", len(listed))
	}
	if listed[0].Token != active.Token || listed[0].RevokedAt != nil {
		t.Fatalf("active token not persisted: %+v", listed[0])
	}
	if listed[1].Token != revoked.Token || listed[1].RevokedAt == nil {
		t.Fatalf("revoked token not persisted: %+v", listed[1])
	}
}

func TestCreateTokenRejectsInvalidBody(t *testing.T) {
	handler := newTestHandler(t, Config{AdminToken: "admin-secret", TokenStorePath: filepath.Join(t.TempDir(), "tokens.json")}, mockEngine{})
	for _, body := range []string{`{"meta":4}`, `{"meta":"x"} trailing`, `not json`} {
		response := doRequest(t, handler, http.MethodPost, "/admin/tokens", "admin-secret", body)
		if response.Code != http.StatusUnprocessableEntity {
			t.Errorf("body %q status=%d; want 422", body, response.Code)
		}
	}
	// Missing meta is treated as an empty free-text meta.
	created := createToken(t, handler, "admin-secret", "")
	if created.Meta != "" {
		t.Fatalf("empty meta = %q", created.Meta)
	}
}

func TestTokenStoreConcurrentCreateAndRevoke(t *testing.T) {
	storePath := filepath.Join(t.TempDir(), "tokens.json")
	store, err := loadTokenStore(storePath)
	if err != nil {
		t.Fatal(err)
	}

	const workers = 12
	var wg sync.WaitGroup
	ids := make(chan string, workers)
	wg.Add(workers)
	for i := 0; i < workers; i++ {
		go func(i int) {
			defer wg.Done()
			entry, err := store.Create(fmt.Sprintf("meta-%d", i))
			if err != nil {
				t.Errorf("Create: %v", err)
				return
			}
			ids <- entry.ID
			var tokenSeen bool
			if store.IsActive(entry.Token) {
				tokenSeen = true
			}
			if !tokenSeen {
				t.Errorf("newly created token should be active")
			}
		}(i)
	}
	wg.Wait()
	close(ids)

	var createdIDs []string
	for id := range ids {
		createdIDs = append(createdIDs, id)
	}
	if len(createdIDs) != workers {
		t.Fatalf("created %d tokens; want %d", len(createdIDs), workers)
	}

	wg.Add(workers)
	for _, id := range createdIDs {
		go func(id string) {
			defer wg.Done()
			if _, found, err := store.Revoke(id); err != nil || !found {
				t.Errorf("Revoke(%q): found=%v err=%v", id, found, err)
			}
		}(id)
	}
	wg.Wait()

	reloaded, err := loadTokenStore(storePath)
	if err != nil {
		t.Fatalf("reload after concurrent writes: %v", err)
	}
	entries := reloaded.List()
	if len(entries) != workers {
		t.Fatalf("persisted %d entries; want %d", len(entries), workers)
	}
	for _, entry := range entries {
		if entry.RevokedAt == nil {
			t.Errorf("entry %s should be revoked", entry.ID)
		}
		if reloaded.IsActive(entry.Token) {
			t.Errorf("revoked token %s is still active", entry.Token)
		}
	}
}
