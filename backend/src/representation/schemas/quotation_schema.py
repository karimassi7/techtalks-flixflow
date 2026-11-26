from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_serializer, field_validator

QuotationDecision = Literal["approved", "rejected"]


def _strip(value: object) -> object:
    return value.strip() if isinstance(value, str) else value


class QuotationCreateRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    diagnosis: str = Field(min_length=1, max_length=2000)
    estimated_cost: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("diagnosis", mode="before")
    @classmethod
    def strip_diagnosis(cls, value: object) -> object:
        return _strip(value)

    @field_validator("notes", mode="before")
    @classmethod
    def normalize_notes(cls, value: object) -> object:
        stripped = _strip(value)
        return stripped if stripped else None


class QuotationDecisionRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    decision: QuotationDecision


class QuotationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    repair_request_id: int
    issued_by_id: int
    revision_no: int
    diagnosis: str
    estimated_cost: Decimal
    notes: str | None
    decision: str
    quotation_date: datetime
    decided_by_id: int | None
    decided_at: datetime | None

    @field_serializer("estimated_cost")
    def serialize_amount(self, value: Decimal) -> float:
        return float(value)


class QuotationActionResponse(QuotationResponse):
    current_status: str


class StatusHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    old_status: str
    new_status: str
    changed_by_id: int
    changed_at: datetime
    remarks: str | None


class DiagnosisStartResponse(BaseModel):
    id: int
    current_status: str
    status_updated_at: datetime
