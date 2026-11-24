from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

DeviceType = Literal["smartphone", "laptop", "other"]
RepairStatus = Literal[
    "received",
    "diagnosis",
    "awaiting_quote_approval",
    "quotation_approved",
    "quotation_rejected",
    "repairing",
    "testing",
    "ready_for_pickup",
    "delivered",
]


def _strip(value: object) -> object:
    return value.strip() if isinstance(value, str) else value


class RepairRequestCreateRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    service_id: int = Field(gt=0)
    device_type: DeviceType
    device_brand: str = Field(min_length=1, max_length=100)
    device_model: str = Field(min_length=1, max_length=100)
    problem_description: str = Field(min_length=10, max_length=1000)

    @field_validator(
        "device_type",
        "device_brand",
        "device_model",
        "problem_description",
        mode="before",
    )
    @classmethod
    def strip_text(cls, value: object) -> object:
        return _strip(value)


class RepairRequestResponse(BaseModel):
    id: int
    reference_number: str
    customer_id: int
    service_id: int
    device_type: str
    device_brand: str
    device_model: str
    problem_description: str
    current_status: str
    status_updated_at: datetime
    created_at: datetime


class StatusHistoryResponse(BaseModel):
    id: int
    old_status: str
    new_status: str
    changed_by_id: int
    changed_at: datetime
    remarks: str | None


class RepairRequestDetailResponse(RepairRequestResponse):
    status_history: list[StatusHistoryResponse]
