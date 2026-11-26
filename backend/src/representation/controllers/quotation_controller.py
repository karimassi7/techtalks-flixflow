from typing import Annotated, cast

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session

from src.application.service_interfaces.quotation_service_interface import (
    ActiveQuotationExistsError,
    InvalidQuotationDataError,
    InvalidStatusTransitionError,
    QuotationAlreadyDecidedError,
    QuotationNotFoundError,
    QuotationServiceInterface,
    RequestNotFoundError,
)
from src.application.services.quotation_service import QuotationService
from src.core.auth import require_roles
from src.core.database import get_session
from src.infrastructure.models.quotation_model import Quotation
from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.user_model import User
from src.infrastructure.repositories.quotation_repository import QuotationRepository
from src.infrastructure.repositories.repair_request_repository import (
    RepairRequestRepository,
)
from src.infrastructure.repositories.status_history_repository import (
    StatusHistoryRepository,
)
from src.infrastructure.repositories.unit_of_work import SQLModelUnitOfWork
from src.representation.schemas.quotation_schema import (
    DiagnosisStartResponse,
    QuotationActionResponse,
    QuotationCreateRequest,
    QuotationDecisionRequest,
)

router = APIRouter(tags=["quotations"])


def get_quotation_service(
    session: Annotated[Session, Depends(get_session)],
) -> QuotationService:
    return QuotationService(
        RepairRequestRepository(session),
        QuotationRepository(session),
        StatusHistoryRepository(session),
        SQLModelUnitOfWork(session),
    )


@router.post(
    "/repair-requests/{request_id}/diagnosis",
    response_model=DiagnosisStartResponse,
)
def start_diagnosis(
    request_id: int,
    current_user: Annotated[User, Depends(require_roles("admin"))],
    service: Annotated[QuotationServiceInterface, Depends(get_quotation_service)],
) -> DiagnosisStartResponse:
    try:
        request = service.start_diagnosis(request_id, cast(int, current_user.id))
    except RequestNotFoundError:
        raise HTTPException(status_code=404, detail="Not found") from None
    except InvalidStatusTransitionError:
        raise HTTPException(
            status_code=409, detail="Invalid status transition"
        ) from None
    return _diagnosis_start_response(request)


@router.post(
    "/repair-requests/{request_id}/quotation",
    response_model=QuotationActionResponse,
    status_code=status.HTTP_201_CREATED,
)
def issue_quotation(
    request_id: int,
    body: QuotationCreateRequest,
    current_user: Annotated[User, Depends(require_roles("admin"))],
    service: Annotated[QuotationServiceInterface, Depends(get_quotation_service)],
) -> QuotationActionResponse:
    try:
        result = service.issue_quotation(
            request_id,
            cast(int, current_user.id),
            body.diagnosis,
            body.estimated_cost,
            body.notes,
        )
    except RequestNotFoundError:
        raise HTTPException(status_code=404, detail="Not found") from None
    except InvalidStatusTransitionError:
        raise HTTPException(
            status_code=409, detail="Invalid status transition"
        ) from None
    except ActiveQuotationExistsError:
        raise HTTPException(
            status_code=409, detail="An active quotation already exists"
        ) from None
    except InvalidQuotationDataError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    return _quotation_response(result.quotation, result.current_status)


@router.post(
    "/quotations/{quotation_id}/decision",
    response_model=QuotationActionResponse,
)
def decide_quotation(
    quotation_id: int,
    body: QuotationDecisionRequest,
    current_user: Annotated[User, Depends(require_roles("admin", "customer"))],
    service: Annotated[QuotationServiceInterface, Depends(get_quotation_service)],
) -> QuotationActionResponse:
    try:
        result = service.decide_quotation(quotation_id, body.decision, current_user)
    except QuotationNotFoundError:
        raise HTTPException(status_code=404, detail="Not found") from None
    except QuotationAlreadyDecidedError:
        raise HTTPException(
            status_code=409, detail="Quotation has already been decided"
        ) from None
    except InvalidQuotationDataError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    return _quotation_response(result.quotation, result.current_status)


def _quotation_response(
    quotation: Quotation, current_status: str
) -> QuotationActionResponse:
    return QuotationActionResponse(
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
        current_status=current_status,
    )


def _diagnosis_start_response(request: RepairRequest) -> DiagnosisStartResponse:
    return DiagnosisStartResponse(
        id=cast(int, request.id),
        current_status=request.current_status,
        status_updated_at=request.status_updated_at,
    )
