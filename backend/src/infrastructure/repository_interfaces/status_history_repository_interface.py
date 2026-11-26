from abc import ABC, abstractmethod

from src.infrastructure.models.status_history_model import StatusHistory


class StatusHistoryRepositoryInterface(ABC):
    """Contract for append-only repair status history."""

    @abstractmethod
    def add(self, entry: StatusHistory) -> StatusHistory:
        raise NotImplementedError

    @abstractmethod
    def list_by_request(self, request_id: int) -> list[StatusHistory]:
        raise NotImplementedError
