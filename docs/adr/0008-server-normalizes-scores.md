# ADR-0008: Server normalizes aggregate scores from the LLM's flags

- Status: active
- Date: 2026-12-16

## Context

With a real small model (Qwen2.5-0.5B) the Tier-3 endpoint returned valid JSON
but inconsistent aggregates: `riskScore: 0`, `rating: "low"`,
`overallConfidence: 0` alongside a high-severity `love-bombing` flag. Small
models are unreliable at arithmetic, while their per-flag judgements are the
valuable output.

## Decision

After extracting and validating the LLM JSON in the LLM engine adapter, derive the
aggregate fields server-side from the validated flags using the same rules as
Tier 1:

- `riskScore` = min(100, sum of severity points: low 15 / medium 30 / high 50)
- `rating` = low (0–19), moderate (20–39), high (40–69), severe (70+)
- `overallConfidence` = average flag confidence rounded to 2 decimals, 0 when
  no flags

`source`/`model` remain forced server-side. The prompt still asks for the full
contract, but the server no longer trusts the model's aggregate numbers.

## Consequences

- API results are always internally consistent and comparable with Tier 1.
- LLM output only needs correct `flags` (category, severity, confidence,
  snippet, explanation) to be valid.
- Rejected: trusting model arithmetic (observed wrong), dropping aggregate
  fields from the contract (would break parity with Tier 1 / UI).
