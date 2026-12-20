# ADR-0006: Expand the internal red-flag catalog to 21 categories

- Status: active
- Date: 2026-12-16

## Context

The product owner supplied an internal catalog of additional red-flag patterns
and broader writing-style signals: love-bombing pressure/availability, gaslighting
denial/rewriting, guilt-tripping & martyrdom, stonewalling & breadcrumbing,
scorekeeping & conditional warmth, future-faking & overpromising, victimhood &
zero ownership, boundary testing & urgency manufacturing, plus broader signals
(impulsivity vs. conscientiousness, hostility/dominance, emotional volatility,
self-centeredness). The Tier-1 engine, shared `AnalysisResult` contract, UI
labels, and Tier-3 prompt currently only cover 12 categories.

## Decision

Extend the catalog to **21 categories** in one flat `Category` union shared by the
TS domain (`src/domain/types.ts`) and the Go API contract (`server/types.go`):

- Keep the existing 12.
- Add 5 pattern categories:
  `stonewalling-breadcrumbing`, `scorekeeping-conditional-warmth`,
  `future-faking`, `victimhood`, `urgency-manufacturing`.
- Add 4 broader style-signal categories:
  `hostility-dominance`, `emotional-volatility`, `self-centeredness`,
  `impulsivity`.
- Broaden four existing rules to cover the catalog's overlapping items:
  - `love-bombing`: constant availability, "where have you been all my life",
    pressure to reciprocate ("say it back"), fate/soulmate framing.
  - `gaslighting`: denying prior messages, rewriting agreed facts, minimizing
    reactions.
  - `guilt-trip`: martyrdom ("fine, I'll just deal with everything alone like usual").
  - `boundary-violation`: pushing past a stated no / "just this once".

Base severities for new rules: `stonewalling-breadcrumbing` low,
`emotional-volatility` low, `impulsivity` low (ambiguous / easily explained by a
bad day); `scorekeeping-conditional-warmth`, `future-faking`, `victimhood`,
`urgency-manufacturing`, `hostility-dominance`, `self-centeredness` medium.
Existing scoring mechanics (points, bands, confidence, 2+ match escalation) are
unchanged. Style-signal explanations explicitly note context (stress, bad day)
and confidence remains a match-strength score.

Keep one flat contract (no separate `personalitySignal` field) so UI, server,
and future tiers stay simple. Update `CATEGORY_LABELS` (UI), the Tier-3 Go
server prompt categories, and tests in TS + Go. The Go `mockEngine` stays a
deterministic stub (not expected to detect the new categories).

Rejected: a separate signal type/response field (extra contract complexity for
an MVP); omitting the broader style signals (they were explicitly requested);
LLM-only detection for new patterns (Tier 1 must stay offline/instant).

## Consequences

- Pasted text can now yield more flag categories; Tier-1 rule files grow from 12
  to 21.
- Style signals can have legitimate explanations (stress, bad day, humour), so
  false positives are possible; explanations and confidence communicate
  uncertainty, and the LLM tiers receive the full catalog context.
- The prompt is longer but still bounded; the server contract must stay in sync
  whenever categories change.
