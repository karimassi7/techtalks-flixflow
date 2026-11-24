from abc import ABC, abstractmethod

from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.status_history_model import StatusHistory


class RepairRequestRepositoryInterface(ABC):
    """Contract for repair request persistence."""

    @abstractmethod
    def create(self, repair_request: RepairRequest) -> RepairRequest:
        raise NotImplementedError

    @abstractmethod
    def get_by_id(self, repair_request_id: int) -> RepairRequest | None:
        raise NotImplementedError

    @abstractmethod
    def list_requests(
        self, *, status: str | None, limit: int, offset: int
    ) -> list[RepairRequest]:
        raise NotImplementedError

    @abstractmethod
    def list_status_history(self, repair_request_id: int) -> list[StatusHistory]:
        raise NotImplementedError
