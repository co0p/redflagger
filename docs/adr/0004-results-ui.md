# ADR-0004: Results UI — presentational components + screen wiring

- Status: accepted
- Date: 2026-12-16

## Context

Phase 2 produced the Tier-1 `AnalysisResult` (rating, risk score, overall
confidence, flags). Phase 4 must render it end-to-end from the Home screen:
an Analyze action, a rating gauge, per-flag cards (category label, severity
chip, confidence %, snippet, explanation), empty/too-short-input handling, and
stable `testID`s for the future Playwright suite.

## Decision

- **Presentational components in `src/components/`** (no business logic):
  - `RiskGauge` — score `/100`, rating label, and confidence % (hidden when
    `confidence === 0` so a clean result doesn't show a misleading "0%").
  - `FlagCard` — human category label, colored severity chip, snippet,
    explanation, confidence %.
  - `FlagList` — renders `FlagCard`s, or "No red flags detected." when empty.
  - `resultFormat.ts` — pure label maps (rating, severity, all 12 categories)
    and `formatConfidence` rounding; `Rating`/`Severity` colors map to theme
    tokens (`low`→success, `moderate`→warning, `high`→danger, `severe`→severe;
    add `colors.severe`).
- **Screen wiring (`src/app/index.tsx`)**: local state `result | null`,
  `analyzeError`, `isAnalyzing`. Analyze button calls
  `analyzeText(text, { analysis: createRuleAnalysisAdapter() })`; the use
  case's short-input error renders inline in `analyzeError`; editing or
  pasting text clears stale results/errors. Paste button is restyled as the
  secondary action, Analyze is primary.
- **`testID`s** extended in `src/testIDs.ts`: `analyzeButton`, `analyzeError`,
  `resultsSection`, `riskGauge`, `riskScore`, `riskRating`, `riskConfidence`,
  `flagList`, `flagListEmpty`, plus `flagCardPrefix`, `flagSeverityPrefix`,
  `flagConfidencePrefix` (per-category ids like `flag-card-love-bombing`).
- **Tests**: pure formatting-helper tests, React Native Testing Library
  component tests, and a HomeScreen integration test (mocking
  `expo-clipboard` and `expo-router`) covering short input, love-bombing
  sample, and neutral sample.

## Consequences

- UI is decoupled from detection tiers — swapping adapters never touches
  components.
- Components are independently testable; screen integration is covered in Jest
  and later Playwright.
- Clearing results when the input changes avoids showing stale analysis.
- Trade-off: adds `@testing-library/react-native` as a dev dependency and a
  few small files; acceptable for testability.
- Rejected: rendering results inline in the screen (untestable, violates
  AGENTS.md §3); a separate results route/context (unneeded navigation/state
  complexity for one result); disabling Analyze for short input (an explicit
  inline error is clearer and easier to test).
