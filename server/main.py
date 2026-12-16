from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from engines import AnalysisEngine, create_engine_from_env
from schemas import AnalysisResult, AnalyzeRequest


def create_app(engine: AnalysisEngine | None = None) -> FastAPI:
    analysis_engine = engine if engine is not None else create_engine_from_env()

    app = FastAPI(title='Redflagger API', version='0.1.0')
    app.add_middleware(
        CORSMiddleware,
        allow_origins=['*'],
        allow_methods=['*'],
        allow_headers=['*'],
    )

    @app.get('/health')
    def health() -> dict[str, str]:
        return {
            'status': 'ok',
            'mode': analysis_engine.mode,
            'model': analysis_engine.model_name,
        }

    @app.post('/analyze', response_model=AnalysisResult)
    def analyze(request: AnalyzeRequest) -> AnalysisResult:
        return analysis_engine.analyze(request.text)

    return app


app = create_app()
