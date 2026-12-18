import os

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, field_validator

from adapters.engine_factory import create_engine_from_env
from domain.schemas import AnalysisResult
from usecases.analyze_text import analyze_text
from usecases.get_health import get_health
from usecases.ports import AnalysisEngine


class AnalyzeRequest(BaseModel):
    """HTTP input DTO (not part of the domain contract)."""

    text: str

    @field_validator('text')
    @classmethod
    def trim_and_validate(cls, value: str) -> str:
        trimmed = value.strip()
        if len(trimmed) < 3:
            raise ValueError('text must be at least 3 characters')
        return trimmed


def create_app(engine: AnalysisEngine | None = None, token: str | None = None) -> FastAPI:
    analysis_engine = engine if engine is not None else create_engine_from_env()
    effective_token = token if token is not None else (os.environ.get('REDFLAGGER_TOKEN') or None)

    app = FastAPI(title='Redflagger API', version='0.1.0')
    app.add_middleware(
        CORSMiddleware,
        allow_origins=['*'],
        allow_methods=['*'],
        allow_headers=['*'],
    )

    def require_auth(authorization: str | None = Header(default=None)) -> None:
        if not effective_token:
            return
        if authorization != f'Bearer {effective_token}':
            raise HTTPException(status_code=401, detail='Invalid or missing API token')

    @app.get('/health', dependencies=[Depends(require_auth)])
    def health() -> dict[str, str]:
        return get_health(analysis_engine)

    @app.post('/analyze', response_model=AnalysisResult, dependencies=[Depends(require_auth)])
    def analyze(request: AnalyzeRequest) -> AnalysisResult:
        return analyze_text(request.text, analysis_engine)

    return app
