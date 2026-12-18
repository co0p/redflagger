import os
import threading
from typing import Any

from pydantic import ValidationError

from adapters.prompt import build_messages, extract_json_object
from domain.schemas import AnalysisResult
from domain.scoring import normalize_result_scores


class LlamaEngine:
    """Tier-3 engine adapter backed by llama-cpp-python and a local GGUF model."""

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
                result = AnalysisResult.model_validate(
                    {**payload, 'source': 'remote', 'model': self.model_name}
                )
                return normalize_result_scores(result)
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
