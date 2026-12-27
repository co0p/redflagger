package main

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type TokenEntry struct {
	ID        string     `json:"id"`
	Token     string     `json:"token"`
	Meta      string     `json:"meta"`
	CreatedAt time.Time  `json:"createdAt"`
	RevokedAt *time.Time `json:"revokedAt"`
}

type tokenFile struct {
	Tokens []TokenEntry `json:"tokens"`
}

type tokenStore struct {
	path    string
	mu      sync.RWMutex
	entries []TokenEntry
}

// loadTokenStore loads the allowlist file. A missing file is created empty so
// startup verifies the path is writable; an unreadable, corrupt, or invalid
// store fails fast.
func loadTokenStore(path string) (*tokenStore, error) {
	if strings.TrimSpace(path) == "" {
		return nil, errors.New("TOKEN_STORE_PATH is required")
	}
	store := &tokenStore{path: path, entries: []TokenEntry{}}
	data, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		if err := store.saveLocked(); err != nil {
			return nil, fmt.Errorf("initialize token store: %w", err)
		}
		return store, nil
	}
	if err != nil {
		return nil, fmt.Errorf("read token store: %w", err)
	}
	var file tokenFile
	if err := json.Unmarshal(data, &file); err != nil {
		return nil, fmt.Errorf("parse token store %s: %w", path, err)
	}
	if file.Tokens != nil {
		store.entries = file.Tokens
	}
	seenIDs := make(map[string]struct{}, len(store.entries))
	seenTokens := make(map[string]struct{}, len(store.entries))
	for i, entry := range store.entries {
		if strings.TrimSpace(entry.ID) == "" || strings.TrimSpace(entry.Token) == "" {
			return nil, fmt.Errorf("parse token store %s: entry %d is missing id or token", path, i)
		}
		if _, exists := seenIDs[entry.ID]; exists {
			return nil, fmt.Errorf("parse token store %s: duplicate id %q", path, entry.ID)
		}
		if _, exists := seenTokens[entry.Token]; exists {
			return nil, fmt.Errorf("parse token store %s: duplicate token", path)
		}
		seenIDs[entry.ID] = struct{}{}
		seenTokens[entry.Token] = struct{}{}
	}
	return store, nil
}

func (s *tokenStore) List() []TokenEntry {
	s.mu.RLock()
	defer s.mu.RUnlock()
	list := make([]TokenEntry, len(s.entries))
	copy(list, s.entries)
	for i := range list {
		if list[i].RevokedAt != nil {
			revokedAt := *list[i].RevokedAt
			list[i].RevokedAt = &revokedAt
		}
	}
	return list
}

func (s *tokenStore) Create(meta string) (TokenEntry, error) {
	tokenBytes, err := randomURLToken(32)
	if err != nil {
		return TokenEntry{}, err
	}
	idBytes, err := randomURLToken(12)
	if err != nil {
		return TokenEntry{}, err
	}
	entry := TokenEntry{
		ID:        idBytes,
		Token:     "rf_" + tokenBytes,
		Meta:      meta,
		CreatedAt: time.Now().UTC(),
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.entries = append(s.entries, entry)
	if err := s.saveLocked(); err != nil {
		s.entries = s.entries[:len(s.entries)-1]
		return TokenEntry{}, err
	}
	return entry, nil
}

// Revoke marks the token revoked. It returns found=false for an unknown id and
// keeps the original revokedAt when revoking an already-revoked token.
func (s *tokenStore) Revoke(id string) (entry TokenEntry, found bool, err error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.entries {
		if s.entries[i].ID != id {
			continue
		}
		if s.entries[i].RevokedAt != nil {
			return s.entries[i], true, nil
		}
		previous := s.entries[i]
		now := time.Now().UTC()
		s.entries[i].RevokedAt = &now
		if err := s.saveLocked(); err != nil {
			s.entries[i] = previous
			return TokenEntry{}, true, err
		}
		return s.entries[i], true, nil
	}
	return TokenEntry{}, false, nil
}

func (s *tokenStore) IsActive(token string) bool {
	if token == "" {
		return false
	}
	s.mu.RLock()
	defer s.mu.RUnlock()
	for i := range s.entries {
		if s.entries[i].RevokedAt == nil && secureTokenEqual(token, s.entries[i].Token) {
			return true
		}
	}
	return false
}

func (s *tokenStore) saveLocked() error {
	if s.path == "" {
		return nil
	}
	dir := filepath.Dir(s.path)
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return fmt.Errorf("create token store dir: %w", err)
	}
	payload, err := json.MarshalIndent(tokenFile{Tokens: s.entries}, "", "  ")
	if err != nil {
		return fmt.Errorf("encode token store: %w", err)
	}
	payload = append(payload, '\n')
	tmp, err := os.CreateTemp(dir, ".tokens-*.tmp")
	if err != nil {
		return fmt.Errorf("create temp token store: %w", err)
	}
	tmpName := tmp.Name()
	cleanup := func() {
		_ = tmp.Close()
		_ = os.Remove(tmpName)
	}
	if err := tmp.Chmod(0o600); err != nil {
		cleanup()
		return fmt.Errorf("chmod temp token store: %w", err)
	}
	if _, err := tmp.Write(payload); err != nil {
		cleanup()
		return fmt.Errorf("write temp token store: %w", err)
	}
	if err := tmp.Sync(); err != nil {
		cleanup()
		return fmt.Errorf("sync temp token store: %w", err)
	}
	if err := tmp.Close(); err != nil {
		_ = os.Remove(tmpName)
		return fmt.Errorf("close temp token store: %w", err)
	}
	if err := os.Rename(tmpName, s.path); err != nil {
		_ = os.Remove(tmpName)
		return fmt.Errorf("replace token store: %w", err)
	}
	return nil
}

func randomURLToken(size int) (string, error) {
	buf := make([]byte, size)
	if _, err := rand.Read(buf); err != nil {
		return "", fmt.Errorf("generate random token: %w", err)
	}
	return base64.RawURLEncoding.EncodeToString(buf), nil
}

// secureTokenEqual compares hashes so timing does not depend on length or
// prefix matches.
func secureTokenEqual(a, b string) bool {
	hashA := sha256.Sum256([]byte(a))
	hashB := sha256.Sum256([]byte(b))
	return subtle.ConstantTimeCompare(hashA[:], hashB[:]) == 1
}

func bearerToken(r *http.Request) (string, bool) {
	const prefix = "Bearer "
	header := r.Header.Get("Authorization")
	if !strings.HasPrefix(header, prefix) {
		return "", false
	}
	token := strings.TrimPrefix(header, prefix)
	if token == "" {
		return "", false
	}
	return token, true
}
