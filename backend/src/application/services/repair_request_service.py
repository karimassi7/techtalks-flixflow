from src.application.service_interfaces.repair_request_service_interface import (
    RepairRequestServiceInterface,
)
from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.status_history_model import StatusHistory
from src.infrastructure.models.user_model import User
from src.infrastructure.repository_interfaces.repair_request_repository_interface import (
    RepairRequestRepositoryInterface,
)
from src.infrastructure.repository_interfaces.service_repository_interface import (
    ServiceRepositoryInterface,
)

_STAFF_ROLES = {"employee", "admin"}


class RepairServiceNotFoundError(Exception):
    pass


class RepairServiceInactiveError(Exception):
    pass


class RepairRequestNotFoundError(Exception):
    pass


class RepairRequestService(RepairRequestServiceInterface):
    def __init__(
        self,
        repair_requests: RepairRequestRepositoryInterface,
        services: ServiceRepositoryInterface,
    ) -> None:
        self._repair_requests = repair_requests
        self._services = services

    def create_request(
        self,
        *,
        customer_id: int,
        service_id: int,
        device_type: str,
        device_brand: str,
        device_model: str,
        problem_description: str,
    ) -> RepairRequest:
        service = self._services.get_by_id(service_id)
        if service is None:
            raise RepairServiceNotFoundError
        if not service.is_active:
            raise RepairServiceInactiveError
        repair_request = RepairRequest(
            customer_id=customer_id,
            service_id=service_id,
            device_type=device_type.strip(),
            device_brand=device_brand.strip(),
            device_model=device_model.strip(),
            problem_description=problem_description.strip(),
        )
        return self._repair_requests.create(repair_request)

    def get_request(
        self, repair_request_id: int, current_user: User
    ) -> tuple[RepairRequest, list[StatusHistory]]:
        repair_request = self._repair_requests.get_by_id(repair_request_id)
        if repair_request is None:
            raise RepairRequestNotFoundError
        if (
            current_user.role not in _STAFF_ROLES
            and repair_request.customer_id != current_user.id
        ):
            raise RepairRequestNotFoundError
        history = self._repair_requests.list_status_history(repair_request_id)
        return repair_request, history

    def list_requests(
        self, *, status: str | None, limit: int, offset: int
    ) -> list[RepairRequest]:
        return self._repair_requests.list_requests(
            status=status, limit=limit, offset=offset
        )
