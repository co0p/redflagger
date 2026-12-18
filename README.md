# Redflagger

Detect red flags in written communication (e.g. Tinder/Bumble messages): paste
text, get a risk rating, per-flag severity + confidence, and plain-language
explanations.

> Detailed implementation plan: [`PLAN.md`](PLAN.md). Development conventions
> and Makefile usage: [`AGENTS.md`](AGENTS.md).

## Requirements

- Node.js 22+ (22.13+ recommended)
- [Expo Go](https://expo.dev/go) on a device, or an iOS/Android simulator
- A **development build** (not Expo Go) to use the on-device LLM tier

## Run

```bash
make install      # npm ci
make start        # Expo dev server on :8082; scan the QR in Expo Go, or press i/a for a simulator
make start-web    # web preview at http://localhost:8082
```

The dev server uses port **8082** (`EXPO_PORT=8082`, override with
`make start-web EXPO_PORT=9000`) because port 8081 is taken by another local
project on this machine.

### How analysis works (three tiers)

**Analyze** always runs local rules, then automatically runs every *available*
tier: on-device (when a dev build is present) and remote (when the configured
server is reachable). Flags are merged by category (highest confidence wins the
explanation), scores are recomputed, and the results footer shows each tier's
status — `Ran · N flags`, `Skipped`, or `Failed` with the error. If a tier
fails, the other results are kept. The engine-connectivity status stays in the
app footer.

- **On-device LLM (Tier 2)** — Qwen2.5 1.5B via `react-native-executorch`
  (1.0.0). Requires a **development build** (not Expo Go) on iOS 17+ / Android
  8+; run `npx expo run:ios` or `npx expo run:android`. The model (~1.1 GB)
  downloads and caches on first use. On web/Expo Go it is skipped
  automatically.
- **Remote LLM (Tier 3)** — set the **Remote API URL** in Settings (default
  `http://localhost:8088`; the Docker web build uses `/api`). When the server is
  reachable, remote runs automatically; turn the toggle off to opt out of
  sending text to your server.
  - **Remote API token** — if your server sets `REDFLAGGER_TOKEN`, enter the
    same token in Settings; the app sends it as `Authorization: Bearer …` on
    `/health` and `/analyze`.
  - **Check connection** — Settings has a button that verifies the URL + token
    and reports the connected model, an HTTP 401 (token rejected), or an
    unreachable server.

### Learning

Home → **Learn about red flags** opens a guide listing all 21 categories with
examples and "protect yourself" advice. Each detected flag card expands with
the same guidance. This is educational guidance, not professional safety
advice.

## Deploying the backend (Railway)

Push a change under `server/**` to `main` → `.github/workflows/deploy.yml`
runs `make deploy` (Railway CLI pinned `5.4.2` in the Makefile; ADR-0020,
ADR-0022). One-time setup:

1. Create a Railway project + service, set **Root Directory = `server`**.
2. Env: `MODEL=none` (mock) or `MODEL=/models/<model>.gguf` + volume,
   `MODEL_NAME`, optional `REDFLAGGER_TOKEN`.
3. Repo **secret** `RAILWAY_TOKEN` = Railway project token; repo **variable**
   `RAILWAY_SERVICE_ID` = the service id.

Local/interactive equivalent: `RAILWAY_TOKEN=… RAILWAY_SERVICE=… make deploy`
(or sign in with `railway login` first).

## Building & releasing

No Expo account is required. Build the internal (unsigned) Android APK with
Gradle:

```bash
# locally (needs Android SDK + JDK 17):
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease   # -> android/app/build/outputs/apk/release/*.apk
```

`make prebuild-android`, `make apk` and `make android-clean` wrap the same
steps locally. A GitHub Actions workflow (`.github/workflows/release.yml`) runs
on `workflow_dispatch` or `v*` tags and uploads the APK as a **workflow
artifact** (`redflagger-apk`) — no Expo account, no Play Store, no store
signing (see ADR-0019, ADR-0021). Download it from the workflow run's
Artifacts section.

App identifiers are `com.redflagger.app` (iOS + Android). Backend deployment to
Railway is documented in [`server/README.md`](server/README.md).

## Privacy & disclaimer

- **Local rules (Tier 1) and on-device LLM (Tier 2) run entirely on your
  device** — text never leaves it.
- **Remote LLM (Tier 3)** sends the pasted text to the server you configure;
  it runs automatically when the server is reachable. Turn it off in Settings
  to keep all analysis on-device.
- Redflagger provides automated, educational guidance only — it is **not**
  professional safety, psychological, or legal advice.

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

## End-to-end tests (Playwright)

Drives the Expo **web** build in Chromium (`testID` → `data-testid`) using
frontend interactions only — no backend, no mocking, no network assertions:

```bash
make e2e          # exports the web build, serves dist/, runs Playwright
```

`e2e/usecases.spec.ts` covers the happy-path use cases: entering text and
getting a result (plus expandable protection advice), neutral text, corpus
samples, clipboard paste, adjusting settings (saved and persisted across
navigation), and visiting the main pages (Home, Settings, Guide). Tests that
analyze disable the optional tiers through the Settings UI so results are
deterministic local rules. Error paths live in unit/integration tests instead
(ADR-0023).
