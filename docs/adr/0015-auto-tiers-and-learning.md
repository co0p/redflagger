# ADR-0015: Auto-run available tiers + per-flag learning content

- Status: accepted
- Date: 2026-12-17
- Supersedes: ADR-0012/0013 settings wording; ADR-0014 prefs shape (extended)

## Context

Feedback on the current UI: keep the engine-connectivity footer, but Analyze
should run **all available tiers automatically** (no per-tier buttons), the
result UI should stay simple, and each red flag needs a detailed section
including "how to protect yourself" — turning the app into a learning tool, not
just a detector.

## Decision

- **Auto-run available tiers**
  - `AnalysisPrefs` gains `onDeviceAvailable` / `remoteAvailable`.
  - Orchestrator order: if a tier is **unavailable** → `skipped` (no error); if
    available but disabled → `skipped`; if available + enabled → run, and a
    thrown error becomes `failed`.
  - Home passes `onDeviceAvailable = onDeviceRuntime.isAvailable()` and
    `remoteAvailable = <remote engine status>.connected` (already polled every
    second).
  - Settings defaults flip to `remoteEnabled: true` and `onDeviceEnabled: true`
    (i.e. "use when available"), with both toggles kept as opt-outs. On web /
    Expo Go, on-device is unavailable so it is simply skipped; with no server
    reachable, remote is skipped — so defaults produce no error noise.
- **Learning catalog** (`src/domain/redFlagGuide.ts`):
  `RED_FLAG_GUIDE: Record<Category, { description, protection, examples }>`
  — one entry per category (21), pure TS, single source of truth for the
  educational copy. A completeness test enforces non-empty fields and ≥1
  example for every category.
- **Expandable `FlagCard`**: collapsed shows category label, severity chip,
  confidence %, snippet, and the per-match explanation. Tapping
  "How to protect yourself" expands to show the guide description, examples,
  and the protection advice. Default collapsed keeps the list scannable.
- **Guide screen** (`src/app/guide.tsx`): lists all 21 categories (label +
  description + examples + protection), linked from Home as
  "Learn about red flags". Registered in the root Stack with a title.
- **testIDs**: `flagExpandPrefix`, `flagProtectionPrefix`, `flagExamplesPrefix`,
  `guideScreen`, `guideCardPrefix`, `guideLink`.
- Static guidance is kept out of LLM output (a model should not invent safety
  advice) — protection text always comes from the curated catalog.

## Consequences

- Fresh installs auto-include remote when the configured server is reachable;
  privacy-minded users can turn the remote toggle off. On-device runs whenever
  a dev build is present.
- More copy to maintain; it is heuristic educational guidance, not professional
  safety advice (add a disclaimer).
- Rejected: a modal per flag (nav complexity); LLM-generated protection advice
  (unreliable/hallucination risk); hiding tier status entirely (kept, compact).
