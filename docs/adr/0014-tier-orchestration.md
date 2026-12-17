# ADR-0014: Three-tier orchestration and per-result tier status

- Status: accepted
- Date: 2026-12-17
- Supersedes: separate per-tier "Deep scan" / "On-device scan" button flow from
  ADR-0012 and ADR-0013

## Context

After Phase 8 the app had three adapters (rules, on-device Qwen2.5 1.5B, remote
Qwen2.5 3B/mock) but the Home screen exposed Tier 1 via Analyze and Tier 2/3
through separate replace-the-result buttons. Phase 9 wants one entry point that
always runs Tier 1, escalates to Tier 2 and/or Tier 3 per settings, merges flags
without duplicates, and shows which tiers ran and how they fared.

## Decision

- **Use case `analyzeWithTiers(text, prefs, adapters)`** in
  `src/usecases/analyzeWithTiers.ts` (depends only on `AnalysisPort`s and domain
  scoring; mirrors AGENTS.md §3 rather than the old `src/ai/` sketch):
  - Always runs **Tier 1 rules** first via `analyzeText` (its validation error
    for short input is fatal, so no other adapter is called).
  - Runs **Tier 2 on-device** when `prefs.onDeviceEnabled`, then **Tier 3
    remote** when `prefs.remoteEnabled` (sequential, deterministic order).
  - An enabled tier that throws is recorded as `status: 'failed'` with its
    error message and does **not** discard the other results; disabled tiers
    are `status: 'skipped'`. Never throws for optional-tier failures.
  - **Merge**: dedupe flags by `category`; for a duplicate category the flag
    with the **higher confidence** replaces the existing one (so its severity,
    confidence, snippet, and explanation come from the highest-confidence
    source; ties keep the earlier/lower tier). Flags keep first-seen order
    (rules order, then new categories from Tier 2, then Tier 3).
  - Recompute `riskScore` (Tier-1 points: low 15 / medium 30 / high 50, capped
    100), `rating` bands, and `overallConfidence` (mean confidence rounded to 2
    dp) from the merged flags with `domain/scoring`.
  - `result.source` / `result.model` come from the **highest tier that ran
    successfully** (remote > on-device > rules); skipped/failed higher tiers
    do not claim the result.
  - Returns `{ result, tiers: TierOutcome[] }` where `TierOutcome` (domain
    type) is `{ engine, status: 'ran' | 'failed' | 'skipped', flagCount?, error? }`
    in fixed engine order `[rules, on-device, remote]`.
- **Home screen**: Analyze now calls `analyzeWithTiers` with the current
  settings (`onDeviceEnabled`, `remoteEnabled`) and the real adapters
  (`createRuleAnalysisAdapter()`, `createOnDeviceAnalysisAdapter()`,
  `createRemoteAnalysisAdapter(settings.remoteApiUrl)`). The separate Deep
  scan / On-device scan buttons and their state are removed; the existing
  spinner/loading card covers the full orchestrated run, and stale results are
  cleared on text edits.
- **`TierStatusList` component** (`src/components/TierStatusList.tsx`) rendered
  at the bottom of the results section (results footer): one pill per tier
  with label + detail (`Ran · N flag(s)` / `Failed` / `Skipped`, colored
  green/red/muted) and a small error line for each failed tier. New testIDs:
  `tierStatusSection`, `tierStatusPrefix` / `tierStatusDetailPrefix` /
  `tierErrorPrefix`; obsolete deep-scan/on-device-scan testIDs removed.
- **Settings copy** updated to reflect automatic escalation on Analyze (both
  toggles still opt-in, remote default off, on-device default off). Model
  choice: the remote model is chosen server-side via the `MODEL` env and
  surfaced from the response (`ResultInsights` / footer); on-device is fixed
  to Qwen2.5 1.5B. A client-side model picker is **deferred** (server model
  routing would need an API contract change; on-device alternate 3B model is
  untested on device) — documented as a follow-up rather than silently
  dropped.
- **Tests** (fail-first): `analyzeWithTiers` with fake adapters covering
  rules-only, remote-only, on-device-only, both, dedupe/highest-confidence
  explanation, deterministic order, recomputed aggregates, source/model of
  highest successful tier, skipped adapters not invoked, remote/on-device
  failure paths, short-input validation; `TierStatusList` component tests;
  Home tests for all-enabled merged result + tier statuses, remote failure
  keeping local result with failed detail/error line, on-device failure, and
  disabled tiers showing Skipped.

## Consequences

- One coherent Analyze flow: users toggle tiers in Settings and see merged
  results plus exactly what each tier did (ran/failed/skipped).
- Remote enabled means Analyze waits for the remote model (the 3B CPU server
  can take ~50 s; spinner remains visible). Turning remote off keeps Analyze
  fast/local.
- Tier-1 explanations can be overridden by a higher-confidence LLM flag for
  the same category; categories only found by rules remain.
- Tests for Home no longer need separate deep-scan/on-device-scan button cases;
  adapter/use-case tests cover tier behavior.
- Rejected: keeping separate Deep scan buttons (contradicts the single entry
  point and leaves merge logic in UI); running tiers in parallel in the UI
  (harder status semantics; sequential is deterministic and still covered by
  the same loading state); throwing when an optional tier fails (bad UX; we
  keep partial results and report the failure); trusting adapter aggregate
  fields for the merged result (inconsistent after merging flags).
