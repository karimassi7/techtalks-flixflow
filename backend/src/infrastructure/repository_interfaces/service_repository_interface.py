from abc import ABC, abstractmethod

from src.infrastructure.models.service_model import Service


class ServiceRepositoryInterface(ABC):
    """Contract for service catalogue persistence."""

    @abstractmethod
    def list_active(self) -> list[Service]:
        raise NotImplementedError

    @abstractmethod
    def get_by_id(self, service_id: int) -> Service | None:
        raise NotImplementedError

    @abstractmethod
    def create(self, service: Service) -> Service:
        raise NotImplementedError

    @abstractmethod
    def update(self, service: Service) -> Service:
        raise NotImplementedError
