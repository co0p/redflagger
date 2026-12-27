# Redflagger backend (Tier 3)

Go web/API service implementing the `AnalysisResult` contract shared with the
mobile app's Tier-1 rule engine (`src/domain/types.ts`). One Railway service
serves both the Expo web export and API; real GGUF inference is provided by a
supervised local `llama-server` process from the pinned llama.cpp runtime image.

## Layout (domain → use cases → adapters)

```
types.go             shared AnalysisResult/RedFlag and health contracts
scoring.go           pure score normalization and contract validation
engine.go            engine port, deterministic mock, env-based composition
usecases.go          analyze-text and health use cases
tokens.go            flat-file API token allowlist store + constant-time checks
token_admin.go       admin token create/list/revoke HTTP handlers
prompt.go            model prompt, llama.cpp request DTOs, JSON validation
llama_process.go     llama-server lifecycle and OpenAI-compatible adapter
http.go              static web hosting, API routes, validation, auth, composition
cmd/railway-smoke/   bounded readiness + real /analyze deployment verifier
cmd/token-admin/     create/list/revoke client for the admin API
```

The domain/scoring layer is standard-library-only. HTTP and process/network
details stay at the edge; mock and llama-server adapters implement `AnalysisEngine`.

## Endpoints

| Method | Path       | Body            | Response                                    |
|--------|------------|-----------------|---------------------------------------------|
| GET    | `/health`, `/api/health` | — | `{ "status": "ok", "mode", "model" }` |
| POST   | `/analyze`, `/api/analyze` | `{ "text": "…" }` | `AnalysisResult` JSON (422 if text < 3 chars) |
| POST   | `/admin/tokens`, `/api/admin/tokens` | `{ "meta": "..." }` | 201 `{ id, token, meta, createdAt }` |
| GET    | `/admin/tokens`, `/api/admin/tokens` | — | `{ "tokens": [{ id, token, meta, createdAt, revokedAt }] }` |
| DELETE | `/admin/tokens/{id}`, `/api/admin/tokens/{id}` | — | `{ id, revokedAt }` (404 unknown id) |

The web app and API share an origin. CORS remains open for native clients or
external callers that use `/health` and `/analyze` directly.

### API token allowlist

Tokens are stored in a flat JSON file at `TOKEN_STORE_PATH` (local default
`./data/tokens.json`, container `/data/tokens.json`), loaded at startup, and
written atomically behind a mutex. A missing file is created empty (0600) at
startup to prove the path is writable. Entries are
`{ id, token, meta, createdAt, revokedAt }`; issued tokens look like
`rf_<base64url(32 random bytes)>`, and revoked entries stay listed with their
`revokedAt` timestamp.

- `REDFLAGGER_ADMIN_TOKEN` is required at startup; the server exits with an
  error if it is unset, or if the token store is unreadable, unwritable,
  corrupt, or contains invalid/duplicate entries.
- Admin routes require `Authorization: Bearer <REDFLAGGER_ADMIN_TOKEN>`; missing
  or wrong credentials get 401. User tokens and the admin token are not
  interchangeable across route groups.
- `/health` and `/analyze` always require a bearer token matching an active
  allowlist entry. There is no open fallback: an empty allowlist rejects every
  user request with 401, and revoked/unknown/missing tokens also get 401.
  Revoking the last token does not reopen the API; the admin API can still
  issue new tokens.
- Malformed create bodies get 422; the `meta` field is free text.

Manage tokens locally with the CLI (or the `make` wrappers):

```bash
REDFLAGGER_ADMIN_TOKEN=admin make server-dev
# In another terminal:
REDFLAGGER_ADMIN_TOKEN=admin make token-create META="alice — beta tester"
REDFLAGGER_ADMIN_TOKEN=admin make token-list
REDFLAGGER_ADMIN_TOKEN=admin make token-revoke ID=<id>
```

`make` targets use `REMOTE_API_URL` when set, otherwise
`http://localhost:8088`. The underlying CLI reads
`REMOTE_API_URL` and `REDFLAGGER_ADMIN_TOKEN`:

```bash
cd server
REDFLAGGER_ADMIN_TOKEN=admin REMOTE_API_URL=http://localhost:8088 \
  go run ./cmd/token-admin create --meta "alice — beta tester"
REDFLAGGER_ADMIN_TOKEN=admin REMOTE_API_URL=http://localhost:8088 \
  go run ./cmd/token-admin list
REDFLAGGER_ADMIN_TOKEN=admin REMOTE_API_URL=http://localhost:8088 \
  go run ./cmd/token-admin revoke <id>
```

