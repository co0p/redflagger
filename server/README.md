# Redflagger backend (Tier 3)

FastAPI service that returns the same `AnalysisResult` contract as the mobile
app's Tier-1 rule engine (`src/domain/types.ts`).

## Layout (domain → use cases → adapters)

```
domain/     schemas.py (Pydantic contract), scoring.py (pure Tier-1 scoring)
usecases/   ports.py (AnalysisEngine Protocol), analyze_text.py, get_health.py
adapters/   mock_engine.py, llama_engine.py, prompt.py, engine_factory.py, http_api.py
schemas.py  stable re-export of domain/schemas.py (import path cited by ADR-0006)
main.py     composition root (`app = create_app()`)
```

Dependencies point inward: `usecases/` imports only `domain/` + its own ports;
FastAPI/HTTP DTOs, prompt text, and engines live in `adapters/`.

## Endpoints

| Method | Path       | Body            | Response                                    |
|--------|------------|-----------------|---------------------------------------------|
| GET    | `/health`  | —               | `{ "status": "ok", "mode", "model" }`       |
| POST   | `/analyze` | `{ "text": "…" }` | `AnalysisResult` JSON (422 if text < 3 chars) |

CORS is open (`*`) so the Expo web preview can call it.

## Environment variables

| Variable      | Default      | Meaning                                                      |
|---------------|--------------|--------------------------------------------------------------|
| `MODEL`       | `none`       | `none` = deterministic mock; otherwise path to a `.gguf` file |
| `MODEL_NAME`  | file name    | Label returned in `AnalysisResult.model`                     |
| `LLM_N_CTX`   | `4096`       | Context window for llama.cpp                                 |
| `PORT`        | `8000`       | Port uvicorn listens on (in Docker)                          |
| `REDFLAGGER_TOKEN` | (unset) | When set, `/health` and `/analyze` require `Authorization: Bearer <token>` (else 401) |

## Local development (mock mode — no ML deps)

```bash
make server-install   # uv venv server/.venv (Python 3.11) + dev deps
make server-test      # pytest
make server-dev       # uvicorn in mock mode on http://localhost:8088
```

```bash
curl http://localhost:8088/health
curl -X POST http://localhost:8088/analyze \
  -H 'content-type: application/json' \
  -d '{"text":"You are my soulmate"}'
```

Testing the real Llama mode locally requires `llama-cpp-python` and a GGUF
model file:

```bash
uv pip install --python server/.venv/bin/python -r server/requirements.txt   # compiles llama.cpp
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

## Docker Compose (full local stack)

From the repo root: `make docker-build`, `make docker-up` (web preview at
http://localhost:8082 + backend at http://localhost:8088 in mock mode),
`make docker-down`. For the real model:
`MODEL=/models/qwen2.5-3b-instruct-q4_k_m.gguf make docker-up` (the GGUF is
mounted from `server/models/`). The web preview calls the backend through
nginx `/api/` (see ADR-0011).

## Docker (backend image)

```bash
# Real model build (default): installs llama-cpp-python (prebuilt CPU wheel,
# pinned 0.3.19; falls back to compiling) — needs a model file at runtime
docker build -t redflagger-server ./server

# Run for real with a mounted GGUF model (Qwen2.5-0.5B Q4 fits 2 GB RAM):
docker run --rm -p 8000:8000 \
  -v "$PWD/server/models:/models:ro" \
  -e MODEL=/models/qwen2.5-0.5b-instruct-q4_k_m.gguf \
  -e MODEL_NAME=qwen2.5-0.5b-instruct \
  redflagger-server

# Mock-only build: skips llama-cpp-python (fast, used by docker compose)
docker build -t redflagger-server ./server --build-arg INSTALL_LLM=0
docker run --rm -p 8000:8000 -e MODEL=none redflagger-server
```

See ADR-0007 for why `llama-cpp-python` is pinned to a wheel-published version.

## Railway

- Service **Root Directory**: `server` (so `railway.json` and `Dockerfile` apply).
- `railway.json` sets the Dockerfile builder and `/health` healthcheck.
- Set `MODEL=none` for a mock deployment, or mount a volume with a `.gguf`
  file and set `MODEL=/path/to/model.gguf` (plus enough RAM).
- Optional `REDFLAGGER_TOKEN` env enables `Authorization: Bearer <token>` auth
  on `/health` and `/analyze`; enter the same token in the app's Settings.
- CI deploys on `server/**` pushes to `main` (`.github/workflows/deploy.yml`)
  by running `make deploy`; add repo secret `RAILWAY_TOKEN` and variable
  `RAILWAY_SERVICE_ID`. The CLI is pinned to `5.4.2` (v5.3.0 had a
  project-token regression) in the Makefile — locally run the same command.
  No rate limiting yet — add it before exposing a costly model publicly.
