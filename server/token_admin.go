package main

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"time"
)

func registerTokenAdminRoutes(mux *http.ServeMux, store *tokenStore) {
	create := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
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
			Meta string `json:"meta"`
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
		entry, err := store.Create(input.Meta)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"detail": "Failed to store token"})
			return
		}
		writeJSON(w, http.StatusCreated, struct {
			ID        string    `json:"id"`
			Token     string    `json:"token"`
			Meta      string    `json:"meta"`
			CreatedAt time.Time `json:"createdAt"`
		}{ID: entry.ID, Token: entry.Token, Meta: entry.Meta, CreatedAt: entry.CreatedAt})
	})
	list := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, struct {
			Tokens []TokenEntry `json:"tokens"`
		}{Tokens: store.List()})
	})
	revoke := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		entry, found, err := store.Revoke(r.PathValue("id"))
		if !found {
			writeJSON(w, http.StatusNotFound, map[string]string{"detail": "Token not found"})
			return
		}
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"detail": "Failed to store token"})
			return
		}
		writeJSON(w, http.StatusOK, struct {
			ID        string     `json:"id"`
			RevokedAt *time.Time `json:"revokedAt"`
		}{ID: entry.ID, RevokedAt: entry.RevokedAt})
	})
	for _, prefix := range []string{"/admin", "/api/admin"} {
		mux.Handle("POST "+prefix+"/tokens", create)
		mux.Handle("GET "+prefix+"/tokens", list)
		mux.Handle("DELETE "+prefix+"/tokens/{id}", revoke)
	}
}
