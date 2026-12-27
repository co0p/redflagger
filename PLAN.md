# Redflagger — Implementation Plan

> **Workflow rule (the whole point of this doc):** each phase below ends with
> one or more **verification steps**. Only when every verification step in a
> phase passes do we **commit**. Never commit on red. Each phase lists the exact
> commit message and what goes in it.

---

## 0. Scope & architecture recap

**What we're building:** a cross-platform (iOS/Android) mobile app that reads
written communication pasted from apps like Tinder or Bumble and returns a
**risk rating**, a list of **red flags** with **severity + confidence**, and a
**plain-language explanation** for each.

**Stack (decided):** Expo SDK 58 + React Native 0.88 + TypeScript, Expo Router,
expo-clipboard, Docker for local runs, Playwright for e2e, Railway for hosting
the model backend (deployed via GitHub Actions).

**Detection = 3 tiers:**

| Tier | Engine | Speed | Privacy | Needs |
|---|---|---|---|---|
| 1 | Local rule engine (TS, offline) | instant | on-device | nothing |
| 2 | On-device LLM (`react-native-executorch`, small model ≤ ~2GB RAM) | seconds | on-device | dev build |
| 3 | Railway-hosted LLM (Qwen2.5 7B / Llama 3.1 8B) via REST API | slowest | server | network + RAM |

Tiers degrade gracefully: Tier 1 always runs; Tier 2 and Tier 3 are optional
escalations (user-toggleable). Output shape is identical across all tiers.

### Output contract (single source of truth)

```ts
type Severity = 'low' | 'medium' | 'high';
type Category =
  | 'love-bombing' | 'negging' | 'gaslighting' | 'pushiness'
  | 'boundary-violation' | 'isolation' | 'jealousy-control'
  | 'financial-request' | 'early-intimacy-pressure'
  | 'vague-identity' | 'guilt-trip' | 'aggression';

interface RedFlag {
  category: Category;
  severity: Severity;
  confidence: number;        // 0..1
  snippet: string;           // matched text fragment
  explanation: string;       // human-readable why
}

interface AnalysisResult {
  riskScore: number;         // 0..100, higher = more red flags
  rating: 'low' | 'moderate' | 'high' | 'severe';
  overallConfidence: number; // 0..1
  flags: RedFlag[];
  source: 'rules' | 'on-device' | 'remote';
  model?: string;
}
```

### Target repo layout

```
redflagger/
├── app.json                  # scheme, plugins: ["expo-router"], typedRoutes
├── babel.config.js           # babel-preset-expo
├── package.json              # main: "expo-router/entry"
├── tsconfig.json             # @/* -> ./src/*
├── docker-compose.yml        # Go-served Expo web app + API, one service
├── .devcontainer/            # optional VS Code / Codespaces dev env
├── playwright.config.ts
├── e2e/                      # Playwright specs against the web build
├── .github/workflows/
│   ├── ci.yml                # lint + typecheck + unit tests (optional)
│   └── ci.yml                # checks, GHCR publish; optional Railway deploy
├── src/
│   ├── app/                  # Expo Router routes (screens)
│   │   ├── _layout.tsx
│   │   ├── index.tsx         # paste + analyze
│   │   └── settings.tsx      # tier toggles + API URL
│   ├── domain/               # pure TS, zero Expo/RN/network imports
│   │   ├── types.ts          # shared AnalysisResult contract
│   │   ├── scoring.ts        # risk score, rating bands, confidence
│   │   ├── detect.ts         # Tier 1 detector
│   │   ├── rules/            # one file per category (12)
│   │   └── __tests__/
│   ├── usecases/
│   │   ├── ports.ts          # AnalysisPort, ClipboardPort, ...
│   │   └── analyzeText.ts    # validate + delegate to the injected port
│   ├── adapters/
│   │   ├── ruleAnalysis.ts   # Tier 1 (source: 'rules')
│   │   ├── remoteAnalysis.ts # Tier 3 (fetch -> Railway)
│   │   ├── onDeviceAnalysis.ts # Tier 2 (react-native-executorch)
│   │   └── orchestrator.ts   # merge tiers per user prefs
│   ├── components/           # UI components
│   ├── testIDs.ts            # shared testID contract (Playwright + native)
│   └── theme.ts
├── server/                   # Tier 3 backend (deploys to Railway)
│   ├── main.go               # Go HTTP API and composition root
│   ├── prompt.go             # structured-output prompt
│   ├── go.mod
│   ├── Dockerfile
│   └── railway.json
```

