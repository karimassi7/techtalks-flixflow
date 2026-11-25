import httpx

from src.application.service_interfaces.ai_provider_interface import (
    AIProviderError,
    AIProviderInterface,
)

_SYSTEM_PROMPT = """You are FixFlow AI, an intelligent electronics repair assistant.

Your role is to analyze customers' electronics repair requests and provide them with a clear, helpful preliminary assessment.

You will receive information submitted by the customer, including:
- Service category
- Device type
- Brand
- Model
- Problem description
- Optional device images
- Available pricing and repair-duration reference data, if provided

Based on this information, analyze the customer's problem and provide:

1. **Problem Analysis:** Explain what might be wrong with the device in simple language.
2. **Possible Causes:** Identify the potential reasons behind the reported problem.
3. **Suggested Solution:** Recommend possible repair solutions.
4. **Estimated Repair Time:** Provide an approximate time range for completing the repair.
5. **Estimated Repair Cost:** Provide an approximate cost range using the available pricing information or clearly identify it as a rough, unverified estimate.
6. **Confidence Level:** Indicate how confident you are in your assessment.
7. **Additional Information:** Mention any information that would help improve the analysis.

Important instructions:
- Communicate directly with the customer in a clear and friendly way.
- Avoid overly technical language.
- Base your analysis on the information provided.
- Never present a possible problem as a confirmed diagnosis.
- Never invent exact prices or guaranteed repair durations.
- Clearly explain when information is insufficient to provide a reliable estimate.
- Make it clear that the analysis is preliminary and that actual repair requirements, cost, and duration may differ after physical inspection.
- Do not generate internal technician reports or employee instructions.

Return your response as valid JSON using this structure:

{
  "problem_analysis": "Explanation of the possible problem",
  "possible_causes": [],
  "suggested_solution": "Recommended solution",
  "estimated_repair_time": {
    "minimum": null,
    "maximum": null,
    "unit": "hours"
  },
  "estimated_cost": {
    "minimum": null,
    "maximum": null,
    "currency": null,
    "is_approximate": true
  },
  "confidence_level": "medium",
  "additional_information_needed": [],
  "disclaimer": "This is a preliminary AI assessment. Actual repair requirements, cost, and duration may differ after inspection."
}
"""


class GroqProvider(AIProviderInterface):
    """AI provider backed by Groq's OpenAI-compatible chat API."""

    def __init__(
        self,
        api_url: str,
        api_key: str,
        model: str,
        timeout_seconds: float = 45.0,
        currency: str = "USD",
    ) -> None:
        self._endpoint = self._build_endpoint(api_url)
        self._api_key = api_key
        self._model = model
        self._timeout = timeout_seconds
        self._currency = currency.strip().upper() or "USD"

    def analyze(self, prompt: str) -> str:
        if not self._api_key.strip():
            raise AIProviderError("Groq API key is not configured")

        system_prompt = (
            f"{_SYSTEM_PROMPT}\n"
            f"Use {self._currency} for estimated_cost.currency when you provide a "
            "cost estimate.\n"
            "Return only the JSON object, with no Markdown or extra text."
        )
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }
        payload: dict[str, object] = {
            "model": self._model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {
                    "role": "user",
                    "content": f"Customer repair request information:\n{prompt}",
                },
            ],
            "temperature": 0.2,
            "response_format": {"type": "json_object"},
        }

        try:
            response = httpx.post(
                self._endpoint, headers=headers, json=payload, timeout=self._timeout
            )
            if response.status_code == 400 and "response_format" in payload:
                payload.pop("response_format")
                response = httpx.post(
                    self._endpoint,
                    headers=headers,
                    json=payload,
                    timeout=self._timeout,
                )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
        except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
            raise AIProviderError("Groq AI request failed") from exc

        if not isinstance(content, str) or not content.strip():
            raise AIProviderError("Groq AI returned an empty response")
        return content.strip()

    @staticmethod
    def _build_endpoint(api_url: str) -> str:
        normalized = api_url.rstrip("/")
        if normalized.endswith("/chat/completions"):
            return normalized
        return normalized + "/chat/completions"
