from domain.schemas import AnalysisResult, RedFlag
from domain.scoring import (
    SEVERITY_POINTS,
    normalize_result_scores,
    overall_confidence_for_flags,
    rating_for_score,
    risk_score_for_flags,
)


def make_flag(category: str = 'negging', severity: str = 'medium', confidence: float = 0.5) -> RedFlag:
    return RedFlag(
        category=category,
        severity=severity,
        confidence=confidence,
        snippet='snippet',
        explanation='explanation',
    )


def test_severity_points_match_tier_1_scoring():
    assert SEVERITY_POINTS == {'low': 15, 'medium': 30, 'high': 50}


def test_rating_for_score_bands():
    assert rating_for_score(0) == 'low'
    assert rating_for_score(19) == 'low'
    assert rating_for_score(20) == 'moderate'
    assert rating_for_score(39) == 'moderate'
    assert rating_for_score(40) == 'high'
    assert rating_for_score(69) == 'high'
    assert rating_for_score(70) == 'severe'
    assert rating_for_score(100) == 'severe'


def test_risk_score_sums_severity_points_and_caps_at_100():
    flags = [make_flag(severity='high'), make_flag(severity='high'), make_flag(severity='high')]
    assert risk_score_for_flags(flags) == 100
    assert risk_score_for_flags([make_flag(severity='low'), make_flag(severity='medium')]) == 45
    assert risk_score_for_flags([]) == 0


def test_overall_confidence_averages_and_rounds_or_zero():
    assert overall_confidence_for_flags([make_flag(confidence=0.6), make_flag(confidence=0.75)]) == 0.68
    assert overall_confidence_for_flags([]) == 0


def test_normalize_result_scores_recomputes_from_flags_and_preserves_identity():
    result = AnalysisResult(
        riskScore=0,
        rating='low',
        overallConfidence=0,
        flags=[
            make_flag(category='love-bombing', severity='high', confidence=0.9),
            make_flag(category='negging', severity='medium', confidence=0.5),
        ],
        source='remote',
        model='qwen2.5-3b-instruct',
    )

    normalized = normalize_result_scores(result)

    assert normalized.riskScore == 80
    assert normalized.rating == 'severe'
    assert normalized.overallConfidence == 0.7
    assert normalized.flags == result.flags
    assert normalized.source == 'remote'
    assert normalized.model == 'qwen2.5-3b-instruct'
