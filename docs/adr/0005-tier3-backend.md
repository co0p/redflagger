# ADR-0005: Tier-3 backend — FastAPI + llama.cpp with injectable engines

- Status: inactive
- Date: 2026-12-16

## Context

The app needs a "slow but accurate" remote fallback (Tier 3) that returns the
same `AnalysisResult` JSON shape as Tier 1. It must be runnable locally with no
RAM/GPU (mock mode) so the app, tests, and Docker stack can be built before a
model is hosted, and deployable to Railway later. Local dev machine has
Python 3.9 only; `uv` provides Python 3.11.

## Decision

- **FastAPI + Pydantic v2** (`server/main.py`, `server/schemas.py`):
  - `GET /health` → `{status, mode, model}`.
  - `POST /analyze` `{text}` → `AnalysisResult`; Pydantic `Literal` types mirror
    the TS contract exactly (camelCase keys, 12 categories, severity/rating
    bands, confidence 0..1). Text is trimmed and must be ≥ 3 characters (422
    otherwise).
  - `create_app(engine)` accepts an injected engine for tests; module-level
    `app = create_app()` reads env. Permissive CORS so the web preview can call
    it in Phase 6/7.
- **Engine protocol** (`server/engines.py`):
  - `MockEngine` (`MODEL=none`, default): deterministic keyword→canned results
    (love-bombing/gaslighting/financial-request, else clean low risk), tagged
    `source: "remote", model: "mock"`.
  - `LlamaEngine` (`MODEL=<path to .gguf>`): `llama-cpp-python`, chat completion
    with a strict JSON-only prompt (`server/prompt.py`), code-fence-tolerant
    JSON extraction, Pydantic validation, one corrective retry at temperature 0,
    `source`/`model` forced server-side, generation guarded by a lock. Import
    of `llama_cpp` is lazy so mock mode/tests never need it.
- **Prompt** (`server/prompt.py`): lists all 12 categories with one-line
  meanings, scoring bands/points matching Tier 1, exact JSON schema, rules
  (verbatim snippet, 1–2 sentence explanation, empty flags for neutral text,
  no markdown). `build_messages(text, model_name)` fills the model name.
- **Dependencies split** so mock dev/test stays light:
  - `requirements-core.txt` — fastapi, uvicorn[standard], pydantic
  - `requirements.txt` — core + `llama-cpp-python` (production / real mode)
  - `requirements-dev.txt` — core + pytest + httpx
- **Dockerfile** multi-stage: builder installs core, and only when
  `ARG INSTALL_LLM=1` (default, for production) installs build tools + full
  requirements; runtime copies installed packages and runs
  `uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}`. Mock compose builds in
  Phase 6 pass `INSTALL_LLM=0`.
- **Railway**: service Root Directory = `server`; `server/railway.json` sets
  Dockerfile build + `/health` healthcheck.
- **Makefile** (per AGENTS.md §5): `server-install` (uv venv with Python 3.11 +
  dev deps), `server-test` (pytest), `server-dev` (uvicorn mock mode on :8088).
- **RAM guidance** documented in `server/README.md`: 7B Q4 ≈ 6–8 GB RAM;
  3B Q4 ≈ 3 GB on a budget.

## Consequences

- Mock mode makes the API testable end-to-end with zero ML dependencies; all
  contract validation is enforced by Pydantic on the server.
- Real LLM mode's Docker build compiles llama.cpp (slow, needs build tools) and
  needs a GGUF file mounted/present at `MODEL`; local unit tests exercise the
  engine with a fake LLM object, not the compiled library.
- No auth/rate limiting yet — the endpoint is public by design for now; revisit
  before exposing a costly model publicly.
- Rejected: Flask (weaker validation/typing), torch/transformers runtime
  (heavier RAM/footprint), requiring llama.cpp locally for mock/tests,
  auto-downloading models at startup (unpredictable memory/disk).
