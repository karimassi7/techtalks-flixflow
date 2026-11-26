from abc import ABC, abstractmethod

from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.user_model import User


class AdminServiceInterface(ABC):
    """Contract for admin-only paginated views."""

    @abstractmethod
    def list_repair_requests(
        self, page: int, page_size: int, status: str | None
    ) -> tuple[list[tuple[RepairRequest, User]], int]:
        raise NotImplementedError

    @abstractmethod
    def list_customers(self, page: int, page_size: int) -> tuple[list[User], int]:
        raise NotImplementedError
