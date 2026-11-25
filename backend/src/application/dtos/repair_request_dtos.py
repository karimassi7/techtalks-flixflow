from dataclasses import dataclass

from src.infrastructure.models.ai_analysis_model import AIAnalysis
from src.infrastructure.models.repair_request_model import RepairRequest


@dataclass(frozen=True)
class SubmittedRequest:
    request: RepairRequest
    analysis: AIAnalysis
