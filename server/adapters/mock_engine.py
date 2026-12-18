from domain.schemas import AnalysisResult, Category, RedFlag, Severity
from domain.scoring import SEVERITY_POINTS, rating_for_score


def _low_risk(model_name: str) -> AnalysisResult:
    return AnalysisResult(
        riskScore=0,
        rating='low',
        overallConfidence=0,
        flags=[],
        source='remote',
        model=model_name,
    )


def _canned(
    *,
    category: Category,
    severity: Severity,
    confidence: float,
    snippet: str,
    explanation: str,
) -> AnalysisResult:
    risk_score = min(100, SEVERITY_POINTS[severity])
    return AnalysisResult(
        riskScore=risk_score,
        rating=rating_for_score(risk_score),
        overallConfidence=confidence,
        flags=[
            RedFlag(
                category=category,
                severity=severity,
                confidence=confidence,
                snippet=snippet,
                explanation=explanation,
            )
        ],
        source='remote',
        model='mock',
    )


_MOCK_CANNED: tuple[tuple[tuple[str, ...], AnalysisResult], ...] = (
    (
        ('soulmate', 'love of my life', 'never felt this way'),
        _canned(
            category='love-bombing',
            severity='high',
            confidence=0.75,
            snippet='soulmate',
            explanation='Mock engine: grand declarations of love very early on can be a sign of love-bombing.',
        ),
    ),
    (
        ('never happened', "you're crazy", 'you are crazy', 'imagining things'),
        _canned(
            category='gaslighting',
            severity='high',
            confidence=0.75,
            snippet='never happened',
            explanation='Mock engine: denying your reality can be gaslighting.',
        ),
    ),
    (
        ('money', '$', 'cash', 'rent'),
        _canned(
            category='financial-request',
            severity='high',
            confidence=0.75,
            snippet='money',
            explanation='Mock engine: urgent requests for money are a common sign of a financial scam.',
        ),
    ),
)


class MockEngine:
    """Deterministic stand-in for the LLM used in MODEL=none mode and tests."""

    mode = 'mock'
    model_name = 'mock'

    def analyze(self, text: str) -> AnalysisResult:
        lowered = text.lower()
        for keywords, result in _MOCK_CANNED:
            if any(keyword in lowered for keyword in keywords):
                return result.model_copy(deep=True)
        return _low_risk(self.model_name)
