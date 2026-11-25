from abc import ABC, abstractmethod

from src.infrastructure.models.repair_request_model import RepairRequest


class RepairRequestRepositoryInterface(ABC):
    """Contract for repair-request persistence."""

    @abstractmethod
    def get_by_id(self, request_id: int) -> RepairRequest | None:
        raise NotImplementedError

    @abstractmethod
    def create(self, repair_request: RepairRequest) -> RepairRequest:
        raise NotImplementedError
