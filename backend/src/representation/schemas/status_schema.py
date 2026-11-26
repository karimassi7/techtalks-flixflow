from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _strip(value: object) -> object:
    return value.strip() if isinstance(value, str) else value


class StatusUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    status: str = Field(min_length=1, max_length=100)
    note: str | None = Field(default=None, max_length=2000)

    @field_validator("status", mode="before")
    @classmethod
    def strip_status(cls, value: object) -> object:
        return _strip(value)

    @field_validator("note", mode="before")
    @classmethod
    def normalize_note(cls, value: object) -> object:
        stripped = _strip(value)
        return stripped if stripped else None


class StatusEntryResponse(BaseModel):
    status: str
    note: str | None
    changed_at: datetime


class StatusTrackingResponse(BaseModel):
    reference_number: str
    current_status: str
    status_updated_at: datetime
    device_type: str
    device_brand: str
    device_model: str
    statuses: list[StatusEntryResponse]
