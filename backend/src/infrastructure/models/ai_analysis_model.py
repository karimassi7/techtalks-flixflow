from datetime import datetime, timezone

from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Identity,
    Integer,
    String,
    Text,
    text,
)
from sqlmodel import Field, SQLModel


class AIAnalysis(SQLModel, table=True):
    __tablename__ = "ai_analysis"
    __table_args__ = (
        CheckConstraint(
            "analysis_status IN ('pending', 'completed', 'failed')",
            name="ai_analysis_analysis_status_check",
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
            unique=True,
        )
    )
    suggested_category: str | None = Field(
        default=None, sa_column=Column(String(100), nullable=True)
    )
    suggestion: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
    analysis_status: str = Field(
        default="pending",
        sa_column=Column(String(20), nullable=False, server_default=text("'pending'")),
    )
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column=Column(
            DateTime(timezone=True),
            nullable=False,
            server_default=text("CURRENT_TIMESTAMP"),
        ),
    )
