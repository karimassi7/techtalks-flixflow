from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session

from src.application.services.catalogue_service import (
    CatalogueService,
    InvalidServiceDataError,
    ServiceNotFoundError,
)
from src.core.auth import require_roles
from src.core.database import get_session
from src.infrastructure.models.service_model import Service
from src.infrastructure.repositories.service_repository import ServiceRepository
from src.representation.schemas.catalogue_schema import (
    ServiceCreateRequest,
    ServiceResponse,
    ServiceUpdateRequest,
)

router = APIRouter(prefix="/services", tags=["services"])


def get_catalogue_service(
    session: Annotated[Session, Depends(get_session)],
) -> CatalogueService:
    return CatalogueService(ServiceRepository(session))


@router.get("", response_model=list[ServiceResponse])
def list_services(
    service: Annotated[CatalogueService, Depends(get_catalogue_service)],
) -> list[ServiceResponse]:
    return [_service_response(item) for item in service.list_active_services()]


@router.post(
    "",
    response_model=ServiceResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_roles("admin"))],
)
def create_service(
    body: ServiceCreateRequest,
    service: Annotated[CatalogueService, Depends(get_catalogue_service)],
) -> ServiceResponse:
    try:
        created = service.create_service(
            name=body.name,
            category=body.category,
            description=body.description,
            price_type=body.price_type,
            price=body.price,
        )
    except InvalidServiceDataError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    return _service_response(created)


@router.patch(
    "/{service_id}",
    response_model=ServiceResponse,
    dependencies=[Depends(require_roles("admin"))],
)
def update_service(
    service_id: int,
    body: ServiceUpdateRequest,
    service: Annotated[CatalogueService, Depends(get_catalogue_service)],
) -> ServiceResponse:
    try:
        updated = service.update_service(
            service_id, body.model_dump(exclude_unset=True)
        )
    except ServiceNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Service not found"
        ) from None
    except InvalidServiceDataError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    return _service_response(updated)


def _service_response(service: Service) -> ServiceResponse:
    if service.id is None:
        raise RuntimeError("Persisted service is missing an id")
    return ServiceResponse(
        id=service.id,
        name=service.name,
        category=service.category,
        description=service.description,
        price_type=service.price_type,
        price=service.price,
        is_active=service.is_active,
    )
