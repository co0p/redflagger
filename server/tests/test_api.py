import pytest
from fastapi.testclient import TestClient

from adapters.mock_engine import MockEngine
from main import create_app
from schemas import AnalysisResult, RedFlag

SAMPLES = [
    "You're my soulmate, I've never felt this way after one day",
    "You're cute for someone who doesn't try",
    "You're crazy, that never happened",
    "Why didn't you reply? Are you with someone else right now?",
    'I need $500 urgently, can you help?',
    "You should stop talking to your friends, they don't care about you",
    'Hey, how was your weekend?',
]


@pytest.fixture
def client():
    return TestClient(create_app(MockEngine()))


def test_health(client):
    response = client.get('/health')

    assert response.status_code == 200
    assert response.json() == {'status': 'ok', 'mode': 'mock', 'model': 'mock'}


def test_analyze_returns_contract_for_love_bombing(client):
    response = client.post('/analyze', json={'text': SAMPLES[0]})

    assert response.status_code == 200
    body = response.json()
    parsed = AnalysisResult.model_validate(body)
    assert parsed.source == 'remote'
    assert parsed.model == 'mock'
    assert parsed.rating == 'high'
    assert parsed.riskScore == 50
    assert parsed.flags[0].category == 'love-bombing'
    assert parsed.flags[0].severity == 'high'
    assert 0 < parsed.flags[0].confidence <= 1
    assert parsed.flags[0].snippet
    assert parsed.flags[0].explanation


def test_analyze_neutral_text_is_low_risk_with_no_flags(client):
    response = client.post('/analyze', json={'text': SAMPLES[-1]})

    assert response.status_code == 200
    parsed = AnalysisResult.model_validate(response.json())
    assert parsed.riskScore == 0
    assert parsed.rating == 'low'
    assert parsed.flags == []
    assert parsed.overallConfidence == 0


@pytest.mark.parametrize('text', ['', 'hi', '   ', ' x '])
def test_analyze_rejects_too_short_text(client, text):
    response = client.post('/analyze', json={'text': text})

    assert response.status_code == 422


def test_analyze_rejects_missing_text(client):
    assert client.post('/analyze', json={}).status_code == 422


@pytest.mark.parametrize('sample', SAMPLES)
def test_all_corpus_samples_return_valid_contract(client, sample):
    response = client.post('/analyze', json={'text': sample})

    assert response.status_code == 200
    parsed = AnalysisResult.model_validate(response.json())
    assert 0 <= parsed.riskScore <= 100
    assert 0 <= parsed.overallConfidence <= 1
    assert parsed.source == 'remote'


def test_cors_allows_web_preview(client):
    response = client.get('/health', headers={'Origin': 'http://localhost:8082'})

    assert response.headers.get('access-control-allow-origin') == '*'


def test_no_token_required_when_not_configured(client):
    assert client.get('/health').status_code == 200
    assert client.post('/analyze', json={'text': 'You are my soulmate'}).status_code == 200


def test_health_and_analyze_require_token_when_configured():
    client = TestClient(create_app(MockEngine(), token='secret'))

    assert client.get('/health').status_code == 401
    assert client.post('/analyze', json={'text': 'You are my soulmate'}).status_code == 401
    assert (
        client.get('/health', headers={'Authorization': 'Bearer wrong'}).status_code
        == 401
    )

    ok = client.get('/health', headers={'Authorization': 'Bearer secret'})
    assert ok.status_code == 200
    assert ok.json() == {'status': 'ok', 'mode': 'mock', 'model': 'mock'}

    analyzed = client.post(
        '/analyze',
        json={'text': 'You are my soulmate'},
        headers={'Authorization': 'Bearer secret'},
    )
    assert analyzed.status_code == 200
    assert analyzed.json()['source'] == 'remote'


@pytest.mark.parametrize(
    'category',
    [
        'stonewalling-breadcrumbing',
        'scorekeeping-conditional-warmth',
        'future-faking',
        'victimhood',
        'urgency-manufacturing',
        'hostility-dominance',
        'emotional-volatility',
        'self-centeredness',
        'impulsivity',
    ],
)
def test_schema_accepts_new_catalog_categories(category):
    flag = RedFlag.model_validate(
        {
            'category': category,
            'severity': 'medium',
            'confidence': 0.7,
            'snippet': 'quote',
            'explanation': 'why',
        }
    )
    assert flag.category == category
