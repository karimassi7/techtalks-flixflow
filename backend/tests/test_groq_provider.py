import copy
import json
from typing import Any

import httpx
import pytest

from src.application.service_interfaces.ai_provider_interface import AIProviderError
from src.infrastructure.ai.groq_provider import GroqProvider

_AI_RESPONSE = {
    "problem_analysis": "The screen may be damaged.",
    "possible_causes": ["Damaged display"],
    "suggested_solution": "Inspect the display.",
    "estimated_repair_time": {"minimum": 1, "maximum": 2, "unit": "hours"},
    "estimated_cost": {
        "minimum": 40,
        "maximum": 60,
        "currency": "USD",
        "is_approximate": True,
    },
    "confidence_level": "medium",
    "additional_information_needed": [],
    "disclaimer": "Preliminary assessment only.",
}


class _FakeResponse:
    def __init__(self, payload: dict[str, Any], status_code: int = 200) -> None:
        self._payload = payload
        self.status_code = status_code

    def raise_for_status(self) -> None:
        if self.status_code >= 400:
            raise httpx.HTTPError(f"HTTP {self.status_code}")

    def json(self) -> dict[str, Any]:
        return self._payload


def _completion_response(raw_content: str) -> dict[str, Any]:
    return {"choices": [{"message": {"content": raw_content}}]}


def test_groq_provider_calls_chat_completions_api(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[dict[str, Any]] = []
    raw_response = json.dumps(_AI_RESPONSE)

    def fake_post(
        url: str, *, headers: dict[str, str], json: dict[str, Any], timeout: float
    ) -> _FakeResponse:
        calls.append(
            {
                "url": url,
                "headers": headers,
                "json": copy.deepcopy(json),
                "timeout": timeout,
            }
        )
        return _FakeResponse(_completion_response(raw_response))

    monkeypatch.setattr(httpx, "post", fake_post)
    provider = GroqProvider(
        api_url="https://api.groq.com/openai/v1/",
        api_key="test-key",
        model="openai/gpt-oss-20b",
        timeout_seconds=12.5,
        currency="usd",
    )

    result = provider.analyze("Model: iPhone 13\nProblem: black screen")

    assert result == raw_response
    assert len(calls) == 1
    call = calls[0]
    assert call["url"] == "https://api.groq.com/openai/v1/chat/completions"
    assert call["headers"]["Authorization"] == "Bearer test-key"
    assert call["timeout"] == 12.5

    body = call["json"]
    assert body["model"] == "openai/gpt-oss-20b"
    assert body["temperature"] == 0.2
    assert body["response_format"] == {"type": "json_object"}
    messages = body["messages"]
    assert messages[0]["role"] == "system"
    assert "You are FixFlow AI" in messages[0]["content"]
    assert "Use USD for estimated_cost.currency" in messages[0]["content"]
    assert messages[1]["role"] == "user"
    assert "Model: iPhone 13" in messages[1]["content"]
    assert "black screen" in messages[1]["content"]


def test_groq_provider_requires_api_key() -> None:
    provider = GroqProvider(
        api_url="https://api.groq.com/openai/v1",
        api_key="",
        model="openai/gpt-oss-20b",
    )

    with pytest.raises(AIProviderError, match="API key"):
        provider.analyze("Model: iPhone 13")


def test_groq_provider_retries_without_json_mode_after_400(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[dict[str, Any]] = []
    responses = iter(
        [
            _FakeResponse({}, 400),
            _FakeResponse(_completion_response(json.dumps(_AI_RESPONSE))),
        ]
    )

    def fake_post(
        url: str, *, headers: dict[str, str], json: dict[str, Any], timeout: float
    ) -> _FakeResponse:
        calls.append(copy.deepcopy(json))
        return next(responses)

    monkeypatch.setattr(httpx, "post", fake_post)
    provider = GroqProvider(
        api_url="https://api.groq.com/openai/v1",
        api_key="test-key",
        model="openai/gpt-oss-20b",
    )

    result = provider.analyze("Model: iPhone 13")

    assert result == json.dumps(_AI_RESPONSE)
    assert len(calls) == 2
    assert "response_format" in calls[0]
    assert "response_format" not in calls[1]


def test_groq_provider_rejects_empty_response(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def fake_post(
        url: str, *, headers: dict[str, str], json: dict[str, Any], timeout: float
    ) -> _FakeResponse:
        return _FakeResponse(_completion_response("   "))

    monkeypatch.setattr(httpx, "post", fake_post)
    provider = GroqProvider(
        api_url="https://api.groq.com/openai/v1",
        api_key="test-key",
        model="openai/gpt-oss-20b",
    )

    with pytest.raises(AIProviderError, match="empty response"):
        provider.analyze("Model: iPhone 13")
