from domain.schemas import AnalysisResult

from .ports import AnalysisEngine


def analyze_text(text: str, engine: AnalysisEngine) -> AnalysisResult:
    """Use case: analyze validated message text with the injected engine port."""
    return engine.analyze(text)
