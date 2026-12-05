from collections.abc import Callable
from typing import Annotated, cast

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import ValidationError
from sqlmodel import Session

from src.application.dtos.ai_analysis_result import AIAnalysisResult
from src.application.service_interfaces.ai_provider_interface import AIProviderInterface
from src.application.service_interfaces.quotation_service_interface import (
    QuotationServiceInterface,
)
from src.application.service_interfaces.repair_request_service_interface import (
    InactiveServiceError,
    RepairRequestServiceInterface,
    RequestNotFoundError,
    ServiceNotFoundError,
)
from src.application.services.repair_request_service import RepairRequestService
from src.core.auth import require_roles
from src.core.config import get_settings
from src.core.database import get_session, make_session
from src.infrastructure.ai.groq_provider import GroqProvider
from src.infrastructure.models.ai_analysis_model import AIAnalysis
from src.infrastructure.models.quotation_model import Quotation
from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.user_model import User
from src.infrastructure.repositories.ai_analysis_repository import AIAnalysisRepository
from src.infrastructure.repositories.repair_request_repository import (
    RepairRequestRepository,
)
from src.infrastructure.repositories.service_repository import ServiceRepository
from src.representation.controllers.quotation_controller import get_quotation_service
from src.representation.schemas.quotation_schema import QuotationResponse
from src.representation.schemas.repair_request_schema import (
    AIAnalysisResponse,
    RepairRequestCreateRequest,
    RepairRequestDetailResponse,
    RepairRequestResponse,
)

router = APIRouter(prefix="/repair-requests", tags=["repair-requests"])


def get_ai_provider() -> AIProviderInterface:
    settings = get_settings()
    return GroqProvider(
        api_url=settings.ai_api_url,
        api_key=settings.ai_api_key,
        model=settings.ai_model,
        timeout_seconds=settings.ai_timeout_seconds,
        currency=settings.ai_currency,
    )


def get_session_factory() -> Callable[[], Session]:
    return make_session


def get_repair_request_service(
    session: Annotated[Session, Depends(get_session)],
    session_factory: Annotated[Callable[[], Session], Depends(get_session_factory)],
    ai_provider: Annotated[AIProviderInterface, Depends(get_ai_provider)],
) -> RepairRequestService:
    return RepairRequestService(
        RepairRequestRepository(session),
        AIAnalysisRepository(session),
        ServiceRepository(session),
        ai_provider,
        session_factory,
    )


@router.post(
    "", response_model=RepairRequestResponse, status_code=status.HTTP_201_CREATED
)
def submit_request(
    body: RepairRequestCreateRequest,
    background_tasks: BackgroundTasks,
    current_user: Annotated[User, Depends(require_roles("customer"))],
    service: Annotated[
        RepairRequestServiceInterface, Depends(get_repair_request_service)
    ],
) -> RepairRequestResponse:
    try:
        submitted = service.submit_request(
            customer_id=cast(int, current_user.id),
            service_id=body.service_id,
            device_type=body.device_type,
            device_brand=body.device_brand,
            device_model=body.device_model,
            problem_description=body.problem_description,
        )
    except ServiceNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Service not found"
        ) from None
    except InactiveServiceError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Service is inactive"
        ) from None

    background_tasks.add_task(service.run_ai_analysis, cast(int, submitted.analysis.id))
    return _request_response(submitted.request, submitted.analysis)


@router.get("/{request_id}", response_model=RepairRequestDetailResponse)
def get_request_detail(
    request_id: int,
    current_user: Annotated[User, Depends(require_roles("customer", "admin"))],
    service: Annotated[
        RepairRequestServiceInterface, Depends(get_repair_request_service)
    ],
    quotation_service: Annotated[
        QuotationServiceInterface, Depends(get_quotation_service)
    ],
) -> RepairRequestDetailResponse:
    try:
        request, analysis = service.get_request_detail(request_id, current_user)
    except RequestNotFoundError:
        raise HTTPException(status_code=404, detail="Not found") from None

    quotations = quotation_service.list_for_request(request_id, current_user)
    status_history = quotation_service.list_status_history(request_id, current_user)
    base = _request_response(request, analysis).model_dump()
    base.update(
        device_type=request.device_type,
        device_brand=request.device_brand,
        device_model=request.device_model,
        problem_description=request.problem_description,
        ai_analysis=_ai_analysis_response(analysis),
        quotations=[_quotation_response(quotation) for quotation in quotations],
        status_history=status_history,
    )
    return RepairRequestDetailResponse(**base)


def _quotation_response(quotation: Quotation) -> QuotationResponse:
    return QuotationResponse(
        id=cast(int, quotation.id),
        repair_request_id=quotation.repair_request_id,
        issued_by_id=quotation.issued_by_id,
        revision_no=quotation.revision_no,
        diagnosis=quotation.diagnosis,
        estimated_cost=quotation.amount,
        notes=quotation.notes,
        decision=quotation.decision,
        quotation_date=quotation.quotation_date,
        decided_by_id=quotation.decided_by_id,
        decided_at=quotation.decided_at,
    )


def _ai_analysis_response(analysis: AIAnalysis | None) -> AIAnalysisResponse | None:
    if analysis is None:
        return None
    suggestion: AIAnalysisResult | None = None
    if analysis.suggestion:
        try:
            suggestion = AIAnalysisResult.model_validate_json(analysis.suggestion)
        except ValidationError:
            suggestion = None
    return AIAnalysisResponse(
        analysis_status=analysis.analysis_status, suggestion=suggestion
    )


def _request_response(
    request: RepairRequest, analysis: AIAnalysis | None
) -> RepairRequestResponse:
    return RepairRequestResponse(
        id=cast(int, request.id),
        reference_number=cast(str, request.reference_number),
        service_id=request.service_id,
        current_status=request.current_status,
        created_at=request.created_at,
        ai_analysis_status=analysis.analysis_status if analysis else "pending",
    )
