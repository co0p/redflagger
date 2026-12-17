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

### On-device LLM (Tier 2, optional)

Qwen2.5 1.5B can run privately on the phone via `react-native-executorch`
(1.0.0). This requires a **development build** — not Expo Go — on iOS 17+ /
Android 8+:

```bash
npx expo run:ios       # or: npx expo run:android / eas build --profile development
```

Enable **Settings → Enable on-device LLM (Tier 2)**; pressing **Analyze** then
runs it automatically alongside local rules. The model (~1.1 GB) downloads and
caches on first use. On web/Expo Go the footer shows `On-device LLM · Dev build
only`. See ADR-0013 for the executorch setup and pinned native peer versions.

### Remote LLM (Tier 3, optional)

Local rules always run on-device. To enable the Tier-3 server LLM, open
**Settings** in the app, set the **Remote API URL** (default
`http://localhost:8088`; the Docker web build uses `/api`), toggle **Enable
remote LLM (Tier 3)**, and save. Pressing **Analyze** then runs all enabled
tiers in order (rules → on-device → remote): flags are merged by category
(highest confidence wins the explanation), scores are recomputed, and the
results footer shows each tier's status — `Ran · N flags`, `Skipped`, or
`Failed` with the error. If a tier fails, the other results are kept.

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

## Docker (web preview + backend)

Run the Expo **web preview** and the backend together (mock mode by default):

```bash
make docker-build
make docker-up        # web: http://localhost:8082 · API: http://localhost:8088
make docker-down
```

With the real 3B model (GGUF in `server/models/`, gitignored):

```bash
MODEL=/models/qwen2.5-3b-instruct-q4_k_m.gguf make docker-up
```

The web container serves the static Expo export via nginx, which also proxies
`/api/` to the `server` service over the compose network (browser calls
`/api/health`, `/api/analyze`). Override host ports with `WEB_PORT` /
`SERVER_PORT`. Docker does **not** host the native app — use `make start` with
Expo Go or a simulator for that. See ADR-0011 for details.

## Verification

```bash
make check        # pre-commit gate: typecheck + lint + unit tests
make test         # unit tests (jest)
make typecheck    # tsc --noEmit
make doctor       # expo-doctor
```