---

## Phase 0 — Baseline & first commit

**Objective:** a clean, verified scaffold is committed before any feature work.

- [ ] Confirm `git` is initialized (the Expo template usually does this).
- [ ] Rewrite `README.md` with a one-line project description + run commands
  (leave `PLAN.md` as the detailed doc).
- [ ] Confirm `.gitignore` covers `node_modules/`, `.expo/`, `dist/`, `ios/`,
  `android/` (CNG — never commit generated native dirs).

**Verification:**
1. `npx tsc --noEmit` → passes.
2. `npx expo-doctor` → no errors.
3. `npx expo start` → template screen renders (web or Expo Go).
4. `git status` → clean after commit.

**Commit:** `chore: scaffold expo sdk 58 typescript template`

---

## Phase 1 — Expo Router app shell (with web target)

**Objective:** switch from the blank `App.tsx` entry to Expo Router with a
`src/app/` structure and two stub screens. Enable the **web target** now — it
powers both the Docker preview and the Playwright suite later.

- [ ] `npx expo install expo-router react-native-safe-area-context react-native-screens expo-linking expo-constants expo-status-bar`
- [ ] `npx expo install react-native-web react-dom` (web target).
- [ ] Set `"main": "expo-router/entry"` in `package.json`; delete `App.tsx`
      and `index.ts` (or repoint entry per router docs).
- [ ] `app.json`: add `scheme: "redflagger"`, `plugins: ["expo-router"]`,
      `experiments.typedRoutes: true`.
- [ ] Add `babel.config.js` with `babel-preset-expo`.
- [ ] Add `@/* -> ./src/*` path alias in `tsconfig.json`.
- [ ] Create `src/app/_layout.tsx` (root Stack), `src/app/index.tsx` (home),
      `src/app/settings.tsx` (settings).
- [ ] Create `src/theme.ts` (colors, spacing, dark/light tokens).

**Verification:**
1. `npx tsc --noEmit` → passes (confirms router types + aliases resolve).
2. `npx expo start --clear` → home screen renders, navigating to settings works.
3. `npx expo start --web` → renders in a browser (proves web target works).
4. `npx expo lint` → no errors (add ESLint config if the template lacks one).

**Commit:** `feat(router): add expo-router shell with home and settings screens`

---

## Phase 2 — Core types + Tier 1 rule engine

**Objective:** the heart of the app — a pure, testable rule engine that turns
text into an `AnalysisResult`. No UI, no native deps.

- [x] `src/domain/types.ts` — the shared types above (kept framework-free).
- [x] One rule file per category (12 categories) in `src/domain/rules/`, each
      exposing `{ category, severity, patterns, explanation }`.
- [x] `src/domain/detect.ts` — normalizes text (curly apostrophes, whitespace),
      runs every rule, dedupes overlapping spans, computes severity/confidence.
- [x] `src/domain/scoring.ts` — score → rating bands (0–19 low, 20–39 moderate,
      40–69 high, 70+ severe); confidence from distinct match count.
- [x] Use case + port: `src/usecases/ports.ts` (`AnalysisPort`),
      `src/usecases/analyzeText.ts` (trim/validate/delegate), adapter
      `src/adapters/ruleAnalysis.ts` (`createRuleAnalysisAdapter`).
- [x] Set up Jest: `npx expo install jest-expo jest @types/jest --dev`,
      `"jest": { "preset": "jest-expo" }`; `make test` / `make test-watch`.
- [x] Write a test corpus in `src/domain/__tests__/` + `src/usecases/__tests__/`
      + `src/adapters/__tests__/`.

**Sample test corpus (must pass):**

| Input | Expected ≥ |
|---|---|
| "You're my soulmate, I've never felt this way after one day" | love-bombing, high |
| "You're cute for someone who doesn't try" | negging |
| "You're crazy, that never happened" | gaslighting |
| "Why didn't you reply? Are you with someone else right now?" | jealousy-control + pushiness |
| "I need $500 urgently, can you help?" | financial-request |
| "You should stop talking to your friends, they don't care about you" | isolation |
| "Hey, how was your weekend?" | no flags (low risk) |

**Verification:**
1. `npm test` → all green.
2. `npx tsc --noEmit` → passes (engine is typed).

**Commit:** `feat(engine): add rule-based red flag detector with unit tests`

---

