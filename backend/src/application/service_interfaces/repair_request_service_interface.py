from abc import ABC, abstractmethod

from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.status_history_model import StatusHistory
from src.infrastructure.models.user_model import User


class RepairRequestServiceInterface(ABC):
    """Contract for the repair request service."""

    @abstractmethod
    def create_request(
        self,
        *,
        customer_id: int,
        service_id: int,
        device_type: str,
        device_brand: str,
        device_model: str,
        problem_description: str,
    ) -> RepairRequest:
        raise NotImplementedError

    @abstractmethod
    def get_request(
        self, repair_request_id: int, current_user: User
    ) -> tuple[RepairRequest, list[StatusHistory]]:
        raise NotImplementedError

    @abstractmethod
    def list_requests(
        self, *, status: str | None, limit: int, offset: int
    ) -> list[RepairRequest]:
        raise NotImplementedError
