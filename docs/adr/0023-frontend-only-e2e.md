# ADR-0023: Frontend-only happy-path e2e use cases

- Status: active
- Date: 2026-12-18

## Context

The e2e suite previously seeded settings through `localStorage`, pointed the
remote tier at an unreachable URL, and had a live-remote spec that depended on
a running backend and `GET /health`. The goal is endpoint-independent e2e
coverage driven **solely through the frontend UI**, happy paths only; error
handling stays at unit/integration level.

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
- Remove `e2e/remote.spec.ts` (live-server assertion) and the seed helper.
  Error paths (short input, unreachable server, 401 token, failed tiers) are
  covered by Jest unit/integration tests and server pytest, not e2e.
- `playwright.config.ts`, `make e2e`, `npm run test:e2e` remain unchanged.

## Consequences

- E2E runs offline/deterministically with no backend, secrets, or mocks; any
  regression in the actual frontend flow is caught in Chromium against the
  static web build.
- Live LLM behavior (remote/on-device) is not asserted in e2e; it is verified
  manually and by adapter/server tests.
- Clipboard interaction still needs browser clipboard permissions
  (`context.grantPermissions`) — browser capability, not backend.
