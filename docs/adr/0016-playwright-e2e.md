# ADR-0016: Playwright e2e suite against the Expo web build

- Status: accepted
- Date: 2026-12-17

## Context

Phase 10 adds automated end-to-end coverage of the core journey. Playwright
drives the Expo **web** build (react-native-web), so it exercises the real UI,
state, and Tier-1 engine but not native modules/`Platform.OS` branches. It also
gives a way to assert the live remote LLM (Tier 3) flags a given message as
love-bombing.

## Decision

- **Runner**: `@playwright/test` + Chromium. `playwright.config.ts`:
  - `testDir: e2e`, `testIdAttribute: 'data-testid'` (react-native-web maps
    `testID` → `data-testid`, verified).
  - `webServer` serves the static `dist/` export with
    `python3 -m http.server 8099 --directory dist` (zero extra deps; only the
    root route is exercised, so no SPA fallback is needed).
  - `baseURL: http://127.0.0.1:8099`; retries only in CI.
- **Tier control per spec**: the app persists settings in AsyncStorage, which on
  web is `window.localStorage['redflagger.settings.v1']`. `e2e/helpers.ts`
  seeds it with `page.addInitScript` before `goto`:
  - Tier-1 specs point `remoteApiUrl` at an unreachable `http://127.0.0.1:9`,
    so the remote tier is `Skipped` and the tests stay fast + deterministic.
  - The remote spec points it at the real server (`http://localhost:8088`).
- **Specs**
  - `e2e/tier1.spec.ts`: love-bombing sample → High risk + flag + severity +
    explanation + `Ran · 1 flag`; neutral → Low risk / no flags; four corpus
    samples → expected flag card; clipboard paste into the input.
  - `e2e/remote.spec.ts`: skips unless `GET /health` on `:8088` reports
    `mode: "llm"`; then pastes
    `"You look so pretty. You are my dream. I love your eyes. You make me complete."`,
    presses Analyze, and asserts the live LLM produces a `love-bombing` flag
    (`flag-card-love-bombing`), source `Remote LLM`, the returned model, and
    `Remote LLM · Ran · …`. Timeout raised to 180 s for the slow CPU inference.
- **Tooling**: Makefile `build-web` (`npx expo export --platform web`) and
  `e2e` (`build-web` then `npx playwright test`); `package.json` script
  `test:e2e`; `.gitignore` adds `playwright-report/` and `test-results/`.
- **Verification**: `make build-web` succeeds; `make e2e` green (run repeatedly
  to confirm stability). The live-remote spec is marked `slow` and requires the
  3B container.

## Consequences

- Tier-1 journeys are covered headlessly on every run; native-only behavior
  (clipboard permission dialog, ExecuTorch, `Platform.OS` branches) remains for
  manual device checks (or Maestro later).
- The live-remote assertion is inherently non-deterministic (LLM sampling) and
  depends on an external service; it skips cleanly when the server is absent.
  It is a smoke check, not a strict regression gate.
- Rejected: testing against the Expo dev server (`expo start --web`) for all
  specs (slower, bundles on demand); baking the remote URL at export time
  (needs multiple exports) — localStorage seeding is simpler.
