from datetime import datetime, timezone

from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Integer,
    Text,
    text,
)
from sqlmodel import Field, SQLModel


class RequestImage(SQLModel, table=True):
    __tablename__ = "request_images"
    __table_args__ = (
        CheckConstraint(
            "btrim(image_path) <> ''", name="request_images_image_path_check"
        ),
        Index("idx_request_images_request", "repair_request_id"),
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
    image_path: str = Field(sa_column=Column(Text, nullable=False))
    uploaded_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        sa_column=Column(
            DateTime(timezone=True),
            nullable=False,
            server_default=text("CURRENT_TIMESTAMP"),
        ),
    )
