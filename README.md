# Redflagger

Detect red flags in written communication (e.g. Tinder/Bumble messages): paste
text, get a risk rating, per-flag severity + confidence, and plain-language
explanations.

> Detailed implementation plan: [`PLAN.md`](PLAN.md). Development conventions
> and Makefile usage: [`AGENTS.md`](AGENTS.md).

## Requirements

- Node.js 22+
- [Expo Go](https://expo.dev/go) on a device, or an iOS/Android simulator

## Run

```bash
make install      # npm ci
make start        # Expo dev server on :8082; scan the QR in Expo Go, or press i/a for a simulator
make start-web    # web preview at http://localhost:8082
```

The dev server uses port **8082** (`EXPO_PORT=8082`, override with
`make start-web EXPO_PORT=9000`) because port 8081 is taken by another local
project on this machine.

## Backend (Tier 3, optional remote analysis)

The backend lives in [`server/`](server/README.md) (FastAPI + llama.cpp). It
runs in deterministic **mock mode** by default, with no ML dependencies:

```bash
make server-install   # create server/.venv via uv (Python 3.11) + dev deps
make server-test      # backend pytest suite
make server-dev       # mock API on http://localhost:8088 (/health, /analyze)
```

See [`server/README.md`](server/README.md) for the API, models/RAM guidance,
Docker, and Railway deployment notes.

## Verification

```bash
make check        # pre-commit gate: typecheck + lint + unit tests
make test         # unit tests (jest)
make typecheck    # tsc --noEmit
make doctor       # expo-doctor
```
