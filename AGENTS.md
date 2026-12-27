# AGENTS.md

Redflagger: Expo SDK 58 / React Native 0.88 / TypeScript app that rates red
flags in pasted written communication. See `PLAN.md` for phases and commits.

## 1. Workflow: think → ADR → implement

Every non-trivial task follows this order. Don't skip step 1 or 2 to "save time".

1. **Think about the approach first.** Read the relevant code, docs, and plan
   step. Restate the goal and constraints, sketch how it fits the
   use-case/port/adapter layout, weigh at least two options and their
   trade-offs, and note risks plus how you will verify the result. Settle the
   approach *before* writing tests or code. If something learned mid-way
   invalidates it, stop and re-think.
2. **Write the ADR next.** Record the chosen approach in `docs/adr/` per §4
   *before* starting the implementation cycle — while it is still cheap to
   change. Small mechanical tasks with no real trade-off (typo, copy tweak) can
   skip the ADR; state the approach briefly in the task notes/commit instead.
3. **Then run the implementation cycle** (§2): failing test → confirm it fails
   for the right reason → minimum code to green → refactor → `make check` →
   commit.

### One way: no fallbacks or legacy paths

Support exactly one way to do each thing. Do **not** add fallback modes,
deprecation shims, legacy env vars, or compatibility branches. When a decision
changes, remove the old code/config path and migrate all callers, tests, docs,
and active ADRs in the same change. Configuration is either valid or fails
loudly and immediately (e.g. startup error or explicit error response); never
silently degrade, stay open, or switch to an alternate behavior. Do **not** write 
tests that ensure the old behavior has been removed.

## 2. Fail-first, test-driven

- Write the failing test **before** production code. Run it and confirm it
  fails for the right reason.
- Write the minimum code to make it pass, then refactor with tests green.
- Never commit on red. Verification steps in `PLAN.md` gate each commit.
- Testing pyramid:
  - **Unit (Jest / `jest-expo`)** — all domain + use cases; fast, no RN imports.
  - **Playwright e2e** — web build (`react-native-web`); `testID` → `data-testid`.
  - **Manual device checks** — native-only paths (clipboard permission,
    Executorch, `Platform.OS` branches).
- After every behavior change: `make check` (unit tests + typecheck + lint).
- Never weaken or delete an assertion just to make a test pass.

## 3. Architecture: use cases, loosely Clean

Organize by **use case**, with dependencies pointing inward. Don't over-engineer
— "loosely" means clear boundaries, not a folder for everything.

```
src/
├── app/            # Expo Router screens only (routes, layouts)
├── config.ts       # build-time config (default API URL from EXPO_PUBLIC_*)
├── domain/         # Pure TS: entities, types, scoring, rules, value objects
├── usecases/       # One file per user action, e.g. analyzeText.ts,
│                   # pasteFromClipboard.ts. Orchestrate domain + ports.
├── adapters/       # Implement ports: clipboard, local rules, remote API,
│                   # on-device LLM, storage (settings)
├── components/     # Presentational UI
└── testIDs.ts      # Shared testID contract (e2e + native)
```

The backend (`server/`) mirrors the same layering, loosely:

```
server/
├── types.go        # shared API/domain contract
├── scoring.go      # pure scoring normalization + validation
├── engine.go       # analysis port, mock adapter, composition config
├── usecases.go     # analyze-text and health actions
├── prompt.go       # prompt + model output parsing
├── llama_process.go # supervised llama-server process + inference adapter
└── http.go         # HTTP routes, auth, CORS, composition root
```

- **Domain** has zero Expo/React Native/network imports (backend scoring/types
  are pure Go).
- **Use cases** depend on domain types and **ports** (interfaces), not concrete
  adapters. Inject adapters at the edge (screen or a small composition module).
- **Adapters** implement ports (`ClipboardPort`, `AnalysisPort`, `AnalysisEngine`,
  etc.). Swapping Tier 1/2/3 engines must not touch domain or UI code.
- **Screens** (`src/app/`) wire use cases to UI; keep logic out of components.
- A single shared `AnalysisResult` contract lives in `src/domain/` and is the
  only shape crossing tier boundaries.
- Add a new capability by adding a use case + port + adapter, not by adding
  branches to an existing engine.

## 4. Record tech decisions in ADRs

