from abc import ABC, abstractmethod

from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.status_history_model import StatusHistory


class StatusRequestNotFoundError(Exception):
    """Raised when no repair request matches the supplied id or reference."""


class StatusServiceInterface(ABC):
    """Contract for admin status updates and public status tracking."""

    @abstractmethod
    def post_status(
        self,
        request_id: int,
        changed_by_id: int,
        status: str,
        note: str | None,
    ) -> tuple[RepairRequest, list[StatusHistory]]:
        raise NotImplementedError

    @abstractmethod
    def track_by_reference(
        self, reference_number: str
    ) -> tuple[RepairRequest, list[StatusHistory]]:
        raise NotImplementedError
