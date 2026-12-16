# ADR-0011: Local Docker stack — static web preview behind nginx + backend

- Status: accepted
- Date: 2026-12-16

## Context

We want to run the local stack with one command (`docker compose up`):
the Expo **web preview** and the FastAPI backend. The native app itself cannot
run in Docker (it runs on a device/emulator via Expo Go/dev build); Docker here
hosts the web target and the API. The browser's `fetch` calls happen on the
host, so a compose-internal hostname like `http://server:8000` is not reachable
from the browser, while per-second `/health` polling needs a path that works
for the web build.

## Decision

- **`Dockerfile.web`** (multi-stage):
  - builder `node:22-slim`: `npm ci`, then
    `EXPO_PUBLIC_REMOTE_API_URL` build arg (default `/api`) exported, then
    `npx expo export --platform web`.
  - runtime `nginx:alpine`: copies `nginx.conf` and `dist/`.
- **`nginx.conf`**: SPA fallback (`try_files $uri $uri/ /index.html`) and a
  `/api/` reverse proxy to `http://server:8000/`. So the web build uses the
  relative base URL `/api`, and the browser reaches the backend **through nginx
  over the compose network** (same-origin, no CORS concerns).
- **`docker-compose.yml`**:
  - `server`: built from `./server` (`INSTALL_LLM=1` default), env
    `MODEL=${MODEL:-none}` and `MODEL_NAME=${MODEL_NAME:-qwen2.5-3b-instruct}`,
    mounts `./server/models:/models:ro`, publishes `${SERVER_PORT:-8088}:8000`,
    healthcheck on `GET /health` via Python `urllib` (no curl in slim image).
  - `web`: built from root `Dockerfile.web` with
    `EXPO_PUBLIC_REMOTE_API_URL=${EXPO_PUBLIC_REMOTE_API_URL:-/api}`, publishes
    `${WEB_PORT:-8082}:80`, `depends_on: server (condition: service_healthy)`.
  - Default `MODEL=none` keeps `docker compose up` working on a fresh checkout
    (mock mode). Real model: `MODEL=/models/qwen2.5-3b-instruct-q4_k_m.gguf`
    (file mounted from `server/models`, gitignored).
- **Build contexts**: root `.dockerignore` excludes `node_modules`, `.expo`,
  `dist`, `.git`, `ios`, `android`, `server`, `*.gguf`; `server/.dockerignore`
  excludes `.venv`, `models`, caches, tests — keeping the 2 GB model out of the
  build context.
- **Makefile targets** (per AGENTS.md §5): `docker-build`, `docker-up`,
  `docker-down`; env vars (`MODEL`, `WEB_PORT`, `SERVER_PORT`) pass through.
- Devcontainer is skipped for now (optional in PLAN; revisit if needed).

## Consequences

- `docker compose up` gives a self-contained preview at `http://localhost:8082`
  and API at `http://localhost:8088`; the app footer's `/health` ticker works
  through `/api/health` on the web build.
- The web image is static; changing `EXPO_PUBLIC_REMOTE_API_URL` requires a
  rebuild (`docker compose build web`). Native builds still use
  `http://localhost:8088` (or `EXPO_PUBLIC_REMOTE_API_URL` at build time).
- The compose server defaults to mock; real 3B use requires the model file in
  `server/models` and setting `MODEL` (documented in README). Real image is
  built with llama-cpp-python wheel per ADR-0007.
- Rejected: baking the model into the image (huge image, slow builds); browser
  calling `http://server:8000` (unresolvable from host); `node serve` runtime
  (extra runtime dependency); always-real default (fails without a model file).
