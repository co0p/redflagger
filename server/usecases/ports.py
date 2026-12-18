from typing import Protocol

from domain.schemas import AnalysisResult


class AnalysisEngine(Protocol):
    """Port implemented by every backend engine adapter (mock or real LLM)."""

    mode: str
    model_name: str

    def analyze(self, text: str) -> AnalysisResult: ...
