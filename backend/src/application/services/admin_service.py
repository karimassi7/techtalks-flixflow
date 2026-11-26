from src.application.service_interfaces.admin_service_interface import (
    AdminServiceInterface,
)
from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.user_model import User
from src.infrastructure.repository_interfaces.repair_request_repository_interface import (
    RepairRequestRepositoryInterface,
)
from src.infrastructure.repository_interfaces.user_repository_interface import (
    UserRepositoryInterface,
)


class AdminService(AdminServiceInterface):
    def __init__(
        self,
        requests: RepairRequestRepositoryInterface,
        users: UserRepositoryInterface,
    ) -> None:
        self._requests = requests
        self._users = users

    def list_repair_requests(
        self, page: int, page_size: int, status: str | None
    ) -> tuple[list[tuple[RepairRequest, User]], int]:
        return self._requests.list_admin(page, page_size, status)

    def list_customers(self, page: int, page_size: int) -> tuple[list[User], int]:
        return self._users.list_customers(page, page_size)
