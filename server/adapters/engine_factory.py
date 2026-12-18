import os
from collections.abc import Mapping

from adapters.llama_engine import LlamaEngine
from adapters.mock_engine import MockEngine
from usecases.ports import AnalysisEngine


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
