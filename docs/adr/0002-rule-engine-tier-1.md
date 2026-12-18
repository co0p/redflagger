# ADR-0002: Tier-1 rule engine — scoring model and use-case/port boundary

- Status: inactive
- Date: 2026-12-16

## Context

Tier 1 must turn pasted text into the shared `AnalysisResult` contract instantly
and offline, with deterministic, unit-testable output. The app scaffold follows
`AGENTS.md` §2 (domain → use cases → adapters), which supersedes the earlier
`PLAN.md` sketch of `src/engine/` and `src/ai/`.

## Decision

- **Rules live in `src/domain/rules/`** — one file per category (12 total:
  love-bombing, negging, gaslighting, pushiness, boundary-violation, isolation,
  jealousy-control, financial-request, early-intimacy-pressure, vague-identity,
  guilt-trip, aggression). Each rule exports `{ category, severity, patterns,
  explanation }`; `rules/index.ts` is the registry.
- **Detection is pure TS** (`src/domain/detect.ts`): normalize text (curly
  apostrophes, whitespace), match every pattern case-insensitively, drop
  overlapping spans so one phrase is never counted twice, and emit **at most one
  flag per category** (`snippet` = first matched span).
- **Scoring** (`src/domain/scoring.ts`):
  - severity points: `low=15`, `medium=30`, `high=50`; `riskScore = min(100, sum)`
  - rating bands: `0–19 low`, `20–39 moderate`, `40–69 high`, `70+ severe`
  - confidence: `0.6 + 0.15 × (distinctMatches − 1)`, capped at `0.95`
  - severity escalates one level when a category has 2+ distinct matches
    (capped at `high`)
  - `overallConfidence` = mean flag confidence rounded to 2 decimals; `0` when
    there are no flags
- **Use case + port**: `src/usecases/ports.ts` defines `AnalysisPort`
  (`analyze(text): Promise<AnalysisResult>`); `analyzeText` trims input, rejects
  fewer than 3 characters, and delegates to an injected port. The rule engine is
  exposed as `createRuleAnalysisAdapter()` (`src/adapters/ruleAnalysis.ts`,
  `source: 'rules'`), async so all three tiers share one shape.
- **Layout deviation from PLAN.md**: `src/engine/` + `src/ai/` are replaced by
  `src/domain/`, `src/usecases/`, `src/adapters/` to match AGENTS.md §2.

## Consequences

- Deterministic tests and explainable flags; adding a rule = one file + registry
  entry.
- Regex/keyword heuristics miss sarcasm, context, and novel phrasing — that is
  what Tiers 2/3 exist for; confidence is a match-strength score, not a
  calibrated probability.
- Explanations are static per category; richer, context-aware explanations come
  from the LLM tiers.
- Rejected: rule logic inside screens/hooks (untestable, couples tiers); a
  single monolithic rules file (hard to extend); an ML classifier for Tier 1
  (overkill, no training data, not offline-instant).
