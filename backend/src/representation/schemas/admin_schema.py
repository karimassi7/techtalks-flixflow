from datetime import datetime
from typing import Generic, Literal, TypeVar

from pydantic import BaseModel

RequestStatus = Literal[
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

T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int
    total_pages: int


class CustomerSummary(BaseModel):
    id: int
    full_name: str
    email: str


class AdminRepairRequestResponse(BaseModel):
    id: int
    reference_number: str
    customer: CustomerSummary
    service_id: int
    device_type: str
    device_brand: str
    device_model: str
    problem_description: str
    current_status: str
    status_updated_at: datetime
    created_at: datetime


class AdminCustomerResponse(BaseModel):
    id: int
    full_name: str
    email: str
    is_active: bool
    created_at: datetime