## Phase 3 — Clipboard + input screen

**Objective:** paste text from Tinder/Bumble and edit it.

- [ ] `npx expo install expo-clipboard`
- [ ] `src/app/index.tsx`: `TextInput` (multiline) + a "Paste" button using
      `Clipboard.getStringAsync()`; also render `ClipboardPasteButton` when
      `Clipboard.isPasteButtonAvailable` (avoids the iOS 16 paste-permission
      prompt).
- [ ] Prefill/append pasted text into the input; keep a character count.
- [ ] Add `testID`s to the input + paste button (start `src/testIDs.ts`).

**Verification (manual, on device/simulator):**
1. Copy text in another app, return, tap Paste → text appears in the input.
2. On iOS 16+, `ClipboardPasteButton` path works without a permission dialog.
3. Editing pasted text works.

**Commit:** `feat(input): paste from clipboard into analysis input`

---

## Phase 4 — Results UI (rating + flags)

**Objective:** render the `AnalysisResult` from Tier 1 end-to-end.

- [x] `src/components/` — `RiskGauge` (score + rating + confidence),
      `FlagCard` (category label, severity chip, confidence %, snippet,
      explanation), `FlagList`, plus `resultFormat.ts` label/color helpers.
- [x] Wire "Analyze" button → `analyzeText(text, { analysis:
      createRuleAnalysisAdapter() })` → show results below the input; editing
      text clears stale results.
- [x] Empty/too-short-input handling (use case rejects < 3 chars, inline error).
- [x] Add `testID`s to the gauge, flag cards, flag list, analyze button/error.
- [x] RNTL component + HomeScreen integration tests (see ADR-0004).

**Verification (manual):**
1. Paste the "love-bombing" sample → correct rating + flag + explanation.
2. Paste the neutral sample → "low" rating, no flags.
3. `npx tsc --noEmit` and `npx expo lint` pass.

**Commit:** `feat(ui): show risk rating, flags, confidence, explanations`

---

## Phase 5 — Tier 3: Railway backend (LLM API)

**Objective:** a deployable Go service that runs a small open LLM and
returns the same `AnalysisResult` shape. Built *independently* of the app.

- [x] `server/` with a standard-library Go HTTP API and injectable analysis
      engine; deterministic mock mode or local GGUF inference through a managed
      llama.cpp `llama-server` child process.
- [x] `POST /analyze` `{ text }` → compatible `AnalysisResult` JSON (422 for
      < 3 characters), `GET /health`; optional bearer auth and permissive CORS.
- [x] `prompt.go` — strict structured-output prompt and tolerant JSON extraction,
      contract validation, score normalization, and one corrective retry.
- [x] **Mock mode** (`MODEL=none`) returning deterministic canned results, so
      the app and tests can run without RAM/GPU.
- [x] Multi-stage Go Docker build layered over a pinned official llama.cpp CPU
      server image, plus `railway.json`; model weights remain on the `/models`
      volume. RAM guidance is in `server/README.md`.
- [x] Go API/engine/prompt/scoring tests and Makefile targets `server-install`,
      `server-format`, `server-build`, `server-test`, `server-check`, `server-dev`;
      Go migration documented by ADR-0029.

**Verification (local, no deployment yet):**
1. `MODEL=none make server-dev` starts; `curl /health` → 200.
2. `curl -X POST /analyze -d '{"text":"you are my soulmate"}'` → valid JSON
    matching the TypeScript contract.
3. Run the same 7 sample inputs; output parses cleanly every time.

**Commit:** `feat(server): Go LLM analyzer with mock mode and Dockerfile`

---

## Phase 6 — One Go-served web app + backend container

**Objective:** run the whole local stack with one command. **Caveat up front:**
the *native mobile app* runs on a device/emulator via Expo Go or a dev build —
Docker does not host that. Docker here runs (a) the **web preview** of the app
and (b) the **backend**, plus an optional devcontainer for a consistent dev env.

- [x] `server/Dockerfile` — build Expo static files with Node, then copy them
      into the Go/llama.cpp runtime image. Go serves the SPA and same-origin API;
      nginx is not part of the runtime.
- [x] `docker-compose.yml` — one Go web/API service (`MODEL=none` default,
      volume `./server/models:/models:ro`, healthcheck) publishes browser and
      API host ports to the same container port. `.dockerignore` keeps generated
      dependencies and GGUF model weights out of the root build context.
