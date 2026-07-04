from datetime import datetime, date
from typing import Optional, List
from pydantic import BaseModel, Field
from app.models.models import ProjectStatus, QuoteStatus, MilestoneStatus, PaymentStatus


class ProjectCreate(BaseModel):
    title: str = Field(..., max_length=255)
    description: str
    project_type: str = Field(..., max_length=100)
    location: str = Field(..., max_length=255)
    budget_range: str = Field(..., max_length=100)
    desired_timeline: str = Field(..., max_length=100)


class ProjectResponse(BaseModel):
    id: int
    customer_id: int
    title: str
    description: str
    project_type: str
    location: str
    budget_range: str
    desired_timeline: str
    status: ProjectStatus
    created_at: datetime

    class Config:
        from_attributes = True


class QuoteSubmit(BaseModel):
    project_id: int
    cost: float = Field(..., ge=0)
    timeline_estimate: str = Field(..., max_length=255)
    materials_notes: Optional[str] = None
    warranty_period: Optional[str] = None


class QuoteResponse(BaseModel):
    id: int
    project_id: int
    builder_id: int
    cost: float
    timeline_estimate: str
    materials_notes: Optional[str] = None
    warranty_period: Optional[str] = None
    status: QuoteStatus
    submitted_at: datetime
    
    # Linked builder details for side-by-side comparison
    builder_name: Optional[str] = None
    builder_rating: Optional[float] = 0.0

    class Config:
        from_attributes = True


class QuoteRequestPayload(BaseModel):
    builder_id: int


# ── Project Tracking: Milestones ─────────────────────────────────

class MilestoneCreate(BaseModel):
    title: str = Field(..., max_length=255)
    description: Optional[str] = None
    due_date: Optional[date] = None


class MilestoneResponse(BaseModel):
    id: int
    project_id: int
    title: str
    description: Optional[str] = None
    status: MilestoneStatus
    due_date: Optional[date] = None
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class MilestoneUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[MilestoneStatus] = None
    due_date: Optional[date] = None


# ── Project Tracking: Documents ──────────────────────────────────

class DocumentResponse(BaseModel):
    id: int
    project_id: int
    uploaded_by: Optional[int] = None
    file_url: str
    file_name: str
    doc_type: Optional[str] = None
    uploaded_at: datetime
    uploader_name: Optional[str] = None

    class Config:
        from_attributes = True


# ── Project Tracking: Messages ───────────────────────────────────

class MessageCreate(BaseModel):
    content: str


class MessageResponse(BaseModel):
    id: int
    project_id: int
    sender_id: int
    content: str
    sent_at: datetime
    sender_name: Optional[str] = None

    class Config:
        from_attributes = True


# ── Project Tracking: Payments ───────────────────────────────────

class PaymentCreate(BaseModel):
    milestone_id: Optional[int] = None
    amount: float = Field(..., ge=0)


class PaymentResponse(BaseModel):
    id: int
    project_id: int
    milestone_id: Optional[int] = None
    amount: float
    status: PaymentStatus
    paid_at: Optional[datetime] = None
    milestone_title: Optional[str] = None

    class Config:
        from_attributes = True


# ── Recommendation Layer ─────────────────────────────────────────

class RecommendedBuilderResponse(BaseModel):
    builder_id: int
    business_name: str
    specialization: str
    years_experience: int
    avg_rating: float
    is_verified: bool
    score: float
    thumbnail_url: Optional[str] = None


class BudgetCheckRequest(BaseModel):
    cost: float


class BudgetCheckResponse(BaseModel):
    status: str  # "within typical range" / "above typical range" / "below typical range" / "not enough data to judge"
    average_cost: Optional[float] = None
    message: str
