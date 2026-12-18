# ADR-0020: Railway backend deploy via GitHub Actions

- Status: accepted
- Date: 2026-12-18

## Context

Phase 12 wants every `server/**` push to `main` to deploy the backend to
Railway. Railway's CLI v5.3.0 (June 2026) regressed project-token auth in CI
("Not signed in"); the fix landed in v5.4.2 (issue #947). CLI versions now
reach 5.90.x. We also need a local `make deploy` equivalent.

## Decision

- **`.github/workflows/deploy.yml`**:
  - triggers on `push` to `main` with `paths: ['server/**', '.github/workflows/deploy.yml']`
    plus `workflow_dispatch`.
  - runs in `container: ghcr.io/railwayapp/cli:5.4.2` (pinned to the first
    fixed version; never `latest` — verified the GHCR tag exists).
  - env `RAILWAY_TOKEN: ${{ secrets.RAILWAY_TOKEN }}` (project/environment
    token) and `SVC_ID: ${{ vars.RAILWAY_SERVICE_ID }}`.
  - `actions/checkout@v4`, then `cd server && railway up --service="$SVC_ID"`
    (uploads the `server/` directory so `server/railway.json` and
    `server/Dockerfile` are the build context; service Root Directory should
    also be `server`).
  - `concurrency` group prevents overlapping deploys.
- **`make deploy`** (`RAILWAY_SERVICE ?= server`): `cd server && npx --yes
  @railway/cli@5.4.2 up --service="$(RAILWAY_SERVICE)"` — same CLI pin for
  local/interactive use (`railway login` or `RAILWAY_TOKEN`).
- **Manual one-time setup** (documented in README/server README, cannot be done
  from the repo): create the Railway project/service, set Root Directory
  `server`, env `MODEL` (default `none` mock) / `MODEL_NAME` /
  `REDFLAGGER_TOKEN`, optionally attach a volume for a real GGUF, create the
  project token secret (`RAILWAY_TOKEN`) and `RAILWAY_SERVICE_ID` repo variable.

## Consequences

- Pushing backend changes to `main` deploys automatically; app-only changes are
  skipped by the path filter.
- Deploy verification (green workflow, `/health` 200, Settings Check connection)
  requires the owner's Railway account and token, so it remains a manual step.
- Bumping the CLI is a one-line change after confirming the release works with
  project tokens.
- Rejected: `latest` (the v5.3.0 incident), pinning 5.2.0 (predates the fix),
  deploying from the repo root (Dockerfile context would be wrong unless Root
  Directory is configured — running from `server/` works either way).
