from typing import Annotated, cast

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session

from src.application.service_interfaces.status_service_interface import (
    StatusRequestNotFoundError,
    StatusServiceInterface,
)
from src.application.services.status_service import StatusService
from src.core.auth import require_roles
from src.core.database import get_session
from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.status_history_model import StatusHistory
from src.infrastructure.models.user_model import User
from src.infrastructure.repositories.repair_request_repository import (
    RepairRequestRepository,
)
from src.infrastructure.repositories.status_history_repository import (
    StatusHistoryRepository,
)
from src.infrastructure.repositories.unit_of_work import SQLModelUnitOfWork
from src.representation.schemas.status_schema import (
    StatusEntryResponse,
    StatusTrackingResponse,
    StatusUpdateRequest,
)

router = APIRouter(tags=["status-tracking"])


def get_status_service(
    session: Annotated[Session, Depends(get_session)],
) -> StatusService:
    return StatusService(
        RepairRequestRepository(session),
        StatusHistoryRepository(session),
        SQLModelUnitOfWork(session),
    )


@router.get(
    "/repair-requests/track/{reference_number}",
    response_model=StatusTrackingResponse,
)
def track_status(
    reference_number: str,
    service: Annotated[StatusServiceInterface, Depends(get_status_service)],
) -> StatusTrackingResponse:
    try:
        request, histories = service.track_by_reference(reference_number)
    except StatusRequestNotFoundError:
        raise HTTPException(status_code=404, detail="Not found") from None
    return _tracking_response(request, histories)


@router.post(
    "/repair-requests/{request_id}/status",
    response_model=StatusTrackingResponse,
)
def post_status(
    request_id: int,
    body: StatusUpdateRequest,
    current_user: Annotated[User, Depends(require_roles("admin"))],
    service: Annotated[StatusServiceInterface, Depends(get_status_service)],
) -> StatusTrackingResponse:
    try:
        request, histories = service.post_status(
            request_id, cast(int, current_user.id), body.status, body.note
        )
    except StatusRequestNotFoundError:
        raise HTTPException(status_code=404, detail="Not found") from None
    return _tracking_response(request, histories)


def _tracking_response(
    request: RepairRequest, histories: list[StatusHistory]
) -> StatusTrackingResponse:
    return StatusTrackingResponse(
        reference_number=cast(str, request.reference_number),
        current_status=request.current_status,
        status_updated_at=request.status_updated_at,
        device_type=request.device_type,
        device_brand=request.device_brand,
        device_model=request.device_model,
        statuses=[
            StatusEntryResponse(
                status=entry.new_status,
                note=entry.remarks,
                changed_at=entry.changed_at,
            )
            for entry in histories
        ],
    )
