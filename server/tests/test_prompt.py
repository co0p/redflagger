import pytest

from adapters.prompt import build_messages, extract_json_object
from domain.schemas import CATEGORIES


NEW_CATEGORIES = (
    'stonewalling-breadcrumbing',
    'scorekeeping-conditional-warmth',
    'future-faking',
    'victimhood',
    'urgency-manufacturing',
    'hostility-dominance',
    'emotional-volatility',
    'self-centeredness',
    'impulsivity',
)


def test_system_prompt_covers_every_category_and_contract_fields():
    system = build_messages('hello there', 'test-model')[0]['content']

    for category in CATEGORIES:
        assert category in system
    for category in NEW_CATEGORIES:
        assert category in system
    for rating in ('low', 'moderate', 'high', 'severe'):
        assert rating in system
    for field in (
        'riskScore',
        'overallConfidence',
        'flags',
        'category',
        'severity',
        'confidence',
        'snippet',
        'explanation',
        'source',
        'model',
    ):
        assert field in system
    assert 'test-model' in system
    assert 'JSON' in system
    assert '<<MODEL>>' not in system


def test_build_messages_includes_system_prompt_and_user_text():
    messages = build_messages("You're my soulmate", 'qwen-test')

    assert [message['role'] for message in messages] == ['system', 'user']
    assert "You're my soulmate" in messages[1]['content']
    assert 'qwen-test' in messages[0]['content']


def test_extract_json_object_accepts_plain_fenced_and_chatty_output():
    assert extract_json_object('{"riskScore": 0}') == {'riskScore': 0}

    fenced = '```json\n{"riskScore": 0, "flags": []}\n```'
    assert extract_json_object(fenced) == {'riskScore': 0, 'flags': []}

    chatty = 'Sure! Here is the JSON:\n{"riskScore": 1}\nHope that helps.'
    assert extract_json_object(chatty) == {'riskScore': 1}


def test_extract_json_object_raises_on_unparseable_output():
    with pytest.raises(ValueError):
        extract_json_object('not json at all')
