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


class RepairRequest(SQLModel, table=True):
    __tablename__ = "repair_requests"
    __table_args__ = (
        CheckConstraint(
            "btrim(device_type) <> ''", name="repair_requests_device_type_check"
        ),
        CheckConstraint(
            "btrim(device_brand) <> ''", name="repair_requests_device_brand_check"
        ),
        CheckConstraint(
            "btrim(device_model) <> ''", name="repair_requests_device_model_check"
        ),
        CheckConstraint(
            "char_length(problem_description) BETWEEN 10 AND 1000",
            name="repair_requests_problem_description_check",
        ),
        CheckConstraint(
            "current_status IN ('received', 'diagnosis', 'awaiting_quote_approval', "
            "'quotation_approved', 'quotation_rejected', 'repairing', 'testing', "
            "'ready_for_pickup', 'delivered')",
            name="repair_requests_current_status_check",
        ),
        Index("idx_repair_requests_customer", "customer_id"),
        Index("idx_repair_requests_service", "service_id"),
        Index("idx_repair_requests_status", "current_status", "status_updated_at"),
    )

    id: int | None = Field(
        default=None,
        sa_column=Column(
            Integer, Identity(always=True), primary_key=True, nullable=False
        ),
    )
    reference_number: str | None = Field(
        default=None,
        sa_column=Column(
            String(30),
            nullable=False,
            unique=True,
            server_default=text(
                "'FX-' || to_char(CURRENT_DATE, 'YYYY') || '-' || "
                "lpad(nextval('repair_ref_seq')::text, 4, '0')"
            ),
        ),
    )
    customer_id: int = Field(
        sa_column=Column(
            Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
        )
    )
    service_id: int = Field(
        sa_column=Column(
            Integer, ForeignKey("services.id", ondelete="RESTRICT"), nullable=False
        )
    )
    device_type: str = Field(sa_column=Column(String(50), nullable=False))
    device_brand: str = Field(sa_column=Column(String(100), nullable=False))
    device_model: str = Field(sa_column=Column(String(100), nullable=False))
    problem_description: str = Field(sa_column=Column(Text, nullable=False))
    current_status: str = Field(
        default="received",
        sa_column=Column(String(30), nullable=False, server_default=text("'received'")),
    )
    status_updated_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column=Column(
            DateTime(timezone=True),
            nullable=False,
            server_default=text("CURRENT_TIMESTAMP"),
        ),
    )
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column=Column(
            DateTime(timezone=True),
            nullable=False,
            server_default=text("CURRENT_TIMESTAMP"),
        ),
    )
