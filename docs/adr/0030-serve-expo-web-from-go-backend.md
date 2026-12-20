# ADR-0030: Serve the Expo web app from the Go backend service

- Status: active
- Date: 2026-12-20

## Context

The Railway deployment currently exposes the Go API and supervised local
`llama-server` in one service, while the Expo web app is built and served
separately for local Compose/E2E. A second production web service and an nginx
runtime add deployment surface area. We want one Railway service to serve the
browser app and its API without changing the existing mobile API contract.

## Decision

- Build the Expo web export as a Docker build stage and copy its static output
  into the existing Go/llama.cpp runtime image. The Go HTTP server serves the
  static files and client-side route fallback; it does not add a Node or nginx
  production runtime.
- Build the browser bundle with `/api` as its default remote API URL. The Go
  server exposes `/api/health` and `/api/analyze` aliases alongside the existing
  `/health` and `/analyze` endpoints. Both URL forms share authentication,
  health behavior, analysis logic, and CORS handling.
- Keep one Railway service and the existing model volume. Local Compose also
  runs a single service; it can publish the same container port on the
  configured web and API host ports.
- Playwright does not build or launch a system under test. The caller exports
  the web app and starts the Go server separately; Playwright targets
  `PLAYWRIGHT_BASE_URL` (default `http://localhost:8088`). Local deterministic
  testing uses `MODEL=none` and UI flows that disable optional tiers. The live
  Playwright job targets the deployed webpage and exercises its same-origin API.
- Rejected: a second Railway static-web service (duplicates deployment,
  configuration, and origin management); nginx in the production image (an
  additional runtime and proxy when Go already owns HTTP); compile-time Go
  embedding of generated assets (couples the Go build directly to generated
  frontend sources without removing the need for a web build stage).

## Consequences

- Production has one HTTP service and one public origin for the web app and API;
  browser requests need no cross-origin configuration.
- Docker builds require Node/npm to export the web app, but the deployed image
  still runs only Go and `llama-server`.
- The Docker build context becomes the repository root so the frontend and Go
  backend can be built into one image. Build ignores must continue excluding
  dependencies, generated native projects, and model weights.
- Railway live Playwright verification now requires the deployed service URL to
  serve both `/` and the API. Local E2E remains deterministic with the mock
  engine.
