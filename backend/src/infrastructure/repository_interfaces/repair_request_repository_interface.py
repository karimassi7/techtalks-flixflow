from abc import ABC, abstractmethod

from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.user_model import User


class RepairRequestRepositoryInterface(ABC):
    """Contract for repair-request persistence."""

    @abstractmethod
    def get_by_id(self, request_id: int) -> RepairRequest | None:
        raise NotImplementedError

    @abstractmethod
    def get_by_reference_number(self, reference_number: str) -> RepairRequest | None:
        raise NotImplementedError

    @abstractmethod
    def create(self, repair_request: RepairRequest) -> RepairRequest:
        raise NotImplementedError

    @abstractmethod
    def list_admin(
        self, page: int, page_size: int, status: str | None
    ) -> tuple[list[tuple[RepairRequest, User]], int]:
        raise NotImplementedError

    @abstractmethod
    def update_status(
        self,
        repair_request: RepairRequest,
        new_status: str,
        changed_by_id: int,
        remarks: str | None,
    ) -> RepairRequest:
        raise NotImplementedError