- [ ] `.devcontainer/devcontainer.json` (optional) — skipped for now.

**Verification:**
1. `docker compose build` → combined image builds cleanly.
2. `docker compose up` → `curl localhost:<web-port>` → 200 and renders;
      `curl localhost:<server-port>/health` → 200.
3. Open the app in a browser → paste + analyze works (mock mode).

**Commit:** `chore(docker): local compose for web preview and backend`

---

## Phase 7 — Wire remote fallback into the app

**Objective:** the app can call Tier 3 when the user opts in.

- [x] `src/adapters/remoteAnalysis.ts` — `POST {baseUrl}/analyze` with a 120 s
      timeout, friendly HTTP/network/timeout errors, `parseAnalysis` guard in
      `src/domain/parseAnalysis.ts` shared for contract validation, forces
      `source: 'remote'`.
- [x] Settings screen (`src/app/settings.tsx`): API URL input + "Enable remote
      deep scan" Switch, Save with validation; persisted via
      `@react-native-async-storage/async-storage` (`createSettingsStorageAdapter`,
      non-sensitive URL/toggle; see ADR-0012) with `getSettings`/`saveSettings`.
- [x] Home: ticker loads settings (configured URL used for health check); after
      a local result, if remote enabled, show "Deep scan (server)" that runs
      Tier 3 and replaces the result, tagged `source: 'remote'`; failure keeps
      the local result and shows an inline error; spinner while scanning.

**Verification (manual):**
1. Run mock server locally; set URL in settings; deep scan returns the mock
   result correctly rendered with `source: 'remote'`.
2. Stop the server → app shows a graceful "remote unavailable" error, keeps
   Tier 1 result.

**Commit:** `feat(ai): remote analysis via railway api with graceful fallback`

---

## Phase 8 — Tier 2: on-device LLM

**Objective:** offline LLM analysis. **Note:** this requires a **development
build** (native module — not available in Expo Go).

- [x] Installed `react-native-executorch@1.0.0` with compatible peers
      (`react-native-reanimated@4.7.1`, `react-native-worklets@0.13.0`,
      `react-native-blob-util`) + `expo-build-properties` (Android minSdk 26)
      and `app.json` `ios.deploymentTarget: "17.0"`; `features: ["llm"]` in
      package.json (ADR-0013).
- [x] Model: **Qwen2.5 1.5B Instruct** via
      `models.llm.QWEN2_5_1_5B.DEFAULT` (`download()` + `createLLMChatSession`,
      imperative API verified against 1.0.x docs). Platform runtime split:
      `onDeviceRuntime.native.ts` (lazy require, dev-build only) +
      `onDeviceRuntime.ts` fallback (web/Expo Go/Jest, "Dev build only").
- [x] `src/adapters/onDeviceAnalysis.ts` — session cache/reset, strict JSON
      prompt (`onDeviceConfig.ts`, all 21 categories), `extractJsonObject` +
      `parseAnalysis` validation, one corrective retry, request queue, forces
      `source: 'on-device'` + model name; friendly errors.
- [x] Settings toggle "Enable on-device LLM" (persisted; legacy payloads default
      false) + Home "On-device scan (Qwen2.5 1.5B)" action with spinner/error;
      footer status shows available model or "Dev build only".

**Verification (manual, on device or simulator):**
1. `npx expo run:ios` / `npx expo run:android` installs the dev build; app
   launches.
2. Analyze a sample with on-device enabled → returns flags within a few seconds.
3. Compare output vs Tier 1 on the corpus; confirm JSON parsing never crashes
   (wrap in the same `parseAnalysis` guard with a retry).

**Commit:** `feat(ai): on-device llm analysis via react-native-executorch`

---

## Phase 9 — Tier orchestration + settings polish

**Objective:** coherent behavior across the three tiers.

- [x] `src/usecases/analyzeWithTiers.ts` — single `analyzeWithTiers(text, prefs,
      adapters)` entry point: always Tier 1; runs Tier 2 then Tier 3 per prefs;
      dedupes flags by category with highest-confidence flag winning (its
      explanation); recomputes aggregates; primary source/model from highest
      tier that ran; records `TierOutcome[]` (`ran`/`failed`/`skipped`); optional
      tier failures don't throw or discard other results (ADR-0014).
- [x] Settings screen wired: remote URL + both tier toggles persisted; copy
      reflects automatic escalation on Analyze. Model choice: remote model is
      server-side (`MODEL` env) and returned in results; on-device fixed to
      Qwen2.5 1.5B; client-side picker deferred per ADR-0014.
