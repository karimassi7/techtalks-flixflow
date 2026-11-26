from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from src.application.dtos.ai_analysis_result import AIAnalysisResult
from src.representation.schemas.quotation_schema import (
    QuotationResponse,
    StatusHistoryResponse,
)


def _strip(value: object) -> object:
    return value.strip() if isinstance(value, str) else value


class RepairRequestCreateRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    service_id: int = Field(gt=0)
    device_type: str = Field(min_length=1, max_length=50)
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


class AIAnalysisResponse(BaseModel):
    analysis_status: str
    suggestion: AIAnalysisResult | None


class RepairRequestResponse(BaseModel):
    id: int
    reference_number: str
    service_id: int
    current_status: str
    created_at: datetime
    ai_analysis_status: str


class RepairRequestDetailResponse(RepairRequestResponse):
    device_type: str
    device_brand: str
    device_model: str
    problem_description: str
    ai_analysis: AIAnalysisResponse | None
    quotations: list[QuotationResponse]
    status_history: list[StatusHistoryResponse]
