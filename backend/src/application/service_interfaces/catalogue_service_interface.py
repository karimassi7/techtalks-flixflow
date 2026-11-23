from abc import ABC, abstractmethod
from decimal import Decimal

from src.infrastructure.models.service_model import Service


class CatalogueServiceInterface(ABC):
    """Contract for the management catalogue service."""

    @abstractmethod
    def list_active_services(self) -> list[Service]:
        raise NotImplementedError

    @abstractmethod
    def create_service(
        self,
        *,
        name: str,
        category: str,
        description: str | None,
        price_type: str,
        price: Decimal | None,
    ) -> Service:
        raise NotImplementedError

    @abstractmethod
    def update_service(self, service_id: int, changes: dict[str, object]) -> Service:
        raise NotImplementedError
