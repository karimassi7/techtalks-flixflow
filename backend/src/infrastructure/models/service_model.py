from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Identity,
    Integer,
    Numeric,
    String,
    Text,
    text,
)
from sqlmodel import Field, SQLModel


class Service(SQLModel, table=True):
    __tablename__ = "services"
    __table_args__ = (
        CheckConstraint("btrim(name) <> ''", name="services_name_check"),
        CheckConstraint("price >= 0", name="services_price_check"),
        CheckConstraint(
            "price_type IN ('fixed', 'starting', 'requires_diagnosis')",
            name="services_price_type_check",
        ),
    )

    id: int | None = Field(
        default=None,
        sa_column=Column(
            Integer, Identity(always=True), primary_key=True, nullable=False
        ),
    )
    name: str = Field(sa_column=Column(String(100), nullable=False))
    category: str = Field(sa_column=Column(String(50), nullable=False))
    description: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
    price_type: str = Field(sa_column=Column(String(30), nullable=False))
    price: Decimal | None = Field(
        default=None, sa_column=Column(Numeric(10, 2), nullable=True)
    )
    is_active: bool = Field(
        default=True,
        sa_column=Column(Boolean, nullable=False, server_default=text("true")),
    )
