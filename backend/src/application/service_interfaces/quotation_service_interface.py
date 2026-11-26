from abc import ABC, abstractmethod
from decimal import Decimal

from src.application.dtos.quotation_dtos import QuotationResult
from src.infrastructure.models.quotation_model import Quotation
from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.status_history_model import StatusHistory
from src.infrastructure.models.user_model import User


class RequestNotFoundError(Exception):
    pass


class InvalidStatusTransitionError(Exception):
    pass


class InvalidQuotationDataError(Exception):
    pass


class ActiveQuotationExistsError(Exception):
    pass


class QuotationNotFoundError(Exception):
    pass


class QuotationAlreadyDecidedError(Exception):
    pass


class QuotationServiceInterface(ABC):
    """Contract for diagnosis, quotation, decision, and status-history workflows."""

    @abstractmethod
    def start_diagnosis(self, request_id: int, actor_id: int) -> RepairRequest:
        raise NotImplementedError

    @abstractmethod
    def issue_quotation(
        self,
        request_id: int,
        issued_by_id: int,
        diagnosis: str,
        amount: Decimal,
        notes: str | None,
    ) -> QuotationResult:
        raise NotImplementedError

    @abstractmethod
    def decide_quotation(
        self, quotation_id: int, decision: str, decided_by: User
    ) -> QuotationResult:
        raise NotImplementedError

    @abstractmethod
    def list_for_request(self, request_id: int, viewer: User) -> list[Quotation]:
        raise NotImplementedError

    @abstractmethod
    def list_status_history(self, request_id: int, viewer: User) -> list[StatusHistory]:
        raise NotImplementedError
