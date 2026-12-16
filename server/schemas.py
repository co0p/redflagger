from typing import Literal, get_args

from pydantic import BaseModel, Field, field_validator

Severity = Literal['low', 'medium', 'high']
Category = Literal[
    'love-bombing',
    'negging',
    'gaslighting',
    'pushiness',
    'boundary-violation',
    'isolation',
    'jealousy-control',
    'financial-request',
    'early-intimacy-pressure',
    'vague-identity',
    'guilt-trip',
    'aggression',
    'stonewalling-breadcrumbing',
    'scorekeeping-conditional-warmth',
    'future-faking',
    'victimhood',
    'urgency-manufacturing',
    'hostility-dominance',
    'emotional-volatility',
    'self-centeredness',
    'impulsivity',
]
RiskRating = Literal['low', 'moderate', 'high', 'severe']
AnalysisSource = Literal['rules', 'on-device', 'remote']

CATEGORIES: tuple[str, ...] = get_args(Category)


class RedFlag(BaseModel):
    category: Category
    severity: Severity
    confidence: float = Field(ge=0.0, le=1.0)
    snippet: str
    explanation: str


class AnalysisResult(BaseModel):
    """Mirrors the TypeScript AnalysisResult contract in src/domain/types.ts."""

    riskScore: int = Field(ge=0, le=100)
    rating: RiskRating
    overallConfidence: float = Field(ge=0.0, le=1.0)
    flags: list[RedFlag]
    source: AnalysisSource
    model: str | None = None


class AnalyzeRequest(BaseModel):
    text: str

    @field_validator('text')
    @classmethod
    def trim_and_validate(cls, value: str) -> str:
        trimmed = value.strip()
        if len(trimmed) < 3:
            raise ValueError('text must be at least 3 characters')
        return trimmed