- Every consequential decision gets an ADR in `docs/adr/`, written **before the
  implementation cycle starts** (see §1): `NNNN-kebab-title.md`
  (e.g. `0002-rule-engine-tier-1.md`).
- Use the short template: **Context** (problem), **Decision** (what & why),
  **Consequences** (trade-offs, risks, follow-ups). Keep it to one page.
- Include rejected alternatives briefly and why they lost.
- Every ADR has `- Status: active` or `- Status: inactive`. An active ADR must
  match the current codebase.
- When a decision is replaced, mark the old ADR `inactive` (keep it as a
  historical record) and write a **standalone** active ADR for the new decision.
  Do not add `Supersedes` / `Superseded by` links or track dependencies
  between ADRs.
- Integrity check: compare active ADRs with the code. If one no longer matches,
  either fix the code or mark the ADR inactive.
- Decisions that need an ADR include: framework/library choices, model/tier
  strategy, data contracts, storage, deployment (Railway, Docker, CI), and any
  deviation from `PLAN.md`.

## 5. Use the Makefile for all activities

Development, testing, and releasing are driven through the `Makefile`. Do not
run raw tool commands ad hoc — add or update a **narrow, single-purpose
target** in the `Makefile` first, then invoke it with `make <target>`. If a
task has no target yet, create one as part of the change (and document it in
the README if it's user-facing).

Keep targets small and composable; aggregate targets compose narrow ones.

```makefile
# Development
make install          # install JS deps
make start            # expo dev server (native)
make start-web        # expo web dev server
make server-install   # download Go backend dependencies
make server-test      # Go backend test suite
make server-format   # gofmt the backend sources
make server-build    # compile backend binaries
make server-check    # backend build + tests
make server-dev       # run Go web/API locally (MODEL=none, WEB_DIR=../dist) on :8088
make docker-build     # build the combined Expo web + Go backend image
make docker-up        # docker compose up (web app + backend, one service)
make docker-down      # stop + remove compose containers
make docker-build-backend # build combined web/API/llama.cpp image
make docker-run-mock  # run combined image in mock mode on :8088

# Testing / verification
make test             # unit tests (jest) — fail-first loop
make test-watch       # jest watch mode
make typecheck        # tsc --noEmit
make lint             # expo lint
make check            # typecheck + lint + unit tests (pre-commit gate)
make e2e              # Playwright against an already-running SUT (default :8088; PLAYWRIGHT_BASE_URL)
make e2e-install     # install Playwright Chromium and system dependencies
make e2e-live         # Playwright against the deployed Railway web app + LLM
make build-web        # expo export --platform web; required before local server-dev/E2E

# Releasing (GitHub Release APK; no Expo account / no Play Store)
make prebuild-android # generate the native Android project (CNG)
make apk              # unsigned (debug-signed) APK for sideloading
make android-clean    # remove the generated Android project
make ghcr-push        # publish backend image (after GHCR login)
make railway-redeploy # redeploy ClickOps-configured Railway image source
make railway-smoke    # health + real LLM API smoke check
make workflow-check  # parse GitHub Actions workflow YAML
make deploy           # alias for railway-redeploy
```

- `make check` must be green before any commit (see §2).
- `make e2e` is required before committing changes that touch UI or use cases.
  Build the web app and start the SUT separately first; Playwright must not
  launch a server.
- All of the above targets are expected to exist by the time their phase in
  `PLAN.md` lands; add each target in the phase that first needs it.

## 6. This document evolves

These rules are a starting point, not a cage. When a new task, tool, or coding
pattern emerges that this file doesn't cover — or that makes an existing rule
awkward — **don't hesitate to add to or modify `AGENTS.md`** (and the `Makefile`
targets / folder layout) as part of the change. Keep the doc concise and
concrete. For any decision with real trade-offs (new dependency, architecture
shift, workflow change), record the reasoning in an ADR under `docs/adr/` per
§4, then update this file to reflect the new convention.

## Environment notes

- This is Expo SDK 58 — APIs change per release; verify against
  `https://docs.expo.dev/versions/v58.0.0/` before writing Expo/EAS code.
- Use `npx expo install <pkg>` (never `npm install`) for Expo packages.
- Never hand-edit generated `ios/` / `android/`; configure via `app.json` /
  config plugins. Native modules require a development build, not Expo Go.
