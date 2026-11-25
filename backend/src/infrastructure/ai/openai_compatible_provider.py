import httpx

from src.application.service_interfaces.ai_provider_interface import (
    AIProviderError,
    AIProviderInterface,
)

_SYSTEM_PROMPT = (
    "You assist an electronics repair shop. Give one short, practical suggestion "
    "about the likely problem and the first checks a technician should perform. "
    "Reply in plain text, at most 4 sentences. Never state a final diagnosis or "
    "a final repair price."
)


class OpenAICompatibleProvider(AIProviderInterface):
    def __init__(
        self,
        api_url: str,
        api_key: str,
        model: str,
        timeout_seconds: float = 5.0,
    ) -> None:
        self._endpoint = api_url.rstrip("/") + "/chat/completions"
        self._api_key = api_key
        self._model = model
        self._timeout = timeout_seconds

    def analyze(self, prompt: str) -> str:
        if not self._api_key.strip():
            raise AIProviderError("AI provider is not configured")

        try:
            response = httpx.post(
                self._endpoint,
                headers={
                    "Authorization": f"Bearer {self._api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": self._model,
                    "messages": [
                        {"role": "system", "content": _SYSTEM_PROMPT},
                        {"role": "user", "content": prompt},
                    ],
                    "temperature": 0.2,
                },
                timeout=self._timeout,
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
        except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
            raise AIProviderError("AI provider request failed") from exc

        if not isinstance(content, str) or not content.strip():
            raise AIProviderError("AI provider returned an empty suggestion")
        return content.strip()
