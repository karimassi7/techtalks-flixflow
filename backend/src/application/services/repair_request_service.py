import logging
from collections.abc import Callable
from typing import cast

from sqlmodel import Session

from src.application.dtos.ai_analysis_result import AIAnalysisResult
from src.application.dtos.repair_request_dtos import SubmittedRequest
from src.application.service_interfaces.ai_provider_interface import AIProviderInterface
from src.application.service_interfaces.repair_request_service_interface import (
    InactiveServiceError,
    RepairRequestServiceInterface,
    RequestNotFoundError,
    ServiceNotFoundError,
)
from src.infrastructure.models.ai_analysis_model import AIAnalysis
from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.service_model import Service
from src.infrastructure.models.user_model import User
from src.infrastructure.repositories.ai_analysis_repository import AIAnalysisRepository
from src.infrastructure.repositories.repair_request_repository import (
    RepairRequestRepository,
)
from src.infrastructure.repositories.service_repository import ServiceRepository
from src.infrastructure.repository_interfaces.ai_analysis_repository_interface import (
    AIAnalysisRepositoryInterface,
)
from src.infrastructure.repository_interfaces.repair_request_repository_interface import (
    RepairRequestRepositoryInterface,
)
from src.infrastructure.repository_interfaces.service_repository_interface import (
    ServiceRepositoryInterface,
)

logger = logging.getLogger(__name__)


class RepairRequestService(RepairRequestServiceInterface):
    def __init__(
        self,
        requests: RepairRequestRepositoryInterface,
        analyses: AIAnalysisRepositoryInterface,
        services: ServiceRepositoryInterface,
        ai_provider: AIProviderInterface,
        session_factory: Callable[[], Session],
    ) -> None:
        self._requests = requests
        self._analyses = analyses
        self._services = services
        self._ai_provider = ai_provider
        self._session_factory = session_factory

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
        service = self._services.get_by_id(service_id)
        if service is None:
            raise ServiceNotFoundError
        if not service.is_active:
            raise InactiveServiceError

        created = self._requests.create(
            RepairRequest(
                customer_id=customer_id,
                service_id=service_id,
                device_type=device_type.strip(),
                device_brand=device_brand.strip(),
                device_model=device_model.strip(),
                problem_description=problem_description.strip(),
            )
        )
        analysis = self._analyses.create(
            AIAnalysis(
                repair_request_id=cast(int, created.id), analysis_status="pending"
            )
        )
        return SubmittedRequest(request=created, analysis=analysis)

    def get_request_detail(
        self, request_id: int, viewer: User
    ) -> tuple[RepairRequest, AIAnalysis | None]:
        request = self._requests.get_by_id(request_id)
        if request is None:
            raise RequestNotFoundError
        if viewer.role == "customer" and request.customer_id != viewer.id:
            raise RequestNotFoundError
        return request, self._analyses.get_by_request_id(request_id)

    def run_ai_analysis(self, analysis_id: int) -> None:
        with self._session_factory() as session:
            analyses = AIAnalysisRepository(session)
            analysis = analyses.get_by_id(analysis_id)
            if analysis is None or analysis.analysis_status != "pending":
                return

            request = RepairRequestRepository(session).get_by_id(
                analysis.repair_request_id
            )
            if request is None:
                analysis.analysis_status = "failed"
                analyses.update(analysis)
                return

            service = ServiceRepository(session).get_by_id(request.service_id)
            prompt = self._build_prompt(service, request)
            try:
                raw_suggestion = self._ai_provider.analyze(prompt)
                result = AIAnalysisResult.model_validate_json(raw_suggestion)
            except Exception:
                logger.exception("AI analysis failed for repair request %s", request.id)
                analysis.analysis_status = "failed"
                analysis.suggestion = None
            else:
                analysis.analysis_status = "completed"
                analysis.suggestion = result.model_dump_json()
            analyses.update(analysis)

    @staticmethod
    def _build_prompt(service: Service | None, request: RepairRequest) -> str:
        if service is None:
            service_details = (
                "Service category: not provided\n"
                "Service name: not provided\n"
                "Service description: not provided\n"
                "Service price type: not provided\n"
                "Service listed price: not provided"
            )
        else:
            price = service.price if service.price is not None else "not provided"
            service_details = (
                f"Service category: {service.category}\n"
                f"Service name: {service.name}\n"
                f"Service description: {service.description or 'not provided'}\n"
                f"Service price type: {service.price_type}\n"
                f"Service listed price: {price}"
            )
        return (
            f"{service_details}\n"
            f"Device type: {request.device_type}\n"
            f"Brand: {request.device_brand}\n"
            f"Model: {request.device_model}\n"
            f"Problem description: {request.problem_description}\n"
            "Device images: none provided\n"
            "Repair-duration reference data: none provided"
        )
