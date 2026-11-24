from sqlmodel import Session, select

from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.status_history_model import StatusHistory
from src.infrastructure.repository_interfaces.repair_request_repository_interface import (
    RepairRequestRepositoryInterface,
)


class RepairRequestRepository(RepairRequestRepositoryInterface):
    def __init__(self, session: Session):
        self._session = session

    def create(self, repair_request: RepairRequest) -> RepairRequest:
        self._session.add(repair_request)
        self._session.commit()
        self._session.refresh(repair_request)
        return repair_request

    def get_by_id(self, repair_request_id: int) -> RepairRequest | None:
        return self._session.get(RepairRequest, repair_request_id)

    def list_requests(
        self, *, status: str | None, limit: int, offset: int
    ) -> list[RepairRequest]:
        statement = select(RepairRequest)
        if status is not None:
            statement = statement.where(RepairRequest.current_status == status)
        statement = (
            statement.order_by(RepairRequest.created_at.desc(), RepairRequest.id.desc())
            .offset(offset)
            .limit(limit)
        )
        return list(self._session.exec(statement).all())

    def list_status_history(self, repair_request_id: int) -> list[StatusHistory]:
        statement = (
            select(StatusHistory)
            .where(StatusHistory.repair_request_id == repair_request_id)
            .order_by(StatusHistory.changed_at, StatusHistory.id)
        )
        return list(self._session.exec(statement).all())
