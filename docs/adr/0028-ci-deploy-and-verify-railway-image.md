# ADR-0028: CI publishes, deploys, and verifies Railway with live e2e

- Status: active
- Date: 2026-12-20

## Context

ADR-0027 chooses a ClickOps-configured Railway service that runs a GHCR image.
Sightradar's `ci.yml` provides a useful pipeline shape: test/build and publish
the image, explicitly redeploy the configured Railway image source, then verify
the deployed service rather than treating a successful deploy command as proof
of a healthy release. Redflagger also needs to ensure that its production model
service is in real LLM mode and can handle an `/analyze` request. The regular
frontend Playwright suite is deterministic when pointed at a mock SUT (ADR-0023);
a separate live-remote browser spec exercises the product UI against production
without changing that deterministic suite.

## Decision

- Replace the source-upload Railway workflow with one
  **`.github/workflows/ci.yml`** pipeline on every push to `main` and
  `workflow_dispatch` for a manual run. Checks and image publishing run on
  main-branch updates; Railway deployment is separately opt-in, matching
  Sightradar's publish/deploy arrangement once infrastructure is configured.
- Run `make check` and `make server-test` before publishing. Build the Go backend
  with the digest-pinned official llama.cpp runtime image for `linux/amd64`, tag it with the
  commit SHA and `latest`, and push to `ghcr.io/co0p/redflagger-server` using the
  workflow's `GITHUB_TOKEN` with
  `packages: write`.
- Publish the image independently of deployment configuration. Gate the
  Railway deploy-and-verify jobs on repository variable
  `RAILWAY_DEPLOY_ENABLED == 'true'`; while it is unset, the checks and GHCR
  publish still run and deployment verification is skipped rather than failed.
  This lets the repository land before Railway infrastructure is configured.
  Once enabled, redeploy the ClickOps-configured Railway service from its
  configured GHCR image source using the pinned Railway CLI and
  `RAILWAY_SERVICE_ID`. Serialize the entire production pipeline so concurrent
  pushes cannot race while updating `latest` and triggering a redeploy.
  GitHub Actions uses `RAILWAY_TOKEN` scoped to the target Railway
  project/environment; it does not create or mutate Railway infrastructure.
- Follow deployment with a bounded readiness check and **live API smoke test**
  against `REMOTE_API_URL`. The smoke test calls `GET /health`, requires
  `mode: "llm"` and a non-empty model name, then posts a representative message
  to `/analyze` (including `REDFLAGGER_TOKEN` when configured) and validates the
  `AnalysisResult`. This catches missing model files and mock mode before
  browser verification.
- Railway's configured `/health` probe must be able to authenticate if
  `REDFLAGGER_TOKEN` protects that route. Until this has been verified in the
  ClickOps service, leave the token unset; CI's API and browser checks support
  the token when the Railway healthcheck is configured compatibly.
- After the API smoke passes, run a separate **Playwright e2e-verification job**
  against the already-deployed web app URL. Playwright does not build or launch
  the SUT. The live spec opens Settings through the UI, enables remote analysis,
  checks connection, saves settings, then analyzes a love-bombing sample. Assert
  the result source is `Remote LLM`, a model is shown, and the remote tier ran.
- Keep the current `make e2e` suite deterministic and frontend-only (ADR-0023),
  targeting an independently started Go server in mock mode. Add a separate
  `make e2e-live` target for the production remote spec so regular local runs do
  not require Railway or secrets. Keep build, publish, redeploy, and smoke-test
  commands behind narrow Makefile targets.
- To enable Railway deployment, set repository variable
  `RAILWAY_DEPLOY_ENABLED=true`, secrets `RAILWAY_TOKEN` and
  `RAILWAY_SERVICE_ID`, and repository variable `REMOTE_API_URL`;
  `REDFLAGGER_TOKEN` is optional and must match the Railway service variable if
  endpoint auth is enabled.

## Consequences

- With Railway deployment enabled, a green workflow means the frontend/backend
  checks passed, the image was published, Railway was redeployed, the live LLM
  API passed its smoke request, and the product UI successfully ran a remote-tier
  analysis. While Railway is unconfigured and the gate is off, the workflow only
  checks and publishes; deployment jobs are skipped.
- The initial Railway project, service, GHCR source, volume, model upload,
  environment variables, and domain remain owner-managed ClickOps. Model weights
  are not built into or published with the application image.
- Until the opt-in variable, Railway credentials, and ClickOps resources are
  configured, CI reports Railway deployment jobs as skipped; it still validates
  and publishes the image. Once enabled, API smoke and browser verification each
  perform real inference, adding model latency and CPU usage to each deployment
  check.
- If `REDFLAGGER_TOKEN` is enabled, Railway's health probe and CI must both be
  able to authenticate to `/health`; ensure the health-check configuration is
  compatible with the backend's auth behavior.
- Rejected: treating Railway's deploy command or `/health` alone as sufficient
  (would miss missing model files, mock mode, and inference failures); replacing
  all frontend e2e with a live suite (ADR-0023's deterministic local suite
  remains valuable); accepting API-only verification (would not exercise the
  app's Settings and tier orchestration); Railway image auto-updates without an
  explicit workflow-owned redeploy (less traceable than publish-then-redeploy).

## References

- Sightradar: `docs/ADR-003-ci-deployment.md` and
  `.github/workflows/ci.yml` in `/Users/juliangodesa/repositories/sightradar`.
- [Railway volume CLI](https://docs.railway.com/cli/volume)
- ADR-0023 (frontend-only local Playwright e2e) and ADR-0027 (GHCR image and
  ClickOps Railway service).
