# ADR-0022: GitHub workflows invoke Makefile targets

- Status: active
- Date: 2026-12-18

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
- **`.github/workflows/ci.yml`**: frontend/backend checks and GHCR publishing,
  plus optional Railway redeployment and deployment verification, invoke
  Makefile targets (`make check`, `make server-test`, `make ghcr-push`,
  `make railway-redeploy`, `make railway-smoke`, `make e2e-live`). The pinned
  Railway CLI version is a Makefile variable, and the same publish/redeploy/
  verification commands can be run locally. Workflow-only setup remains in
  YAML (toolchains, credentials, Docker login, and job ordering).
- A GitHub-only step remains where unavoidable (artifact upload, checkout,
  toolchain setup) — all build/deploy logic is in Make.

## Consequences

- CI and local runs share the Makefile command surface for project activities;
  workflow-only authentication and job ordering remain in GitHub Actions.
- Railway redeployment uses the pinned Railway CLI inside
  `make railway-redeploy`.
- Rejected: keeping the CLI container and duplicating `railway up` in YAML.
