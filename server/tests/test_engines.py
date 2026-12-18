import json

import pytest

from adapters.engine_factory import create_engine_from_env
from adapters.llama_engine import LlamaEngine
from adapters.mock_engine import MockEngine
from domain.schemas import AnalysisResult

VALID_PAYLOAD = {
    'riskScore': 50,
    'rating': 'high',
    'overallConfidence': 0.8,
    'flags': [
        {
            'category': 'love-bombing',
            'severity': 'high',
            'confidence': 0.8,
            'snippet': 'you are my soulmate',
            'explanation': 'Early declarations of love can be a sign of love-bombing.',
        }
    ],
    'source': 'rules',
    'model': 'wrong-model',
}


class FakeLLM:
    def __init__(self, responses):
        self._responses = list(responses)
        self.calls = []

    def create_chat_completion(self, **kwargs):
        self.calls.append(kwargs)
        content = self._responses.pop(0)
        return {'choices': [{'message': {'content': content}}]}


class TestMockEngine:
    def test_is_deterministic(self):
        engine = MockEngine()
        text = "You're my soulmate, I've never felt this way after one day"
        assert engine.analyze(text).model_dump() == engine.analyze(text).model_dump()

    def test_flags_love_bombing_with_remote_contract(self):
        result = MockEngine().analyze("You're my soulmate, I've never felt this way")

        assert isinstance(result, AnalysisResult)
        assert result.source == 'remote'
        assert result.model == 'mock'
        assert result.rating == 'high'
        assert result.riskScore == 50
        assert result.flags[0].category == 'love-bombing'
        assert result.flags[0].severity == 'high'
        assert 0 < result.flags[0].confidence <= 1
        assert result.flags[0].snippet
        assert result.flags[0].explanation

    def test_flags_gaslighting_and_financial_requests(self):
        assert MockEngine().analyze("You're crazy, that never happened").flags[0].category == (
            'gaslighting'
        )
        assert MockEngine().analyze('I need $500 urgently').flags[0].category == (
            'financial-request'
        )

    def test_neutral_text_is_low_risk_with_no_flags(self):
        result = MockEngine().analyze('Hey, how was your weekend?')

        assert result.riskScore == 0
        assert result.rating == 'low'
        assert result.flags == []
        assert result.overallConfidence == 0
        assert result.source == 'remote'


def test_create_engine_from_env_defaults_to_mock():
    assert isinstance(create_engine_from_env({}), MockEngine)
    assert isinstance(create_engine_from_env({'MODEL': 'none'}), MockEngine)
    assert isinstance(create_engine_from_env({'MODEL': ' NONE '}), MockEngine)


def test_create_engine_from_env_rejects_missing_model_file():
    with pytest.raises(FileNotFoundError):
        create_engine_from_env({'MODEL': '/definitely/not/a/model.gguf'})


class TestLlamaEngine:
    def test_requires_a_model_path_when_no_llm_is_injected(self):
        with pytest.raises(ValueError):
            LlamaEngine()

    def test_validates_llm_json_and_forces_remote_source_and_model(self):
        fake = FakeLLM([json.dumps(VALID_PAYLOAD)])
        engine = LlamaEngine(llm=fake, model_name='qwen-test')

        result = engine.analyze('You are my soulmate')

        assert isinstance(result, AnalysisResult)
        assert result.source == 'remote'
        assert result.model == 'qwen-test'
        assert result.flags[0].category == 'love-bombing'
        assert len(fake.calls) == 1
        call = fake.calls[0]
        assert [m['role'] for m in call['messages']] == ['system', 'user']
        assert 'You are my soulmate' in call['messages'][1]['content']
        assert call['temperature'] <= 0.2

    def test_normalizes_inconsistent_llm_aggregates_from_flags(self):
        payload = dict(VALID_PAYLOAD, riskScore=0, rating='low', overallConfidence=0)
        fake = FakeLLM([json.dumps(payload)])
        engine = LlamaEngine(llm=fake, model_name='qwen-test')

        result = engine.analyze('You are my soulmate')

        assert result.riskScore == 50
        assert result.rating == 'high'
        assert result.overallConfidence == 0.8
        assert result.source == 'remote'
        assert result.model == 'qwen-test'

    def test_normalizes_empty_flags_to_low_risk(self):
        payload = dict(VALID_PAYLOAD, flags=[], riskScore=90, rating='severe', overallConfidence=0.9)
        fake = FakeLLM([json.dumps(payload)])
        engine = LlamaEngine(llm=fake, model_name='qwen-test')

        result = engine.analyze('Hey, how was your weekend?')

        assert result.riskScore == 0
        assert result.rating == 'low'
        assert result.overallConfidence == 0
        assert result.flags == []

    def test_retries_once_on_unparseable_output(self):
        fake = FakeLLM(['not json', json.dumps(VALID_PAYLOAD)])
        engine = LlamaEngine(llm=fake, model_name='qwen-test')

        result = engine.analyze('You are my soulmate')

        assert result.rating == 'high'
        assert len(fake.calls) == 2
        retry_messages = fake.calls[1]['messages']
        assert retry_messages[-1]['role'] == 'user'
        assert 'JSON' in retry_messages[-1]['content']
        assert fake.calls[1]['temperature'] == 0.0

    def test_retries_once_on_schema_validation_failure(self):
        invalid_schema = dict(VALID_PAYLOAD, rating='extreme')
        fake = FakeLLM([json.dumps(invalid_schema), json.dumps(VALID_PAYLOAD)])
        engine = LlamaEngine(llm=fake, model_name='qwen-test')

        result = engine.analyze('You are my soulmate')

        assert result.rating == 'high'
        assert len(fake.calls) == 2

    def test_raises_after_failed_retry(self):
        fake = FakeLLM(['nope', 'still nope'])
        engine = LlamaEngine(llm=fake, model_name='qwen-test')

        with pytest.raises(RuntimeError):
            engine.analyze('You are my soulmate')
        assert len(fake.calls) == 2
