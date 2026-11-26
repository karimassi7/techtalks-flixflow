from typing import cast

from src.application.service_interfaces.status_service_interface import (
    StatusRequestNotFoundError,
    StatusServiceInterface,
)
from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.status_history_model import StatusHistory
from src.infrastructure.repository_interfaces.repair_request_repository_interface import (
    RepairRequestRepositoryInterface,
)
from src.infrastructure.repository_interfaces.status_history_repository_interface import (
    StatusHistoryRepositoryInterface,
)
from src.infrastructure.repository_interfaces.unit_of_work_interface import (
    UnitOfWorkInterface,
)


class StatusService(StatusServiceInterface):
    """Flexible, append-only repair status updates and tracking."""

    def __init__(
        self,
        requests: RepairRequestRepositoryInterface,
        histories: StatusHistoryRepositoryInterface,
        unit_of_work: UnitOfWorkInterface,
    ) -> None:
        self._requests = requests
        self._histories = histories
        self._unit_of_work = unit_of_work

    def post_status(
        self,
        request_id: int,
        changed_by_id: int,
        status: str,
        note: str | None,
    ) -> tuple[RepairRequest, list[StatusHistory]]:
        request = self._requests.get_by_id(request_id)
        if request is None:
            raise StatusRequestNotFoundError

        try:
            self._requests.update_status(request, status, changed_by_id, note)
            self._unit_of_work.commit()
        except Exception:
            self._unit_of_work.rollback()
            raise

        return request, self._histories.list_by_request(cast(int, request.id))

    def track_by_reference(
        self, reference_number: str
    ) -> tuple[RepairRequest, list[StatusHistory]]:
        request = self._requests.get_by_reference_number(
            reference_number.strip().upper()
        )
        if request is None:
            raise StatusRequestNotFoundError
        return request, self._histories.list_by_request(cast(int, request.id))
