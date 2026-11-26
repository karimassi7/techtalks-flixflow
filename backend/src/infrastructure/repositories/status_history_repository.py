from sqlmodel import Session, select

from src.infrastructure.models.status_history_model import StatusHistory
from src.infrastructure.repository_interfaces.status_history_repository_interface import (
    StatusHistoryRepositoryInterface,
)


class StatusHistoryRepository(StatusHistoryRepositoryInterface):
    """Append-only status history persistence."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def add(self, entry: StatusHistory) -> StatusHistory:
        self._session.add(entry)
        self._session.flush()
        return entry

    def list_by_request(self, request_id: int) -> list[StatusHistory]:
        statement = (
            select(StatusHistory)
            .where(StatusHistory.repair_request_id == request_id)
            .order_by(StatusHistory.changed_at, StatusHistory.id)
        )
        return list(self._session.exec(statement).all())
