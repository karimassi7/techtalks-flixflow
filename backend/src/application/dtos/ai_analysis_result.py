from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

_DEFAULT_DISCLAIMER = (
    "This is a preliminary AI assessment. Actual repair requirements, cost, and "
    "duration may differ after inspection."
)


def _as_string_list(value: object) -> object:
    if isinstance(value, str):
        stripped = value.strip()
        return [stripped] if stripped else []
    return value


def _as_optional_number(value: object) -> object:
    if not isinstance(value, str):
        return value
    cleaned = value.strip().replace(",", "").replace("$", "")
    if cleaned.upper().startswith("USD"):
        cleaned = cleaned[3:].strip()
    return cleaned or None


class RepairTimeEstimate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    minimum: float | None = None
    maximum: float | None = None
    unit: str = "hours"

    @field_validator("minimum", "maximum", mode="before")
    @classmethod
    def normalize_number(cls, value: object) -> object:
        return _as_optional_number(value)

    @field_validator("unit", mode="before")
    @classmethod
    def normalize_unit(cls, value: object) -> object:
        if value is None:
            return "hours"
        if isinstance(value, str):
            return value.strip().lower() or "hours"
        return value


class CostEstimate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    minimum: float | None = None
    maximum: float | None = None
    currency: str = "USD"
    is_approximate: bool = True

    @field_validator("minimum", "maximum", mode="before")
    @classmethod
    def normalize_number(cls, value: object) -> object:
        return _as_optional_number(value)

    @field_validator("currency", mode="before")
    @classmethod
    def normalize_currency(cls, value: object) -> object:
        if value is None:
            return "USD"
        if isinstance(value, str):
            return value.strip().upper() or "USD"
        return value


class AIAnalysisResult(BaseModel):
    """Validated customer-facing AI assessment returned by the provider."""

    model_config = ConfigDict(extra="ignore")

    problem_analysis: str
    possible_causes: list[str] = Field(default_factory=list)
    suggested_solution: str
    estimated_repair_time: RepairTimeEstimate = Field(
        default_factory=RepairTimeEstimate
    )
    estimated_cost: CostEstimate = Field(default_factory=CostEstimate)
    confidence_level: Literal["low", "medium", "high"] = "medium"
    additional_information_needed: list[str] = Field(default_factory=list)
    disclaimer: str = _DEFAULT_DISCLAIMER

    @field_validator(
        "problem_analysis", "suggested_solution", "disclaimer", mode="before"
    )
    @classmethod
    def strip_text(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("possible_causes", "additional_information_needed", mode="before")
    @classmethod
    def normalize_list(cls, value: object) -> object:
        return _as_string_list(value)

    @field_validator("confidence_level", mode="before")
    @classmethod
    def normalize_confidence(cls, value: object) -> object:
        if isinstance(value, str):
            normalized = value.strip().lower()
            return normalized if normalized in {"low", "medium", "high"} else "medium"
        return value

    @model_validator(mode="after")
    def ranges_are_ordered(self) -> "AIAnalysisResult":
        for estimate in (self.estimated_repair_time, self.estimated_cost):
            minimum = estimate.minimum
            maximum = estimate.maximum
            if minimum is not None and maximum is not None and minimum > maximum:
                raise ValueError("estimate minimum cannot exceed maximum")
        return self
