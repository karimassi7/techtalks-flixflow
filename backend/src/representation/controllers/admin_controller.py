from typing import Annotated, TypeVar, cast

from fastapi import APIRouter, Depends, Query
from sqlmodel import Session

from src.application.service_interfaces.admin_service_interface import (
    AdminServiceInterface,
)
from src.application.services.admin_service import AdminService
from src.core.auth import require_roles
from src.core.database import get_session
from src.infrastructure.models.user_model import User
from src.infrastructure.repositories.repair_request_repository import (
    RepairRequestRepository,
)
from src.infrastructure.repositories.user_repository import UserRepository
from src.representation.schemas.admin_schema import (
    AdminCustomerResponse,
    AdminRepairRequestResponse,
    CustomerSummary,
    PaginatedResponse,
    RequestStatus,
)

router = APIRouter(tags=["admin"])

T = TypeVar("T")


def get_admin_service(
    session: Annotated[Session, Depends(get_session)],
) -> AdminService:
    return AdminService(RepairRequestRepository(session), UserRepository(session))


@router.get(
    "/repair-requests", response_model=PaginatedResponse[AdminRepairRequestResponse]
)
def list_repair_requests(
    current_user: Annotated[User, Depends(require_roles("admin"))],
    service: Annotated[AdminServiceInterface, Depends(get_admin_service)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    status: Annotated[RequestStatus | None, Query()] = None,
) -> PaginatedResponse[AdminRepairRequestResponse]:
    rows, total = service.list_repair_requests(page, page_size, status)
    items = [
        AdminRepairRequestResponse(
            id=cast(int, request.id),
            reference_number=cast(str, request.reference_number),
            customer=CustomerSummary(
                id=cast(int, customer.id),
                full_name=customer.full_name,
                email=customer.email,
            ),
            service_id=request.service_id,
            device_type=request.device_type,
            device_brand=request.device_brand,
            device_model=request.device_model,
            problem_description=request.problem_description,
            current_status=request.current_status,
            status_updated_at=request.status_updated_at,
            created_at=request.created_at,
        )
        for request, customer in rows
    ]
    return _paginated(items, total, page, page_size)


@router.get("/users/customers", response_model=PaginatedResponse[AdminCustomerResponse])
def list_customers(
    current_user: Annotated[User, Depends(require_roles("admin"))],
    service: Annotated[AdminServiceInterface, Depends(get_admin_service)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> PaginatedResponse[AdminCustomerResponse]:
    users, total = service.list_customers(page, page_size)
    items = [
        AdminCustomerResponse(
            id=cast(int, user.id),
            full_name=user.full_name,
            email=user.email,
            is_active=user.is_active,
            created_at=user.created_at,
        )
        for user in users
    ]
    return _paginated(items, total, page, page_size)


def _paginated(
    items: list[T], total: int, page: int, page_size: int
) -> PaginatedResponse[T]:
    total_pages = (total + page_size - 1) // page_size if total else 0
    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )
