from abc import ABC, abstractmethod

from src.infrastructure.models.ai_analysis_model import AIAnalysis


class AIAnalysisRepositoryInterface(ABC):
    """Contract for AI-analysis persistence."""

    @abstractmethod
    def get_by_id(self, analysis_id: int) -> AIAnalysis | None:
        raise NotImplementedError

    @abstractmethod
    def get_by_request_id(self, request_id: int) -> AIAnalysis | None:
        raise NotImplementedError

    @abstractmethod
    def create(self, analysis: AIAnalysis) -> AIAnalysis:
        raise NotImplementedError

    @abstractmethod
    def update(self, analysis: AIAnalysis) -> AIAnalysis:
        raise NotImplementedError
