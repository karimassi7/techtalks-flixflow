from dataclasses import dataclass

from src.infrastructure.models.quotation_model import Quotation


@dataclass(frozen=True)
class QuotationResult:
    quotation: Quotation
    current_status: str
