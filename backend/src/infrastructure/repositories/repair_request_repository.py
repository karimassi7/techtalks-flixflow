from sqlmodel import Session

from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.repository_interfaces.repair_request_repository_interface import (
    RepairRequestRepositoryInterface,
)


class RepairRequestRepository(RepairRequestRepositoryInterface):
    def __init__(self, session: Session):
        self._session = session

    def get_by_id(self, request_id: int) -> RepairRequest | None:
        return self._session.get(RepairRequest, request_id)

    def create(self, repair_request: RepairRequest) -> RepairRequest:
        self._session.add(repair_request)
        self._session.commit()
        self._session.refresh(repair_request)
        return repair_request
