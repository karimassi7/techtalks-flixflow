from datetime import UTC, datetime

from sqlalchemy import (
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
    old_status: str = Field(sa_column=Column(String(100), nullable=False))
    new_status: str = Field(sa_column=Column(String(100), nullable=False))
    changed_at: datetime = Field(
        default_factory=lambda: datetime.now(UTC),
        sa_column=Column(
            DateTime(timezone=True),
            nullable=False,
            server_default=text("CURRENT_TIMESTAMP"),
        ),
    )
    remarks: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
