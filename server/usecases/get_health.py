from .ports import AnalysisEngine


def get_health(engine: AnalysisEngine) -> dict[str, str]:
    """Use case: report service health and active engine metadata."""
    return {
        'status': 'ok',
        'mode': engine.mode,
        'model': engine.model_name,
    }
