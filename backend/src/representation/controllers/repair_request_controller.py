from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import Session

from src.application.services.repair_request_service import (
    RepairRequestNotFoundError,
    RepairRequestService,
    RepairServiceInactiveError,
    RepairServiceNotFoundError,
)
from src.core.auth import get_current_user, require_roles
from src.core.database import get_session
from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.user_model import User
from src.infrastructure.repositories.repair_request_repository import (
    RepairRequestRepository,
)
from src.infrastructure.repositories.service_repository import ServiceRepository
from src.representation.schemas.repair_request_schema import (
    RepairRequestCreateRequest,
    RepairRequestDetailResponse,
    RepairRequestResponse,
    RepairStatus,
    StatusHistoryResponse,
)

router = APIRouter(prefix="/repair-requests", tags=["repair-requests"])


def get_repair_request_service(
    session: Annotated[Session, Depends(get_session)],
) -> RepairRequestService:
    return RepairRequestService(
        RepairRequestRepository(session), ServiceRepository(session)
    )


@router.post(
    "", response_model=RepairRequestResponse, status_code=status.HTTP_201_CREATED
)
def create_repair_request(
    body: RepairRequestCreateRequest,
    current_user: Annotated[User, Depends(require_roles("customer"))],
    service: Annotated[RepairRequestService, Depends(get_repair_request_service)],
) -> RepairRequestResponse:
    if current_user.id is None:
        raise RuntimeError("Authenticated user is missing an id")
    try:
        created = service.create_request(
            customer_id=current_user.id,
            service_id=body.service_id,
            device_type=body.device_type,
            device_brand=body.device_brand,
            device_model=body.device_model,
            problem_description=body.problem_description,
        )
    except RepairServiceNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Service not found"
        ) from None
    except RepairServiceInactiveError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Service is not active"
        ) from None
    return _request_response(created)


@router.get(
    "",
    response_model=list[RepairRequestResponse],
    dependencies=[Depends(require_roles("employee", "admin"))],
)
def list_repair_requests(
    service: Annotated[RepairRequestService, Depends(get_repair_request_service)],
    status_filter: Annotated[RepairStatus | None, Query(alias="status")] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[RepairRequestResponse]:
    items = service.list_requests(status=status_filter, limit=limit, offset=offset)
    return [_request_response(item) for item in items]


@router.get("/{repair_request_id}", response_model=RepairRequestDetailResponse)
def get_repair_request(
    repair_request_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[RepairRequestService, Depends(get_repair_request_service)],
) -> RepairRequestDetailResponse:
    try:
        repair_request, history = service.get_request(repair_request_id, current_user)
    except RepairRequestNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Repair request not found"
        ) from None
    base = _request_response(repair_request)
    return RepairRequestDetailResponse(
        **base.model_dump(),
        status_history=[
            StatusHistoryResponse(
                id=entry.id,  # type: ignore[arg-type]
                old_status=entry.old_status,
                new_status=entry.new_status,
                changed_by_id=entry.changed_by_id,
                changed_at=entry.changed_at,
                remarks=entry.remarks,
            )
            for entry in history
        ],
    )


def _request_response(repair_request: RepairRequest) -> RepairRequestResponse:
    if repair_request.id is None or repair_request.reference_number is None:
        raise RuntimeError("Persisted repair request is missing generated fields")
    return RepairRequestResponse(
        id=repair_request.id,
        reference_number=repair_request.reference_number,
        customer_id=repair_request.customer_id,
        service_id=repair_request.service_id,
        device_type=repair_request.device_type,
        device_brand=repair_request.device_brand,
        device_model=repair_request.device_model,
        problem_description=repair_request.problem_description,
        current_status=repair_request.current_status,
        status_updated_at=repair_request.status_updated_at,
        created_at=repair_request.created_at,
    )
