# ADR-0029: Migrate the backend to Go and supervise local llama-server

- Status: active
- Date: 2026-12-20

## Context

The Tier-3 backend was Python/FastAPI with a Pydantic contract and
`llama-cpp-python` for local GGUF inference. The owner prefers Go. The migration
must not break the app's `/health` and `/analyze` API, the shared
`AnalysisResult` contract, existing deterministic mock behavior, or the live
LLM-backed Railway deployment. Railway remains ClickOps-managed as one service
with its existing `/models` volume.

## Decision

- Replace the backend API, domain, use cases, adapters, and tests with Go using
  the standard library where practical. Keep the JSON contract, validation
  behavior (trim and reject text shorter than 3 characters), bearer-token auth,
  permissive CORS, mock results, scoring normalization, prompt, one corrective
  model-output retry, and model metadata behavior compatible with the current
  service.
- Keep inference on llama.cpp, but run its `llama-server` executable as a
  supervised child process in the same Railway container. Go owns process
  startup/shutdown and readiness; the LLM adapter calls the child over loopback
  using its OpenAI-compatible chat-completions endpoint. `MODEL=none` keeps a
  fast, dependency-free mock mode and does not start the child.
- Build Go as a static application binary and layer it with the digest-pinned
  official CPU `llama.cpp` server image. The official image provides the GGUF runtime;
  the app image continues to exclude model weights. Retain `MODEL`,
  `MODEL_NAME`, `LLM_N_CTX`, `PORT`, and `REDFLAGGER_ADMIN_TOKEN` auth
  configuration.
- Keep GHCR publishing independent of Railway setup. Once Railway is configured
  and `RAILWAY_DEPLOY_ENABLED=true`, explicitly redeploy the ClickOps service,
  run the API smoke, and verify the deployed app with Playwright. Update Makefile
  targets, Compose health checks, backend docs, and active ADR references to use
  Go.
- Rejected: Go bindings that link llama.cpp through CGO (tighter in-process
  inference, but increases cross-platform and native build maintenance); a
  separate Railway model service (adds infrastructure and networking contrary
  to the requested single-service setup); switching to mock-only or a remote
  hosted inference provider (would remove the current self-hosted LLM capability
  or change privacy/cost behavior).

## Consequences

- Go handles the application API/domain and retains the existing model-serving
  capability without coupling the Go module to llama.cpp's C++ build interface.
- The container pins compatible Go and the verified llama.cpp server image
  digest. Go detects a failed child, waits for model readiness before reporting
  LLM health, and terminates the child during shutdown.
- Mock-mode local development and tests stay lightweight. Live LLM requests
  still require a valid GGUF at `MODEL` and sufficient memory, and use the
  existing Railway volume.
- Python backend dependencies and pytest commands were removed during the Go
  contract, scoring, API, and deployment-smoke checks were added.
  `server/railway.json` and the external HTTP contract remain unchanged.

## Implementation follow-up

- The Go service, tests, Docker image, Make targets, README, and deployment smoke
  command now implement this decision.
- The previously selected `server-b13489` llama.cpp tag was not present in GHCR.
  The Dockerfile uses the verified multi-platform image-index digest for the
  official `server` image; Docker selects the matching platform manifest for
  local ARM and Railway `linux/amd64` builds. The
  inherited Docker healthcheck is disabled because the Go API owns the public
  health endpoint. `make docker-build-backend` successfully builds this image.

## References

- ADR-0005 (historical Python backend decision; already inactive).
- ADR-0027 (ClickOps Railway image and separate model volume).
- ADR-0028 (publish, redeploy, and production verification sequence).
- [llama.cpp server Docker image and API](https://github.com/ggml-org/llama.cpp/blob/master/docs/docker.md)
