package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestTokenAdminCreateListRevoke(t *testing.T) {
	var requests []string
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer admin-secret" {
			http.Error(w, `{"detail":"unauthorized"}`, http.StatusUnauthorized)
			return
		}
		requests = append(requests, r.Method+" "+r.URL.Path)
		w.Header().Set("Content-Type", "application/json")
		switch {
		case r.Method == http.MethodPost && r.URL.Path == "/admin/tokens":
			var input struct {
				Meta string `json:"meta"`
			}
			if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
				t.Errorf("decode create body: %v", err)
			}
			w.WriteHeader(http.StatusCreated)
			_ = json.NewEncoder(w).Encode(map[string]any{
				"id": "tok_123", "token": "rf_abc", "meta": input.Meta, "createdAt": "2026-12-27T10:00:00Z",
			})
		case r.Method == http.MethodGet && r.URL.Path == "/admin/tokens":
			_ = json.NewEncoder(w).Encode(map[string]any{"tokens": []map[string]any{
				{"id": "tok_123", "token": "rf_abc", "meta": "alice", "createdAt": "2026-12-27T10:00:00Z", "revokedAt": nil},
			}})
		case r.Method == http.MethodDelete && r.URL.Path == "/admin/tokens/tok_123":
			_ = json.NewEncoder(w).Encode(map[string]any{"id": "tok_123", "revokedAt": "2026-12-27T11:00:00Z"})
		default:
			http.NotFound(w, r)
		}
	}))
	defer server.Close()

	var out bytes.Buffer
	if err := run([]string{"create", "--meta", "alice — beta tester"}, server.URL, "admin-secret", &out); err != nil {
		t.Fatalf("create: %v", err)
	}
	if !strings.Contains(out.String(), "rf_abc") || !strings.Contains(out.String(), "tok_123") {
		t.Fatalf("create output missing token/id: %q", out.String())
	}

	out.Reset()
	if err := run([]string{"list"}, server.URL, "admin-secret", &out); err != nil {
		t.Fatalf("list: %v", err)
	}
	if !strings.Contains(out.String(), "rf_abc") || !strings.Contains(out.String(), "alice") || !strings.Contains(out.String(), "active") {
		t.Fatalf("list output missing active token: %q", out.String())
	}

	out.Reset()
	if err := run([]string{"revoke", "tok_123"}, server.URL, "admin-secret", &out); err != nil {
		t.Fatalf("revoke: %v", err)
	}
	if !strings.Contains(out.String(), "tok_123") || !strings.Contains(out.String(), "2026-12-27T11:00:00Z") {
		t.Fatalf("revoke output missing id/timestamp: %q", out.String())
	}

	wantRequests := []string{
		"POST /admin/tokens",
		"GET /admin/tokens",
		"DELETE /admin/tokens/tok_123",
	}
	if strings.Join(requests, ",") != strings.Join(wantRequests, ",") {
		t.Fatalf("requests = %v; want %v", requests, wantRequests)
	}
}

func TestTokenAdminErrors(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.Header.Get("Authorization"), "Bearer admin-secret") {
			http.Error(w, `{"detail":"Server unavailable"}`, http.StatusBadGateway)
			return
		}
		http.Error(w, `{"detail":"Invalid or missing admin token"}`, http.StatusUnauthorized)
	}))
	defer server.Close()

	var out bytes.Buffer
	if err := run([]string{"list"}, "http://localhost:8088", "", &out); err == nil || !strings.Contains(err.Error(), "REDFLAGGER_ADMIN_TOKEN") {
		t.Fatalf("missing admin token error = %v", err)
	}
	if err := run([]string{"list"}, "", "admin-secret", &out); err == nil || !strings.Contains(err.Error(), "REMOTE_API_URL") {
		t.Fatalf("missing url error = %v", err)
	}
	if err := run([]string{"bogus"}, server.URL, "admin-secret", &out); err == nil {
		t.Fatal("unknown subcommand should error")
	}
	if err := run([]string{"revoke"}, server.URL, "admin-secret", &out); err == nil {
		t.Fatal("revoke without id should error")
	}
	if err := run([]string{"list"}, server.URL, "admin-secret", &out); err == nil || !strings.Contains(err.Error(), "502") {
		t.Fatalf("server error = %v", err)
	}
	if err := run([]string{"list"}, server.URL, "wrong", &out); err == nil || !strings.Contains(err.Error(), "401") {
		t.Fatalf("unauthorized error = %v", err)
	}
}
