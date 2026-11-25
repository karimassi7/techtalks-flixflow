from abc import ABC, abstractmethod


class AIProviderError(Exception):
    """Raised when an AI provider cannot produce a suggestion."""


class AIProviderInterface(ABC):
    """Contract for an advisory AI problem-analysis provider."""

    @abstractmethod
    def analyze(self, prompt: str) -> str:
        """Return a short advisory suggestion for the given prompt."""
        raise NotImplementedError