Enter an issued `rf_...` token in the app's Settings as the Remote API token.

## Environment variables

| Variable      | Default      | Meaning                                                      |
|---------------|--------------|--------------------------------------------------------------|
| `MODEL`       | `none`       | `none` = deterministic mock; otherwise path to a `.gguf` file |
| `MODEL_NAME`  | file name    | Label returned in `AnalysisResult.model`                     |
| `LLM_N_CTX`   | `4096`       | Context window for llama.cpp                                 |
| `PORT`        | `8000`       | Port the Go web/API service listens on                       |
| `WEB_DIR`     | (unset)      | Static Expo export directory; empty disables static hosting  |
| `REDFLAGGER_ADMIN_TOKEN` | required | Bearer token for `/admin/*`; startup fails when unset |
| `TOKEN_STORE_PATH` | `./data/tokens.json` (`/data/tokens.json` in Docker) | Flat JSON token allowlist path; missing file is created empty at startup |
| `LLAMA_SERVER_BINARY` | `/app/llama-server` in Docker | Override the llama.cpp executable path |

## Local development (mock mode — no ML deps)

```bash
make build-web        # build dist/ using EXPO_PUBLIC_REMOTE_API_URL=/api
make server-install   # Go module download
make server-test      # Go unit/API tests
```

In one terminal, start Go after the export (admin token is required):

```bash
REDFLAGGER_ADMIN_TOKEN=admin make server-dev   # serves dist/ plus API at http://localhost:8088
```

The token store starts empty, so issue a client token before calling user
routes:

```bash
REDFLAGGER_ADMIN_TOKEN=admin make token-create META="local dev"
```

In another terminal, run Playwright against that already-running SUT (the
deterministic local specs do not call `/health` or `/analyze` directly; the app
shows the offline status if no token is configured):

```bash
make e2e
```

```bash
TOKEN=rf_...   # from token-create output
curl http://localhost:8088/health -H "Authorization: Bearer $TOKEN"
curl -X POST http://localhost:8088/analyze \
  -H "Authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"text":"You are my soulmate"}'
```

Testing real LLM mode locally requires llama.cpp's `llama-server` binary and a
GGUF model file. Set `LLAMA_SERVER_BINARY` if the executable isn't on PATH:

```bash
REDFLAGGER_ADMIN_TOKEN=admin \
  LLAMA_SERVER_BINARY=/path/to/llama-server \
  MODEL=/path/to/qwen2.5-7b-instruct-q4_k_m.gguf make server-dev
```

## Models & RAM (CPU-only)

| Model                     | Q4 size | Practical RAM |
|---------------------------|---------|---------------|
| Qwen2.5 7B Instruct (Q4_K_M) | ~4.7 GB | **6–8 GB** |
| Qwen2.5 3B Instruct / Llama 3.2 3B (Q4) | ~2–2.2 GB | **~3 GB** |
| Qwen2.5 1.5B Instruct (Q4) | ~1.1 GB | ~2 GB |
| Qwen2.5 0.5B Instruct (Q4_K_M) | ~0.4 GB | <1 GB — good for verifying the real LLM plumbing on a small Docker VM; answer quality is low |

Railway's default container memory is far below 6–8 GB — you need a plan with
enough RAM (or a volume) for a 7B model. Run `MODEL=none` (mock) when you just
need the API wiring, tests, or the Docker preview.

## Local web E2E

Build and start the local system under test yourself; Playwright does not launch
servers or build the app:

```bash
make build-web
# In a separate terminal:
REDFLAGGER_ADMIN_TOKEN=admin make server-dev
# Then point Playwright at the already-running app (default: localhost:8088):
make e2e
```

Set `PLAYWRIGHT_BASE_URL` to target another running SUT. `make e2e-live` uses
`REMOTE_API_URL` as that base URL and verifies the deployed web app and real LLM.

## Docker Compose (full local app)

