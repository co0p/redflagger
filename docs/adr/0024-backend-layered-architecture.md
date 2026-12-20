# ADR-0024: Python backend follows domain → use cases → adapters (historical)

- Status: inactive
- Date: 2026-12-18

## Context

The Python backend grew flat: `schemas.py` held both the domain contract and an
HTTP request DTO, `engines.py` mixed the engine port, both adapters, scoring
normalization and env wiring, and `main.py` mixed FastAPI routes, auth and
composition. AGENTS.md §3 asks for organization by use case with dependencies
pointing inward. Active ADR-0006 cites the Pydantic contract as
`server/schemas.py`, so that import path must stay valid.

## Decision

- **`server/domain/`** (no FastAPI/network imports):
  - `schemas.py` — the Pydantic contract (`AnalysisResult`, `RedFlag`,
    `Category` etc.) moved here from the root module.
  - `scoring.py` — Tier-1 scoring rules as pure functions:
    `SEVERITY_POINTS`, `rating_for_score`, `risk_score_for_flags`,
    `overall_confidence_for_flags`, `normalize_result_scores`. Both adapters use
    these instead of duplicating constants.
- **`server/usecases/`** (depends only on domain + ports):
  - `ports.py` — `AnalysisEngine` Protocol.
  - `analyze_text.py` — `analyze_text(text, engine)` action.
  - `get_health.py` — `get_health(engine)` action.
- **`server/adapters/`** (implement ports / edge concerns):
  - `mock_engine.py`, `llama_engine.py` (LlamaEngine uses
    `adapters.prompt` + `domain.scoring.normalize_result_scores`),
    `prompt.py`, `engine_factory.py` (env `MODEL` → engine),
    `http_api.py` (FastAPI `create_app`, `AnalyzeRequest` input DTO and its
    422 validation, CORS, optional bearer auth, routes calling use cases).
- **Compatibility / entry points**: root `server/schemas.py` re-exports the
  domain contract (keeps ADR-0006's path and existing imports working);
  `server/main.py` is the composition root (`app = create_app()`) and still
  re-exports `create_app`. Old `engines.py` / `prompt.py` are removed.
- **`server/Dockerfile`** copies `domain/`, `usecases/`, `adapters/` plus root
  `.py` files into the runtime stage.
- **Tests**: existing API/engine/prompt tests updated to the new module paths;
  new `tests/test_scoring.py` covers the pure scoring functions.

## Consequences

- Dependencies point inward: domain ← use cases ← adapters; engine/prompt/HTTP
  changes stay in adapters, and validation/scoring logic lives in one place.
- Slightly more files/folders for a small service — kept minimal ("loosely"
  clean: no DI framework, no repository interfaces).
- Rejected: leaving engines.py/main.py mixed (current problem); moving the
  contract without a stable path (would break active ADR-0006); a DI container
  or abstract base classes (overkill for one Protocol).
