"""Pure Tier-1 scoring rules shared by the backend adapters."""

import math
from collections.abc import Sequence

from domain.schemas import AnalysisResult, RedFlag, RiskRating, Severity

SEVERITY_POINTS: dict[Severity, int] = {'low': 15, 'medium': 30, 'high': 50}


def rating_for_score(score: int) -> RiskRating:
    """Rating bands matching the app: 0–19 low, 20–39 moderate, 40–69 high, 70+ severe."""
    if score >= 70:
        return 'severe'
    if score >= 40:
        return 'high'
    if score >= 20:
        return 'moderate'
    return 'low'


def risk_score_for_flags(flags: Sequence[RedFlag]) -> int:
    return min(100, sum(SEVERITY_POINTS[flag.severity] for flag in flags))


def overall_confidence_for_flags(flags: Sequence[RedFlag]) -> float:
    if not flags:
        return 0
    average = sum(flag.confidence for flag in flags) / len(flags)
    # Half-up rounding to 2 decimals (matches the app's Math.round).
    return math.floor(average * 100 + 0.5) / 100


def normalize_result_scores(result: AnalysisResult) -> AnalysisResult:
    """Recompute aggregates from the validated flags (server never trusts LLM arithmetic)."""
    risk_score = risk_score_for_flags(result.flags)
    return result.model_copy(
        update={
            'riskScore': risk_score,
            'rating': rating_for_score(risk_score),
            'overallConfidence': overall_confidence_for_flags(result.flags),
        }
    )
