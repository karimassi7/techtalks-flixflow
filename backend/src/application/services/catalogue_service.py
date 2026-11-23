from decimal import Decimal
from typing import cast

from src.application.service_interfaces.catalogue_service_interface import (
    CatalogueServiceInterface,
)
from src.infrastructure.models.service_model import Service
from src.infrastructure.repository_interfaces.service_repository_interface import (
    ServiceRepositoryInterface,
)

_PRICE_TYPES = {"fixed", "starting", "requires_diagnosis"}
_PRICED_PRICE_TYPES = {"fixed", "starting"}
_UPDATABLE_FIELDS = {
    "name",
    "category",
    "description",
    "price_type",
    "price",
    "is_active",
}
_NON_NULL_FIELDS = {"name", "category", "price_type", "is_active"}


class ServiceNotFoundError(Exception):
    pass


class InvalidServiceDataError(Exception):
    pass


class CatalogueService(CatalogueServiceInterface):
    def __init__(self, services: ServiceRepositoryInterface) -> None:
        self._services = services

    def list_active_services(self) -> list[Service]:
        return self._services.list_active()

    def create_service(
        self,
        *,
        name: str,
        category: str,
        description: str | None,
        price_type: str,
        price: Decimal | None,
    ) -> Service:
        self._validate_pricing(price_type, price)
        service = Service(
            name=name.strip(),
            category=category.strip(),
            description=description,
            price_type=price_type,
            price=price,
            is_active=True,
        )
        return self._services.create(service)

    def update_service(self, service_id: int, changes: dict[str, object]) -> Service:
        service = self._services.get_by_id(service_id)
        if service is None:
            raise ServiceNotFoundError

        unknown_fields = set(changes) - _UPDATABLE_FIELDS
        if unknown_fields:
            raise InvalidServiceDataError(
                f"Unsupported field(s): {', '.join(sorted(unknown_fields))}"
            )

        null_fields = sorted(
            field
            for field in _NON_NULL_FIELDS
            if field in changes and changes[field] is None
        )
        if null_fields:
            raise InvalidServiceDataError(
                f"Field(s) cannot be null: {', '.join(null_fields)}"
            )

        effective_price_type = cast(str, changes.get("price_type", service.price_type))
        effective_price = cast(Decimal | None, changes.get("price", service.price))
        self._validate_pricing(effective_price_type, effective_price)

        for field, value in changes.items():
            setattr(service, field, value)
        return self._services.update(service)

    @staticmethod
    def _validate_pricing(price_type: str, price: Decimal | None) -> None:
        if price_type not in _PRICE_TYPES:
            raise InvalidServiceDataError(
                "price_type must be one of: fixed, starting, requires_diagnosis"
            )
        if price_type in _PRICED_PRICE_TYPES:
            if price is None:
                raise InvalidServiceDataError(
                    f"price is required when price_type is '{price_type}'"
                )
            if price < 0:
                raise InvalidServiceDataError(
                    "price must be greater than or equal to zero"
                )
            return
        if price is not None:
            raise InvalidServiceDataError(
                "price must be omitted when price_type is 'requires_diagnosis'"
            )
