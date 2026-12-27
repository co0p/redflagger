# ADR-0031: Admin-managed API token allowlist backed by a flat JSON file

- Status: active
- Date: 2026-12-27

## Context

Remote LLM access previously relied on one shared environment token. The owner
needs to hand out separate tokens to individual clients, attach free-text
metadata to each token, and revoke one without rotating everyone else's
credentials. There is no user-account system and no database in the deployment;
the service already has a Railway volume for model weights. The app's Settings
screen already accepts a bearer token, so the existing `/health` and `/analyze`
bearer-token contract must keep working.

## Decision

- **Storage:** persist an allowlist in one JSON file at `TOKEN_STORE_PATH`
  (local default `./data/tokens.json`; the container sets `/data/tokens.json`).
  Load it at startup; a missing file is created empty to verify the path is
  writable. Unreadable, unwritable, corrupt, or invalid stores and a missing
  `REDFLAGGER_ADMIN_TOKEN` fail startup immediately instead of degrading. Write
  atomically (same-directory temp file + `fsync` + rename) behind a mutex. File
  shape: `{ "tokens": [ ... ] }` with entries
  `{ id, token, meta, createdAt, revokedAt }`. Revoked entries stay in the file
  for audit and are listed with their `revokedAt` timestamp.
- **Tokens:** server-generated opaque `rf_<base64url(32 random bytes)>`.
  Token and id values are returned by create and in the admin list. Token
  comparisons (allowlist lookup and admin token) are constant time.
- **Admin auth:** `REDFLAGGER_ADMIN_TOKEN` is required at startup and is the
  only credential accepted on `/admin/...` (and `/api/admin/...`) routes. Admin
  routes return 401 when the bearer token is missing or wrong. An allowlist
  user token is not accepted on admin routes, and the admin token is not
  accepted on user routes.
- **User auth:** `/health` and `/analyze` (and `/api/...` aliases) always
  require a bearer token matching an active allowlist entry; revoked, unknown,
  and missing tokens return 401. There is no open/unauth fallback for an empty
  allowlist and no legacy environment token fallback: an empty store denies
  every user request while still allowing the admin API to issue the first
  token. Revoking all entries does not reopen the API.
- **Admin endpoints** (aliased under `/api/admin/...`):
  - `POST /admin/tokens` `{ "meta": "free text" }` → 201
    `{ id, token, meta, createdAt }`
  - `GET /admin/tokens` → 200 `{ tokens: [{ id, token, meta, createdAt,
    revokedAt }] }` (`revokedAt` is `null` while active)
  - `DELETE /admin/tokens/{id}` → 200 `{ id, revokedAt }`; 404 for unknown id;
    revoking an already-revoked token returns its existing timestamp.
- **CLI:** `server/cmd/token-admin` uses `REMOTE_API_URL` and
  `REDFLAGGER_ADMIN_TOKEN` to run `create --meta "..."`, `list`, and
  `revoke <id>`. Root `Makefile` wraps it with `token-create`, `token-list`,
  and `token-revoke`.
- **Rejected alternatives:** keeping a shared environment variable token
  alongside the allowlist (a legacy auth path that cannot be revoked per client
  and weakens the allowlist boundary); an open/unauthenticated fallback when
  the allowlist is empty or misconfigured (fail closed and fail startup fast
  instead); stateless signed tokens (cannot be
  revoked individually or audited without extra state); env-only
  comma-separated token list (needs redeploy per change, no
  metadata/revocation timestamps); an external identity provider or database
  (new infrastructure for a single-owner service with one small dataset); token
  hashes only in the file (tokens are listed back to the admin and are
  high-entropy, so plaintext in a 0600 volume file matches the scope).

## Consequences

- Token management survives restarts and deploys only when `TOKEN_STORE_PATH`
  points at a persistent mounted volume. A lost/empty allowlist fails closed
  (all user requests 401) and can be repopulated through the admin API.
  Misconfiguration (missing admin token, unwritable or corrupt store) fails
  startup loudly and quickly.
- The file contains bearer secrets at rest; permissions are restricted to the
  service user and the volume must not be publicly exposed.
- No per-token usage quotas or rate limiting are included; this decision only
  covers issuance, listing, and revocation.
