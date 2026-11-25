from abc import ABC, abstractmethod


class AIProviderError(Exception):
    """Raised when an AI provider cannot produce an assessment."""


class AIProviderInterface(ABC):
    """Contract for a customer-facing AI problem-analysis provider."""

    @abstractmethod
    def analyze(self, prompt: str) -> str:
        """Return a JSON assessment matching the FixFlow AI response schema."""
        raise NotImplementedError