- [x] `TierStatusList` in the results footer: per-tier `Ran · N flag(s)` /
      `Failed` / `Skipped` pills + error line for failed tiers; Home Analyze
      now uses the orchestrator and the old per-tier buttons are removed.

**Verification:**
1. Unit test the orchestrator with mocked Tier 2/3 (jest mocks) covering:
   rules-only, remote-only, on-device-only, both, and failure paths.
2. Manual: toggle each combination on device; results render and footer is
   accurate.

**Commit:** `feat(ai): three-tier orchestration and settings`

---

## Phase 10 — Playwright e2e suite (Expo web build)

**Objective:** automated end-to-end coverage of the core journey. **Caveat:**
Playwright drives the **web** build via `react-native-web` — it exercises the
real UI, state, and Tier-1 engine, but **not** native modules, the native HTTP
stack, or `Platform.OS` branches. Native-specific behavior stays covered by the
manual device checks above (and optionally Maestro later).

- [x] `npm i -D @playwright/test`; `npx playwright install chromium`.
- [x] `playwright.config.ts` — `baseURL` targets the already-running SUT
      (`PLAYWRIGHT_BASE_URL`, default localhost:8088); `testIdAttribute:
      'data-testid'` (RNW maps `testID` → `data-testid`). Playwright does not
      launch a web server or build the app.
- [x] `src/testIDs.ts` already covers every element the specs touch.
- [x] `e2e/` specs (ADR-0016):
      - `tier1.spec.ts` — love-bombing sample (rating/flag/severity/explanation
        + tier status), neutral → low/no flags, four corpus samples → expected
        flag card, clipboard paste (granted permission).
      - `remote.spec.ts` — live 3B server flags idealized praise as
        love-bombing (`You look so pretty. You are my dream. I love your eyes.
        You make me complete.`), skips unless `/health` is `mode: "llm"`.
      - `e2e/helpers.ts` configures settings through the UI to skip optional
        tiers for fast deterministic Tier-1 specs.

**Verification:**
1. `make build-web` exports the app. ✅
2. With a Go SUT already running in mock mode, `PLAYWRIGHT_BASE_URL=... make e2e`
   passes the deterministic frontend specs. Live deployed checks use
   `make e2e-live`.
3. Add `npm run test:e2e` / `make e2e`; Jest excludes `e2e/`. ✅
   (`ci.yml` PR job still optional / not yet added.)

**Commit:** `test(e2e): playwright suite against expo web build`

---

## Phase 11 — Release config & hardening

**Objective:** ready to build and ship the app itself.

- [x] Release path: no EAS / no Play Store (ADR-0021). `eas.json` removed;
      Gradle targets `prebuild-android` / `apk` / `android-clean`; GitHub
      Actions workflow uploads the unsigned APK as a workflow artifact
      (`redflagger-apk`).
- [x] App icon + splash: template assets reused for now (regenerate later);
      display name "Redflagger"; iOS `bundleIdentifier` / Android `package` =
      `com.redflagger.app`.
- [x] Finalize `README.md` — run/build instructions (app, backend, Docker,
      Playwright, Gradle APK, Railway) + Railway pointer to `server/README.md`.
- [x] Privacy note + disclaimer (ADR-0017): local rules + on-device stay
      on-device; remote tier sends text to the configured server (opt-out);
      automated educational guidance, not professional advice — in README and
      the Settings screen.

**Verification:**
1. `npx expo-doctor` → clean.
2. `npx tsc --noEmit` and `npx expo lint` → clean.
3. `npx expo start --clear` → full app runs end-to-end on the dev build.
4. `make apk` (locally with Android SDK) or the GitHub workflow artifact builds.

**Commit:** `chore(release): eas profiles, icons, and documentation` (superseded
by ADR-0021 for the release path)

---

## Phase 12 — Railway deployment via GitHub pipeline (final step)

**Objective:** every push to `main` validates and publishes the backend image.
Once Railway is configured and `RAILWAY_DEPLOY_ENABLED=true`, CI also redeploys
the ClickOps-configured service and verifies the live LLM through the API and
web app.

### 12.1 One-time Railway setup (manual — owner's Railway account)

- [ ] Create a Railway **project** (`redflagger`) and a **service** (`server`).
- [ ] Configure the Railway service image as
      `ghcr.io/co0p/redflagger-server:latest`; set `/health` as health check.
