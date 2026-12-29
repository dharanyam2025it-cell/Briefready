from __future__ import annotations

from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


PriorityLevel = Literal["High Priority", "Medium Priority", "Low Priority"]
MissingStatus = Literal["Missing", "To be confirmed"]
DetailAuditStatus = Literal["Confirmed", "To be confirmed", "Missing"]
ChecklistSource = Literal["confirmed", "scoping", "custom"]

MIN_REQUEST_LENGTH = 10
MAX_REQUEST_LENGTH = 15000


class AnalyzeRequest(BaseModel):
    request_text: str = Field(..., description="Raw client project request text")

    @field_validator("request_text")
    @classmethod
    def validate_request_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Please paste a client project request before analyzing.")
        if len(cleaned) < MIN_REQUEST_LENGTH:
            raise ValueError(
                f"Request is too short ({len(cleaned)} characters). Please provide at least {MIN_REQUEST_LENGTH} characters."
            )
        if len(cleaned) > MAX_REQUEST_LENGTH:
            raise ValueError(
                f"Request exceeds the {MAX_REQUEST_LENGTH:,} character limit ({len(cleaned):,} characters)."
            )
        return cleaned


class ConfirmedItem(BaseModel):
    requirement: str
    category: str = "General"
    evidence: str


class UnclearItem(BaseModel):
    requirement: str
    category: str = "General"
    evidence: str
    reason: str
    suggested_clarification: str


class MissingItem(BaseModel):
    category: str
    status: MissingStatus = "Missing"
    explanation: str
    impact: str = "May cause scope ambiguity or rework if left unconfirmed."


class AmbiguityItem(BaseModel):
    term: str
    sentence: str
    why_unclear: str
    suggested_clarification: str
    source: Literal["radar", "ai", "both"] = "radar"


class MissingDetailCheck(BaseModel):
    category: str
    status: DetailAuditStatus
    evidence: str = ""
    explanation: str


class ProjectBrief(BaseModel):
    project_title: str = "To be confirmed"
    project_overview: str = "To be confirmed"
    objectives: str = "To be confirmed"
    confirmed_requirements: str = "To be confirmed"
    features: str = "To be confirmed"
    deliverables: str = "To be confirmed"
    timeline: str = "To be confirmed"
    responsibilities: str = "To be confirmed"
    constraints: str = "To be confirmed"
    pending_decisions: str = "To be confirmed"


class ChecklistItem(BaseModel):
    id: str
    title: str
    completed: bool = False
    source: ChecklistSource = "confirmed"
    created_at: str


class ClientQuestion(BaseModel):
    id: str
    question: str
    priority: PriorityLevel
    related_item: str = "General"
    category: str = "General"


class AnalysisRecord(BaseModel):
    id: str
    title: str
    original_request: str
    created_at: str
    updated_at: str
    provider_used: str
    model_used: str
    no_guess_mode: bool = True
    confirmed: List[ConfirmedItem] = Field(default_factory=list)
    unclear: List[UnclearItem] = Field(default_factory=list)
    missing: List[MissingItem] = Field(default_factory=list)
    ambiguity_radar: List[AmbiguityItem] = Field(default_factory=list)
    missing_details: List[MissingDetailCheck] = Field(default_factory=list)
    brief: ProjectBrief = Field(default_factory=ProjectBrief)
    checklist: List[ChecklistItem] = Field(default_factory=list)
    client_questions: List[ClientQuestion] = Field(default_factory=list)
    verification_notes: List[str] = Field(default_factory=list)


class AnalysisSummary(BaseModel):
    id: str
    title: str
    original_request_preview: str
    created_at: str
    updated_at: str
    confirmed_count: int
    unclear_count: int
    missing_count: int
    ambiguity_count: int
    checklist_total: int
    checklist_completed: int
    provider_used: str
    model_used: str


class AnalysisUpdateRequest(BaseModel):
    title: Optional[str] = None
    brief: Optional[ProjectBrief] = None
    checklist: Optional[List[ChecklistItem]] = None
    client_questions: Optional[List[ClientQuestion]] = None


class DashboardStats(BaseModel):
    total_requests: int
    total_confirmed: int
    total_unclear: int
    total_missing: int
    total_ambiguities: int
    total_checklist_items: int
    completed_checklist_items: int
    recent_analyses: List[AnalysisSummary] = Field(default_factory=list)


class ConfigStatus(BaseModel):
    configured: bool
    provider: Optional[str] = None
    provider_label: Optional[str] = None
    model: Optional[str] = None
    available_providers: List[str] = Field(default_factory=list)
    required_env_vars: List[str] = Field(default_factory=list)
    message: str
