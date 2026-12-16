# ADR-0010: Background 1s engine-status ticker in the app footer

- Status: accepted
- Date: 2026-12-16
- Supersedes: ADR-0009 (manual Refresh + top-of-screen placement)

## Context

ADR-0009 put an `EngineStatusBar` with a manual Refresh action above the input.
The product owner wants the connectivity status to update on its own (a 1s
background ticker, no Refresh button) and to live in the app footer —
informative, not central to the main flow.

## Decision

- **`EngineStatusBar` becomes display-only**: remove the Refresh button,
  `onRefresh`, and `isLoading` props. Keep the three engine pills (dot, label,
  detail) and the "Checking detection engines…" placeholder while empty.
- **Home screen ticker**: a single `useEffect` polls `getEngineStatuses` once
  immediately and then every **1000 ms** (`ENGINE_STATUS_POLL_INTERVAL_MS`),
  with:
  - an in-flight guard so a slow health check (2.5 s timeout) never overlaps
    the next tick,
  - a `cancelled` flag + `clearInterval` on unmount,
  - state updates only after `await` (avoids `react-hooks/set-state-in-effect`).
- **Footer placement**: render `EngineStatusBar` inside a new `app-footer`
  container after the Settings link, with a subtle top divider and muted
  styling. Remove the top-of-screen wrapper.
- **testID contract**: remove `refreshEnginesButton`; add `appFooter`.
- **Tests**: update `EngineStatusBar` tests (no refresh control); Home screen
  test asserts the status bar is inside `app-footer`; a new Home screen ticker
  test uses a controllable remote-health mock to prove the detail refreshes
  after ~1s without any user action.

## Consequences

- Status stays current automatically when the backend starts/stops; no manual
  Refresh needed.
- One lightweight `GET /health` per second while the Home screen is mounted;
  the in-flight guard prevents pile-ups when the backend is unreachable
  (2.5 s timeout), and polling stops on unmount. If this ever becomes noisy
  against a public backend, the interval can be lengthened or backed off.
- Footer placement keeps detection-engine details available without competing
  with the paste → analyze flow.
- Rejected: keeping manual Refresh (stale status); top placement (too central);
  WebSockets/SSE (overkill for a health check).