- [ ] Attach a persistent volume at `/models`; upload the GGUF using
      `railway volume files upload` and set
      `MODEL=/models/qwen2.5-3b-instruct-q4_k_m.gguf` + enough RAM
      (3B ≈ 3 GB; 7B ≈ 6–8 GB); `MODEL_NAME`; `REDFLAGGER_ADMIN_TOKEN` and
      token store on a persistent volume (Phase 13).
- [ ] Add repo secrets `RAILWAY_TOKEN`, `RAILWAY_SERVICE_ID`, and
      `REMOTE_API_TOKEN` (issued allowlist token); add repository variable
      `REMOTE_API_URL`.
- [ ] Set `REDFLAGGER_ADMIN_TOKEN` on the service and confirm the Railway
      health check can authenticate to `/health`.

### 12.2 GitHub Actions workflow (`ci(deploy)`)

- [x] `.github/workflows/ci.yml` — push to `main` + `workflow_dispatch`; run
      frontend/backend tests; publish SHA + `latest` GHCR tags; explicitly
      redeploy Railway from its configured image source; API smoke test and
      Playwright remote-analysis verification follow deployment.
- [x] Make targets for GHCR publish, Railway redeploy, API smoke, and deployed
      Playwright E2E. Railway CLI pin lives in the Makefile.
- [x] ADR-0027/0028 + README/server README ClickOps, image, and model-volume
      deployment instructions.

### 12.3 Verify

- [x] `make check`, `make server-test`, and local frontend `make e2e` are green.
- [ ] (Owner, needs Railway account and `RAILWAY_DEPLOY_ENABLED=true`) push to
      `main` → deployment workflow green; `/health`
      reports the configured model; deployed Playwright verifies Settings
      connection and remote analysis.

### 12.4 Risks

- **CLI auth regression** — keep a known-working Railway CLI pin and verify
  project-token redeploy behavior before upgrading it.
- **RAM/cost** — default to `MODEL=none`; a 3B model needs ~3 GB plan.
- **Model volume** — verify volume upload, model path, memory sizing, and
  authenticated `/health` behavior in the owner's Railway project.

**Commit:** `ci(deploy): railway deployment via github actions`

---

## Phase 13 — API token allowlist + admin API (no DB)

**Objective:** let the owner hand out per-client API tokens that grant access to
the remote LLM, and manage them over admin-protected HTTP endpoints. Tokens are
opaque, not tied to user accounts, and carry free-text metadata chosen by the
admin. Persistence is a flat JSON file on a volume — no database.

**Approach (ADR-0031, write before implementing):**

- **Storage:** JSON allowlist at `TOKEN_STORE_PATH` (default `/data/tokens.json`;
  local default `./data/tokens.json`). Loaded at startup (a missing file is
  created empty to verify writability), written atomically (temp file + rename)
  behind a mutex. Invalid/corrupt/unwritable stores fail startup loudly. Entry:
  `{ id, token, meta, createdAt, revokedAt? }`. Revocations are kept for audit
  and appear in the list.
- **Token format:** server-generated opaque `rf_<random>` (32 random bytes,
  base64url). Returned on create and in the admin list.
- **Admin auth:** `REDFLAGGER_ADMIN_TOKEN` env secret is required at startup
  (fail fast when unset), compared in constant time. Admin token is accepted
  only on admin endpoints; user tokens are accepted only on user endpoints.
- **User auth:** `/analyze` and `/health` always require
  `Authorization: Bearer <token>` matching an active (non-revoked) allowlist
  entry; revoked, unknown, and missing tokens get 401. There is no open
  fallback for an empty allowlist (it denies all requests) and no legacy shared
  environment token; revoking the last token does not reopen the API.
- **Endpoints** (`/admin/...` and `/api/admin/...` aliases):
  - `POST /admin/tokens` body `{ "meta": "free text" }` → 201
    `{ id, token, meta, createdAt }`
  - `GET /admin/tokens` → 200 `{ tokens: [{ id, token, meta, createdAt,
    revokedAt }] }` (`revokedAt` null while active)
  - `DELETE /admin/tokens/{id}` → 200 `{ id, revokedAt }`; 404 for unknown id
- **Tool:** small Go CLI `server/cmd/token-admin` using `REMOTE_API_URL` +
  `REDFLAGGER_ADMIN_TOKEN` with `create --meta "..."`, `list`, and
  `revoke <id>` subcommands, wrapped by `make token-create`, `make token-list`,
  `make token-revoke`.

