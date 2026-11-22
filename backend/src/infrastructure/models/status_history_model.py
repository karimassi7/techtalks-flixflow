from datetime import datetime, timezone

from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Integer,
    String,
    Text,
    text,
)
from sqlmodel import Field, SQLModel


class StatusHistory(SQLModel, table=True):
    __tablename__ = "status_history"
    __table_args__ = (
        CheckConstraint("old_status <> new_status", name="status_history_check"),
        CheckConstraint(
            "old_status IN ('received', 'diagnosis', 'awaiting_quote_approval', "
            "'quotation_approved', 'quotation_rejected', 'repairing', 'testing', "
            "'ready_for_pickup', 'delivered')",
            name="status_history_old_status_check",
        ),
        CheckConstraint(
            "new_status IN ('received', 'diagnosis', 'awaiting_quote_approval', "
            "'quotation_approved', 'quotation_rejected', 'repairing', 'testing', "
            "'ready_for_pickup', 'delivered')",
            name="status_history_new_status_check",
        ),
        Index("idx_status_history_request", "repair_request_id", "changed_at"),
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
    changed_by_id: int = Field(
        sa_column=Column(
            Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
        )
    )
    old_status: str = Field(sa_column=Column(String(30), nullable=False))
    new_status: str = Field(sa_column=Column(String(30), nullable=False))
    changed_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column=Column(
            DateTime(timezone=True),
            nullable=False,
            server_default=text("CURRENT_TIMESTAMP"),
        ),
    )
    remarks: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
