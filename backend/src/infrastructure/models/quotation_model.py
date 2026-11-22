from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    text,
)
from sqlmodel import Field, SQLModel


class Quotation(SQLModel, table=True):
    __tablename__ = "quotations"
    __table_args__ = (
        CheckConstraint("revision_no >= 1", name="quotations_revision_no_check"),
        CheckConstraint("btrim(diagnosis) <> ''", name="quotations_diagnosis_check"),
        CheckConstraint("amount >= 0", name="quotations_amount_check"),
        CheckConstraint(
            "decision IN ('pending', 'approved', 'rejected')",
            name="quotations_decision_check",
        ),
        CheckConstraint(
            "(decision = 'pending' AND decided_by_id IS NULL AND decided_at IS NULL) "
            "OR (decision <> 'pending' AND decided_by_id IS NOT NULL AND decided_at IS NOT NULL)",
            name="quotation_decision_consistency",
        ),
        Index("idx_quotations_request", "repair_request_id"),
        Index(
            "uq_quotations_one_active",
            "repair_request_id",
            unique=True,
            postgresql_where=text("decision IN ('pending', 'approved')"),
        ),
    )

    id: int | None = Field(
        default=None,
        sa_column=Column(
            Integer, Identity(always=True), primary_key=True, nullable=False
        ),
    )
    repair_request_id: int = Field(
        sa_column=Column(
            Integer,
            ForeignKey("repair_requests.id", ondelete="RESTRICT"),
            nullable=False,
        )
    )
    issued_by_id: int = Field(
        sa_column=Column(
            Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
        )
    )
    revision_no: int = Field(sa_column=Column(Integer, nullable=False))
    diagnosis: str = Field(sa_column=Column(Text, nullable=False))
    amount: Decimal = Field(sa_column=Column(Numeric(10, 2), nullable=False))
    notes: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
    decision: str = Field(
        default="pending",
        sa_column=Column(String(20), nullable=False, server_default=text("'pending'")),
    )
    quotation_date: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column=Column(
            DateTime(timezone=True),
            nullable=False,
            server_default=text("CURRENT_TIMESTAMP"),
        ),
    )
    decided_by_id: int | None = Field(
        default=None,
        sa_column=Column(
            Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=True
        ),
    )
    decided_at: datetime | None = Field(
        default=None, sa_column=Column(DateTime(timezone=True), nullable=True)
    )
