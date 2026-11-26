from datetime import UTC, datetime
from decimal import Decimal
from typing import cast

from sqlalchemy.exc import IntegrityError

from src.application.dtos.quotation_dtos import QuotationResult
from src.application.service_interfaces.quotation_service_interface import (
    ActiveQuotationExistsError,
    InvalidQuotationDataError,
    InvalidStatusTransitionError,
    QuotationAlreadyDecidedError,
    QuotationNotFoundError,
    QuotationServiceInterface,
    RequestNotFoundError,
)
from src.infrastructure.models.quotation_model import Quotation
from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.status_history_model import StatusHistory
from src.infrastructure.models.user_model import User
from src.infrastructure.repository_interfaces.quotation_repository_interface import (
    QuotationRepositoryInterface,
)
from src.infrastructure.repository_interfaces.repair_request_repository_interface import (
    RepairRequestRepositoryInterface,
)
from src.infrastructure.repository_interfaces.status_history_repository_interface import (
    StatusHistoryRepositoryInterface,
)
from src.infrastructure.repository_interfaces.unit_of_work_interface import (
    UnitOfWorkInterface,
)

_QUOTABLE_STATUSES = {"received", "diagnosis", "quotation_rejected"}
_DECISIONS = {"approved", "rejected"}


class QuotationService(QuotationServiceInterface):
    def __init__(
        self,
        requests: RepairRequestRepositoryInterface,
        quotations: QuotationRepositoryInterface,
        histories: StatusHistoryRepositoryInterface,
        unit_of_work: UnitOfWorkInterface,
    ) -> None:
        self._requests = requests
        self._quotations = quotations
        self._histories = histories
        self._unit_of_work = unit_of_work

    def start_diagnosis(self, request_id: int, actor_id: int) -> RepairRequest:
        request = self._get_request(request_id)
        if request.current_status != "received":
            raise InvalidStatusTransitionError

        try:
            self._requests.update_status(
                request, "diagnosis", actor_id, "Diagnosis started"
            )
            self._unit_of_work.commit()
        except Exception:
            self._unit_of_work.rollback()
            raise
        return request

    def issue_quotation(
        self,
        request_id: int,
        issued_by_id: int,
        diagnosis: str,
        amount: Decimal,
        notes: str | None,
    ) -> QuotationResult:
        cleaned_diagnosis = diagnosis.strip()
        if not cleaned_diagnosis:
            raise InvalidQuotationDataError("diagnosis must not be blank")
        if amount < 0:
            raise InvalidQuotationDataError("estimated_cost must be >= 0")

        request = self._get_request(request_id)
        if self._quotations.get_active_by_request(request_id) is not None:
            raise ActiveQuotationExistsError
        if request.current_status not in _QUOTABLE_STATUSES:
            raise InvalidStatusTransitionError

        revision_no = self._quotations.get_latest_revision(request_id) + 1
        quotation = Quotation(
            repair_request_id=request_id,
            issued_by_id=issued_by_id,
            revision_no=revision_no,
            diagnosis=cleaned_diagnosis,
            amount=amount,
            notes=notes.strip() if notes else None,
            decision="pending",
        )

        try:
            self._quotations.add(quotation)
            for old_status, new_status in self._quotation_transitions(
                request.current_status
            ):
                remarks = (
                    f"Quotation revision {revision_no} issued"
                    if new_status == "awaiting_quote_approval"
                    else f"Diagnosis started for quotation revision {revision_no}"
                )
                self._requests.update_status(request, new_status, issued_by_id, remarks)
            self._unit_of_work.commit()
        except IntegrityError:
            self._unit_of_work.rollback()
            raise ActiveQuotationExistsError from None
        except Exception:
            self._unit_of_work.rollback()
            raise

        return QuotationResult(quotation, request.current_status)

    def decide_quotation(
        self, quotation_id: int, decision: str, decided_by: User
    ) -> QuotationResult:
        if decision not in _DECISIONS:
            raise InvalidQuotationDataError("decision must be approved or rejected")

        quotation = self._quotations.get_by_id(quotation_id)
        if quotation is None:
            raise QuotationNotFoundError
        request = self._requests.get_by_id(quotation.repair_request_id)
        if request is None:
            raise QuotationNotFoundError
        if decided_by.role == "customer" and request.customer_id != decided_by.id:
            raise QuotationNotFoundError
        if quotation.decision != "pending":
            raise QuotationAlreadyDecidedError

        quotation.decision = decision
        quotation.decided_by_id = cast(int, decided_by.id)
        quotation.decided_at = datetime.now(UTC)
        new_status = (
            "quotation_approved" if decision == "approved" else "quotation_rejected"
        )

        try:
            self._quotations.update(quotation)
            self._requests.update_status(
                request,
                new_status,
                cast(int, decided_by.id),
                f"Quotation {decision}",
            )
            self._unit_of_work.commit()
        except Exception:
            self._unit_of_work.rollback()
            raise

        return QuotationResult(quotation, new_status)

    def list_for_request(self, request_id: int, viewer: User) -> list[Quotation]:
        self._get_visible_request(request_id, viewer)
        return self._quotations.list_by_request(request_id)

    def list_status_history(self, request_id: int, viewer: User) -> list[StatusHistory]:
        self._get_visible_request(request_id, viewer)
        return self._histories.list_by_request(request_id)

    def _get_request(self, request_id: int) -> RepairRequest:
        request = self._requests.get_by_id(request_id)
        if request is None:
            raise RequestNotFoundError
        return request

    def _get_visible_request(self, request_id: int, viewer: User) -> RepairRequest:
        request = self._get_request(request_id)
        if viewer.role == "customer" and request.customer_id != viewer.id:
            raise RequestNotFoundError
        return request

    @staticmethod
    def _quotation_transitions(current_status: str) -> list[tuple[str, str]]:
        if current_status == "received":
            return [
                ("received", "diagnosis"),
                ("diagnosis", "awaiting_quote_approval"),
            ]
        return [(current_status, "awaiting_quote_approval")]
