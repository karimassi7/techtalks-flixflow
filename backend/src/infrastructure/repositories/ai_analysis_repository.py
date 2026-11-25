from sqlmodel import Session, select

from src.infrastructure.models.ai_analysis_model import AIAnalysis
from src.infrastructure.repository_interfaces.ai_analysis_repository_interface import (
    AIAnalysisRepositoryInterface,
)


class AIAnalysisRepository(AIAnalysisRepositoryInterface):
    def __init__(self, session: Session):
        self._session = session

    def get_by_id(self, analysis_id: int) -> AIAnalysis | None:
        return self._session.get(AIAnalysis, analysis_id)

    def get_by_request_id(self, request_id: int) -> AIAnalysis | None:
        statement = select(AIAnalysis).where(AIAnalysis.repair_request_id == request_id)
        return self._session.exec(statement).first()

    def create(self, analysis: AIAnalysis) -> AIAnalysis:
        self._session.add(analysis)
        self._session.commit()
        self._session.refresh(analysis)
        return analysis

    def update(self, analysis: AIAnalysis) -> AIAnalysis:
        persisted = self._session.merge(analysis)
        self._session.commit()
        self._session.refresh(persisted)
        return persisted
