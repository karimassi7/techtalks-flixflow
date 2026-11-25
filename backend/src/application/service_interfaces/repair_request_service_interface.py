from abc import ABC, abstractmethod

from src.application.dtos.repair_request_dtos import SubmittedRequest
from src.infrastructure.models.ai_analysis_model import AIAnalysis
from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.user_model import User


class ServiceNotFoundError(Exception):
    pass


class InactiveServiceError(Exception):
    pass


class RequestNotFoundError(Exception):
    pass


class RepairRequestServiceInterface(ABC):
    """Contract for repair-request submission, viewing, and AI analysis."""

    @abstractmethod
    def submit_request(
        self,
        *,
        customer_id: int,
        service_id: int,
        device_type: str,
        device_brand: str,
        device_model: str,
        problem_description: str,
    ) -> SubmittedRequest:
        raise NotImplementedError

    @abstractmethod
    def get_request_detail(
        self, request_id: int, viewer: User
    ) -> tuple[RepairRequest, AIAnalysis | None]:
        raise NotImplementedError

    @abstractmethod
    def run_ai_analysis(self, analysis_id: int) -> None:
        """Best-effort analysis; never propagates provider failures."""
        raise NotImplementedError
