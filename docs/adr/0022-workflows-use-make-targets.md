# ADR-0022: GitHub workflows invoke Makefile targets

- Status: accepted
- Date: 2026-12-18
- Supersedes: workflow execution details in ADR-0019 §CI and ADR-0020
  (`container: ghcr.io/railwayapp/cli:5.4.2`)

## Context

AGENTS.md §5 says all development/testing/releasing activities go through the
Makefile. The workflows were running raw commands (`npm ci`,
`npx expo prebuild`, `./gradlew`, `railway up`), so CI behavior could drift from
the local targets and wasn't reproducible with a single `make` command.

## Decision

- **`release.yml`**: install toolchain (Node 22, JDK 17, Android SDK), then
  `make install` → `make apk`; upload
  `android/app/build/outputs/apk/release/*.apk` as the `redflagger-apk`
  artifact. Locally the same is `make install && make apk`.
- **`deploy.yml`**: no longer uses the Railway CLI container. It runs on
  `ubuntu-latest` with Node 22 and calls `make deploy` with `RAILWAY_TOKEN`
  (secret) and `RAILWAY_SERVICE` (repo variable, default `server`). The
  Railway CLI version is a Makefile variable (`RAILWAY_CLI_VERSION ?= 5.4.2`),
  so the pin is single-sourced and the exact same command runs locally:
  `RAILWAY_TOKEN=… RAILWAY_SERVICE=… make deploy` (or `railway login` first).
- A GitHub-only step remains where unavoidable (artifact upload, checkout,
  toolchain setup) — all build/deploy logic is in Make.

## Consequences

- CI and local runs share one command surface; updating a target updates both.
- Deploy no longer depends on the GHCR CLI image (one less external moving
  part); the CLI is fetched/pinned by `npx @railway/cli@5.4.2` inside
  `make deploy`.
- Rejected: keeping the CLI container and duplicating `railway up` in YAML.
