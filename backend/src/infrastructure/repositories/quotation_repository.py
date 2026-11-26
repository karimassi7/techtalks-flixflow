from sqlmodel import Session, func, select

from src.infrastructure.models.quotation_model import Quotation
from src.infrastructure.repository_interfaces.quotation_repository_interface import (
    QuotationRepositoryInterface,
)

_ACTIVE_DECISIONS = ("pending", "approved")


class QuotationRepository(QuotationRepositoryInterface):
    """Quotation persistence. Writes are flushed; services own the transaction."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def get_by_id(self, quotation_id: int) -> Quotation | None:
        return self._session.get(Quotation, quotation_id)

    def list_by_request(self, request_id: int) -> list[Quotation]:
        statement = (
            select(Quotation)
            .where(Quotation.repair_request_id == request_id)
            .order_by(Quotation.revision_no)
        )
        return list(self._session.exec(statement).all())

    def get_active_by_request(self, request_id: int) -> Quotation | None:
        statement = (
            select(Quotation)
            .where(
                Quotation.repair_request_id == request_id,
                Quotation.decision.in_(_ACTIVE_DECISIONS),
            )
            .order_by(Quotation.revision_no.desc())
        )
        return self._session.exec(statement).first()

    def get_latest_revision(self, request_id: int) -> int:
        statement = select(func.coalesce(func.max(Quotation.revision_no), 0)).where(
            Quotation.repair_request_id == request_id
        )
        return int(self._session.exec(statement).one())

    def add(self, quotation: Quotation) -> Quotation:
        self._session.add(quotation)
        self._session.flush()
        return quotation

    def update(self, quotation: Quotation) -> Quotation:
        self._session.add(quotation)
        self._session.flush()
        return quotation
