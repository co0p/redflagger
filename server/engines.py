from __future__ import annotations

import os
import threading
from collections.abc import Mapping
from typing import Any, Protocol

from pydantic import ValidationError

from prompt import build_messages, extract_json_object
from schemas import AnalysisResult, RedFlag


class AnalysisEngine(Protocol):
    mode: str
    model_name: str

    def analyze(self, text: str) -> AnalysisResult: ...


_SEVERITY_POINTS = {'low': 15, 'medium': 30, 'high': 50}


def _rating_for_score(score: int) -> str:
    if score >= 70:
        return 'severe'
    if score >= 40:
        return 'high'
    if score >= 20:
        return 'moderate'
    return 'low'


def _normalize_llm_result(payload: dict, model_name: str) -> AnalysisResult:
    """Validate the LLM payload, then derive aggregates from the flags (ADR-0008)."""
    result = AnalysisResult.model_validate({**payload, 'source': 'remote', 'model': model_name})
    risk_score = min(100, sum(_SEVERITY_POINTS[flag.severity] for flag in result.flags))
    overall = (
        round(sum(flag.confidence for flag in result.flags) / len(result.flags), 2)
        if result.flags
        else 0
    )
    return result.model_copy(
        update={
            'riskScore': risk_score,
            'rating': _rating_for_score(risk_score),
            'overallConfidence': overall,
        }
    )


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
    category: str,
    severity: str,
    confidence: float,
    snippet: str,
    explanation: str,
) -> AnalysisResult:
    points = {'low': 15, 'medium': 30, 'high': 50}[severity]
    risk_score = min(100, points)
    if risk_score >= 70:
        rating = 'severe'
    elif risk_score >= 40:
        rating = 'high'
    elif risk_score >= 20:
        rating = 'moderate'
    else:
        rating = 'low'
    return AnalysisResult(
        riskScore=risk_score,
        rating=rating,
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


class LlamaEngine:
    """Tier-3 engine backed by llama-cpp-python and a local GGUF model."""

    mode = 'llm'

    def __init__(
        self,
        model_path: str | None = None,
        *,
        model_name: str = 'remote-llm',
        n_ctx: int = 4096,
        n_threads: int | None = None,
        llm: Any | None = None,
    ) -> None:
        self.model_name = model_name
        self._lock = threading.Lock()

        if llm is None:
            if not model_path:
                raise ValueError('model_path is required when no llm instance is provided')
            if not os.path.exists(model_path):
                raise FileNotFoundError(f'Model file not found: {model_path}')
            try:
                from llama_cpp import Llama  # type: ignore[import-not-found]
            except ImportError as exc:
                raise RuntimeError(
                    'llama-cpp-python is not installed. Use MODEL=none for mock mode or install requirements.txt.'
                ) from exc
            llm = Llama(model_path=model_path, n_ctx=n_ctx, n_threads=n_threads, verbose=False)
        self._llm = llm

    def analyze(self, text: str) -> AnalysisResult:
        messages = build_messages(text, self.model_name)
        last_error: Exception | None = None

        for attempt in range(2):
            with self._lock:
                response = self._llm.create_chat_completion(
                    messages=messages,
                    temperature=0.1 if attempt == 0 else 0.0,
                    max_tokens=1200,
                )
            content = str(response['choices'][0]['message'].get('content') or '')
            try:
                payload = extract_json_object(content)
                return _normalize_llm_result(payload, self.model_name)
            except (ValueError, ValidationError) as exc:
                last_error = exc
                messages = [
                    *messages,
                    {'role': 'assistant', 'content': content},
                    {
                        'role': 'user',
                        'content': (
                            'Your previous response did not match the required JSON schema '
                            f'({exc}). Reply with ONLY the corrected JSON object.'
                        ),
                    },
                ]

        raise RuntimeError(f'LLM returned an invalid analysis after retry: {last_error}')


def create_engine_from_env(env: Mapping[str, str] | None = None) -> AnalysisEngine:
    """MODEL=none -> deterministic mock; MODEL=<path to .gguf> -> LlamaEngine."""
    values = os.environ if env is None else env
    model = values.get('MODEL', 'none').strip()
    if model == '' or model.lower() in ('none', 'mock'):
        return MockEngine()
    if not os.path.exists(model):
        raise FileNotFoundError(
            f'MODEL points to "{model}", but that file does not exist. Set MODEL=none for mock mode.'
        )
    model_name = values.get('MODEL_NAME') or os.path.basename(model)
    n_ctx = int(values.get('LLM_N_CTX', '4096'))
    return LlamaEngine(model_path=model, model_name=model_name, n_ctx=n_ctx)