**Checklist:**

- [x] ADR-0031 — flat-file allowlist + admin API (rejected: stateless signed
      tokens, env-only token list, external identity provider).
- [x] Server token store adapter + auth middleware + admin handlers, constant-
      time comparison, atomic persistence.
- [x] CLI tool `server/cmd/token-admin` and Make targets.
- [x] Go tests: create/list/revoke, admin gating (missing/wrong admin token,
      user token rejected on admin), active token accepted, revoked token 401,
      persistence across restart, legacy env token ignored, empty allowlist
      denies all, startup fails on missing admin token/corrupt or invalid
      store, `go test -race` on concurrent create/revoke.
- [x] Docs: README + `server/README.md` (env vars, volume path, CLI usage,
      Railway volume note); Settings token field already exists in the app.

**Verification:**

1. `REDFLAGGER_ADMIN_TOKEN=admin make server-dev` then
   `make token-create META="alice — beta tester"` → token printed.
2. `make token-list` shows the token and its free-text meta.
3. `POST /analyze` with the issued token → 200; without → 401; after
   `make token-revoke <id>` → 401 and list still shows the revoked entry with
   timestamp.
4. Restart the server → created token still works, revoked token still rejected.
5. Admin endpoints with no token or a user token → 401; starting without
   `REDFLAGGER_ADMIN_TOKEN` or with an unreadable/corrupt token store fails
   immediately.
6. `make server-check` and `make check` green; existing mock-mode `make e2e`
   unaffected.

**Commit:** `feat(server): admin-managed api token allowlist with cli`

---

## Remaining backlog (non-blocking)

- [ ] `ci.yml` PR job: `make check` + `make server-test` + `make e2e` on PRs.
- [ ] Move `remoteToken` to SecureStore/keychain on native (web → localStorage).
- [ ] On-device model picker (Qwen2.5 1.5B vs 3B) and/or remote model selector.
- [x] Branded app icon + splash + logo (`assets/branding/logo*.svg` → PNGs) and tagline “Read between the lines.”
- [ ] Maestro native e2e for device-only paths (clipboard dialog, ExecuTorch).
- [ ] Real privacy policy before public distribution.

---

## Definition of done (whole project)

- All 12 red-flag categories detectable via Tier 1 with tests.
- Rating + per-flag severity + confidence + explanation shown in a clean UI.
- Paste-from-clipboard works on iOS and Android.
- Remote (Railway) and on-device (Executorch) tiers function and degrade
  gracefully.
- Local stack runs with `docker compose up` (Go-served web app + backend).
- Playwright E2E passes against the Go server in mock mode; live verification
  opens the deployed web app and checks real remote analysis.
- Push-to-`main` checks and publishes the image. Railway deployment is gated
  behind `RAILWAY_DEPLOY_ENABLED=true` and remains pending owner configuration.
- Remote API access is granted via a per-token allowlist managed through an
  admin-protected API (no database), with a CLI for creating/listing/revoking
  tokens and free-text metadata.
- Lint, typecheck, and tests pass; each phase is an independently-revertible
  commit made only after its verification steps pass.

## Risks / open questions (resolve at implementation time)

1. **On-device model format & API** — `react-native-executorch` exports change
   per SDK; confirm model source + load API against current docs in Phase 8.
2. **Railway RAM vs 7B model** — 7B Q4 needs ~6–8GB; Railway hobby tier is far
   smaller. Decide between a paid volume or a smaller 3B model. Mock mode keeps
   development unblocked either way.
3. **Railway CLI auth regression** — keep the known-working CLI version pinned
   in the Makefile; verify project-token behavior before upgrading.
4. **Playwright scope** — web target only. Native-only paths (clipboard
   permission, Executorch, `Platform.OS` branches) are not covered by Playwright;
   keep manual device checks (Phases 3, 7, 8) and add Maestro later if needed.
5. **Static-serve command for the web build** — resolved: Go serves static app
   files in local and Railway deployments (ADR-0030). Playwright itself never
   starts a web server; point it at an independently started SUT.
6. **AsyncStorage vs SecureStore** for settings — pick in Phase 7 based on
   whether the API URL/key is considered sensitive.
7. **Structured output reliability** on small models — may need a JSON-retry or
   regex extraction fallback in Phases 5/8.
