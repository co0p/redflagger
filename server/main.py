import os

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from engines import AnalysisEngine, create_engine_from_env
from schemas import AnalysisResult, AnalyzeRequest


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
        return {
            'status': 'ok',
            'mode': analysis_engine.mode,
            'model': analysis_engine.model_name,
        }

    @app.post('/analyze', response_model=AnalysisResult, dependencies=[Depends(require_auth)])
    def analyze(request: AnalyzeRequest) -> AnalysisResult:
        return analysis_engine.analyze(request.text)

    return app


app = create_app()
