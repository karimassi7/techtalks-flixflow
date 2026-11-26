from datetime import UTC, datetime

from sqlalchemy import func
from sqlmodel import Session, select

from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.status_history_model import StatusHistory
from src.infrastructure.models.user_model import User
from src.infrastructure.repository_interfaces.repair_request_repository_interface import (
    RepairRequestRepositoryInterface,
)


class RepairRequestRepository(RepairRequestRepositoryInterface):
    def __init__(self, session: Session) -> None:
        self._session = session

    def get_by_id(self, request_id: int) -> RepairRequest | None:
        return self._session.get(RepairRequest, request_id)

    def get_by_reference_number(self, reference_number: str) -> RepairRequest | None:
        statement = select(RepairRequest).where(
            RepairRequest.reference_number == reference_number
        )
        return self._session.exec(statement).first()

    def create(self, repair_request: RepairRequest) -> RepairRequest:
        self._session.add(repair_request)
        self._session.commit()
        self._session.refresh(repair_request)
        return repair_request

    def list_admin(
        self, page: int, page_size: int, status: str | None
    ) -> tuple[list[tuple[RepairRequest, User]], int]:
        filters = []
        if status is not None:
            filters.append(RepairRequest.current_status == status)

        total_statement = (
            select(func.count()).select_from(RepairRequest).where(*filters)
        )
        total = int(self._session.exec(total_statement).one())

        statement = (
            select(RepairRequest, User)
            .join(User, RepairRequest.customer_id == User.id)
            .where(*filters)
            .order_by(RepairRequest.created_at.desc(), RepairRequest.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        rows = list(self._session.exec(statement).all())
        return rows, total

    def update_status(
        self,
        repair_request: RepairRequest,
        new_status: str,
        changed_by_id: int,
        remarks: str | None,
    ) -> RepairRequest:
        changed_at = datetime.now(UTC)
        old_status = repair_request.current_status
        repair_request.current_status = new_status
        repair_request.status_updated_at = changed_at
        self._session.add(repair_request)
        self._session.add(
            StatusHistory(
                repair_request_id=repair_request.id,  # type: ignore[arg-type]
                changed_by_id=changed_by_id,
                old_status=old_status,
                new_status=new_status,
                changed_at=changed_at,
                remarks=remarks,
            )
        )
        self._session.flush()
        return repair_request
