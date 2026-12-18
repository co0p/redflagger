# ADR-0009: Engine connectivity indicators, result insights, and analyzing state

- Status: inactive
- Date: 2026-12-16

## Context

The Home screen only runs Tier 1 (local rules), while a Tier-3 backend exists
separately. Users can't see which detection engines are reachable, which engine
produced a result, or which model was used; and pressing Analyze gives no clear
in-progress feedback (only a label swap on the button).

## Decision

- **Engine status model + use case**: add `EngineStatus { engine, connected,
  detail }` to `src/domain/types.ts`; `RemoteHealthPort` (`check()` →
  `{ ok, mode, model }`) to `src/usecases/ports.ts`; and
  `getEngineStatuses({ remoteHealth })` returning, in order:
  - `rules` — always connected (`detail: 'Always on'`)
  - `remote` — connected with the health-reported model (or mode) when
    `GET /health` returns `status: "ok"`, otherwise offline (`detail: 'Offline'`)
  - `on-device` — not connected yet (`detail: 'Not connected'`, until Phase 8)
- **Remote health adapter** (`src/adapters/remoteHealth.ts`): `fetch` to
  `${EXPO_PUBLIC_REMOTE_API_URL || 'http://localhost:8088'}/health` with a
  2.5 s `AbortController` timeout; non-OK responses report `ok: false`, network
  errors propagate and are caught by the use case.
- **`EngineStatusBar`** (`src/components/EngineStatusBar.tsx`): presentational
  pills with a colored dot per engine (green connected / grey offline), engine
  label, detail text, optional Refresh action, and a "Checking detection
  engines…" placeholder while empty. Labels live in `ENGINE_LABELS` in
  `resultFormat.ts`.
- **`ResultInsights`** (`src/components/ResultInsights.tsx`): card rendered with
  results showing "Analyzed by <engine>", model row when `result.model` exists,
  and flags-found count.
- **Home screen**: loads engine statuses on mount + on Refresh; shows
  `EngineStatusBar` above the input. While analyzing: clears old results, shows
  an `ActivityIndicator` in the Analyze button and an "Analyzing message…" card.
  Results section renders `RiskGauge`, `ResultInsights`, then `FlagList`.
- **testID contract** extended: `engineStatusBar`, `engineStatusPrefix` /
  `engineStatusDetailPrefix` (e.g. `engine-status-remote`,
  `engine-status-detail-remote`), `refreshEnginesButton`, `resultInsights`,
  `resultSource`, `resultModel`, `resultFlagCount`, `analysisLoading`,
  `analyzeSpinner`.
- **Tests**: use case tests with a fake `RemoteHealthPort`; adapter tests with a
  mocked `fetch`; RNTL tests for `EngineStatusBar` / `ResultInsights`; Home
  screen tests for the status bar + insights; a separate Home screen test file
  with a pending rule-analysis promise to assert the loading indicator.

## Consequences

- Users can see at a glance which engines are available and how a result was
  produced; offline remote/on-device states are explicit rather than hidden.
- The health check runs once on mount and on demand (no polling), so status can
  go stale until Refresh.
- Remote connectivity does not yet change which engine analyzes the text —
  routing/escalation stays in Phase 7/9 scope; the indicator only reflects
  reachability.
- Rejected: hardcoding statuses in UI (misleading); polling continuously
  (unnecessary requests/complexity); hiding disconnected engines (less insight);
  a global loading overlay (a button spinner + inline card is clearer).