From the repo root: `REDFLAGGER_ADMIN_TOKEN=admin make docker-build`,
`REDFLAGGER_ADMIN_TOKEN=admin make docker-up` (web app at
http://localhost:8082 and API at http://localhost:8088; both use one container),
`make docker-down`. For the real model:
`REDFLAGGER_ADMIN_TOKEN=admin MODEL=/models/qwen2.5-3b-instruct-q4_k_m.gguf make docker-up` (the GGUF is
mounted from `server/models/`). The web app calls the backend through same-origin
`/api` routes. The compose healthcheck calls `/health` with
`REMOTE_API_TOKEN`, so start the service, issue a token with `make token-create`
(set `REMOTE_API_TOKEN` to it), and recreate the service to mark it healthy.

## Docker (backend image)

```bash
# Production image layers the Go API and Expo web build over the official
# llama.cpp CPU server image — needs a mounted model file at runtime.
docker build -f server/Dockerfile -t redflagger-server .

# Run for real with a mounted GGUF model (Qwen2.5-0.5B Q4 fits 2 GB RAM):
docker run --rm -p 8000:8000 \
  -e REDFLAGGER_ADMIN_TOKEN=admin \
  -v "$PWD/server/models:/models:ro" \
  -e MODEL=/models/qwen2.5-0.5b-instruct-q4_k_m.gguf \
  -e MODEL_NAME=qwen2.5-0.5b-instruct \
  redflagger-server

```

`MODEL=none` starts Go in mock mode and does not spawn `llama-server`. For real
inference, the Go process starts `/app/llama-server` with the model, waits for
its `/health` endpoint before serving, and stops the child on shutdown.
The image index supports both ARM64 and AMD64; the Railway publish target is
`linux/amd64`, while local ARM Macs can run the native ARM64 variant.

## Railway

- Configure the Railway service in the dashboard (ClickOps) to use
  `ghcr.io/co0p/redflagger-server:latest` as its Docker image source. The root
  route serves the Expo web app and `/api/*` reaches the Go API. CI publishes
  both `latest` and a commit-SHA tag, then explicitly redeploys the configured
  source; publishing the image alone does not deploy it. Railway does not build
  from this repository, so the source Root Directory is not used.
- Attach a persistent volume mounted at `/models`. Download the selected GGUF
  locally and upload it to the Railway volume with
  `railway volume files --volume <volume-name> upload ./model.gguf /model.gguf`
  (or use `railway volume browse /`). Set `MODEL=/models/model.gguf`,
  `MODEL_NAME`, and enough service memory. Keep the GGUF out of the Docker image.
  For a mock-only API check, set `MODEL=none` instead.
- Set `/health` as the Railway health check. `/health` requires a bearer token
  matching an active allowlist entry, so Railway's health probe must be
  configured compatibly with that auth requirement; otherwise the deployment
  will fail its health check loudly rather than serving unauthenticated.
- Token persistence on Railway: mount a volume at `/data` and keep
  `TOKEN_STORE_PATH=/data/tokens.json` (or point it at a path on another
  mounted volume). Without a persistent volume, the allowlist resets on
  redeploy. Set `REDFLAGGER_ADMIN_TOKEN` as a service secret to enable the
  admin API; `make token-create`, `make token-list`, and `make token-revoke`
  work against Railway when `REMOTE_API_URL` and `REDFLAGGER_ADMIN_TOKEN` are
  exported locally. The `docker-compose.yml` service mounts `./server/data`
  at `/data` for local persistence. Clients (including CI and the app's
  Settings screen) use an issued `rf_...` token as their Remote API token.
- CI runs checks and publishes the Docker image on pushes to `main`
  (`.github/workflows/ci.yml`). Railway deployment and live verification are
  **skipped by default** because Railway is not configured yet. To enable them,
  set repository variable `RAILWAY_DEPLOY_ENABLED=true` and configure GitHub
  Actions secrets `RAILWAY_TOKEN`, `RAILWAY_SERVICE_ID`, and
  `REMOTE_API_TOKEN` (an issued allowlist token), plus repository variable
  `REMOTE_API_URL`. Configure the Railway service, model volume, and public
  domain first. The Railway project token must be environment-scoped to the
  target service. `GITHUB_TOKEN` publishes the image;
  if the GHCR package is private, configure separate package-read credentials
  in Railway. Local equivalents after Docker/GHCR/Railway login are
  `make ghcr-push`, `make railway-redeploy`, and
  `REMOTE_API_URL=https://<service>.up.railway.app REMOTE_API_TOKEN=rf_... make railway-smoke`.
- No rate limiting yet — add it before exposing a costly model publicly.
