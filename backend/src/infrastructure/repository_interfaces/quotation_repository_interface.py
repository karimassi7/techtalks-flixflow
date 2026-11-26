from abc import ABC, abstractmethod

from src.infrastructure.models.quotation_model import Quotation


class QuotationRepositoryInterface(ABC):
    """Contract for quotation persistence."""

    @abstractmethod
    def get_by_id(self, quotation_id: int) -> Quotation | None:
        raise NotImplementedError

    @abstractmethod
    def list_by_request(self, request_id: int) -> list[Quotation]:
        raise NotImplementedError

    @abstractmethod
    def get_active_by_request(self, request_id: int) -> Quotation | None:
        raise NotImplementedError

    @abstractmethod
    def get_latest_revision(self, request_id: int) -> int:
        raise NotImplementedError

    @abstractmethod
    def add(self, quotation: Quotation) -> Quotation:
        raise NotImplementedError

    @abstractmethod
    def update(self, quotation: Quotation) -> Quotation:
        raise NotImplementedError
