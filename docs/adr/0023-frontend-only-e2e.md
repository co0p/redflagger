# ADR-0023: Frontend-only happy-path e2e use cases

- Status: active
- Date: 2026-12-18

## Context

The browser E2E suite covers frontend happy paths and a separate live remote
analysis flow. The goal is to drive app behavior **solely through the frontend
UI** without test-time storage seeding or route mocking. Playwright is a client
of a separately started system under test (SUT), so local, staging, or deployed
web apps can be targeted explicitly.

## Decision

- Rewrite `e2e/` around the main use cases using only UI interactions
  (click/type/check/uncheck); no `addInitScript`/localStorage seeding, no
  route mocking, no `request` fixture or network assertions:
  - entering text → getting a result (love-bombing rating, flag card,
    confidence, explanation, expandable protection/examples, tier statuses);
  - neutral text → low risk, no flags;
  - corpus samples (negging, gaslighting, financial request, isolation) →
    expected flag cards;
  - pasting via the clipboard → input filled;
  - adjusting settings (URL, token, tier toggles → save → navigate back →
    values persisted);
  - visiting the main pages (Home → Settings → Home → Guide → Home).
- Determinism without touching the network: `useLocalRulesOnly(page)` opens
  **Settings through the UI**, unchecks the remote and on-device toggles, saves,
  navigates back, and waits for the footer ticker to apply the saved settings
  (`engine-status-rules` visible). Analysis then runs only Tier-1 rules even if
  a backend happens to be running.
- Keep `e2e/remote.spec.ts` as an opt-in deployed smoke check: it configures the
  deployed app through the UI, then verifies real remote analysis. Error paths
  (short input, unreachable server, 401 token, failed tiers) are covered by
  Jest unit/integration tests and Go server tests.
- Playwright is a client of an already-running system under test; it does not
  build or launch the app/server. The caller builds the web export and starts Go
  separately. Local deterministic runs use mock mode and disable optional tiers
  through the Settings UI. The live spec targets the deployed web origin and
  checks same-origin `/api` calls (ADR-0030).

## Consequences

- Frontend use-case E2E runs deterministically against the actual exported web
  build served by Go. A separate live spec opens the deployed app and verifies
  remote analysis through its same-origin `/api` routes (ADR-0030).
- Clipboard interaction still needs browser clipboard permissions
  (`context.grantPermissions`) — browser capability, not backend.
