import os
import uuid
import shutil
from datetime import datetime, date, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.models import (
    User, Project, Quote, BuilderProfile, UserRole, ProjectStatus, QuoteStatus,
    ProjectMilestone, MilestoneStatus, Payment, PaymentStatus, ProjectDocument, Message
)
from app.schemas.projects import (
    ProjectCreate, ProjectResponse, QuoteSubmit, QuoteResponse, QuoteRequestPayload,
    MilestoneCreate, MilestoneResponse, MilestoneUpdate, DocumentResponse,
    MessageCreate, MessageResponse, PaymentCreate, PaymentResponse,
    RecommendedBuilderResponse, BudgetCheckRequest, BudgetCheckResponse
)
from app.dependencies import get_current_user, require_role

# Define separate sub-routers
router = APIRouter(prefix="/projects", tags=["Projects"])
milestones_router = APIRouter(prefix="/milestones", tags=["Milestones"])
payments_router = APIRouter(prefix="/payments", tags=["Payments"])

# Ensure uploads directory exists
UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)


# ── Helper Authorizations ──────────────────────────────────────

async def authorize_project_access(project_id: int, user: User, db: AsyncSession) -> Project:
    """Ensure user is either the customer owner or the hired/bidding builder."""
    query = select(Project).where(Project.id == project_id)
    result = await db.execute(query)
    project = result.scalar_one_or_none()
    
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
        
    if user.role == UserRole.customer.value:
        if project.customer_id != user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied: You do not own this project")
    else:
        # If builder, they must either see an open project or be associated with a quote on it
        if project.status != ProjectStatus.open.value:
            quote_query = select(Quote).where(Quote.project_id == project_id, Quote.builder_id == user.id)
            q_res = await db.execute(quote_query)
            quote = q_res.scalar_one_or_none()
            if not quote:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied: You are not linked to this project")
                
    return project


async def verify_hired_builder(project_id: int, user: User, db: AsyncSession):
    """Ensure the user is the builder who has been hired for the project."""
    query = select(Quote).where(
        Quote.project_id == project_id,
        Quote.builder_id == user.id,
        Quote.status == QuoteStatus.accepted.value
    )
    result = await db.execute(query)
    quote = result.scalar_one_or_none()
    if not quote:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied: You are not the hired builder for this project")


# ── Projects CRUD ───────────────────────────────────────────────

@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
async def create_project(
    payload: ProjectCreate,
    current_user: User = Depends(require_role(UserRole.customer)),
    db: AsyncSession = Depends(get_db)
):
    """Customer posts a new project brief."""
    project = Project(
        customer_id=current_user.id,
        title=payload.title,
        description=payload.description,
        project_type=payload.project_type,
        location=payload.location,
        budget_range=payload.budget_range,
        desired_timeline=payload.desired_timeline,
        status=ProjectStatus.open.value
    )
    db.add(project)
    await db.commit()
    await db.refresh(project)
    return project


@router.get("/customer", response_model=List[ProjectResponse])
async def get_customer_projects(
    current_user: User = Depends(require_role(UserRole.customer)),
    db: AsyncSession = Depends(get_db)
):
    """Get all projects created by the authenticated customer."""
    query = select(Project).where(Project.customer_id == current_user.id).order_by(Project.created_at.desc())
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/open", response_model=List[ProjectResponse])
async def get_open_projects(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get all open projects on the platform (accessible by any logged in user)."""
    query = select(Project).where(Project.status == ProjectStatus.open.value).order_by(Project.created_at.desc())
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/builder", response_model=List[ProjectResponse])
async def get_builder_projects(
    current_user: User = Depends(require_role(UserRole.builder)),
    db: AsyncSession = Depends(get_db)
):
    """Get all projects where the authenticated builder is hired."""
    query = (
        select(Project)
        .join(Quote)
        .where(Quote.builder_id == current_user.id, Quote.status == QuoteStatus.accepted.value)
        .order_by(Project.created_at.desc())
    )
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/builder/leads", response_model=List[ProjectResponse])
async def get_builder_leads(
    current_user: User = Depends(require_role(UserRole.builder)),
    db: AsyncSession = Depends(get_db)
):
    """Get all projects where builder was invited (quotes exists with cost=0) OR open projects they haven't quoted yet."""
    # 1. Invited projects (quote exists with cost == 0.0)
    invited_query = (
        select(Project)
        .join(Quote)
        .where(Quote.builder_id == current_user.id, Quote.cost == 0.0)
    )
    invited_res = await db.execute(invited_query)
    invited_projs = invited_res.scalars().all()
    
    # 2. General open projects they haven't quoted on yet
    quoted_query = select(Quote.project_id).where(Quote.builder_id == current_user.id)
    quoted_res = await db.execute(quoted_query)
    quoted_ids = quoted_res.scalars().all()
    
    open_query = select(Project).where(Project.status == ProjectStatus.open.value)
    if quoted_ids:
        open_query = open_query.where(Project.id.not_in(quoted_ids))
        
    open_res = await db.execute(open_query)
    open_projs = open_res.scalars().all()
    
    return list(invited_projs) + list(open_projs)



@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project_detail(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get specific project detail."""
    return await authorize_project_access(project_id, current_user, db)


# ── Quoting Actions ─────────────────────────────────────────────

@router.post("/{project_id}/request-quote", status_code=status.HTTP_201_CREATED)
async def request_quote(
    project_id: int,
    payload: QuoteRequestPayload,
    current_user: User = Depends(require_role(UserRole.customer)),
    db: AsyncSession = Depends(get_db)
):
    """Customer sends a direct quote request to a specific builder."""
    proj_query = select(Project).where(Project.id == project_id, Project.customer_id == current_user.id)
    proj_res = await db.execute(proj_query)
    project = proj_res.scalar_one_or_none()
    
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found or unauthorized")
        
    builder_query = select(BuilderProfile).where(BuilderProfile.user_id == payload.builder_id)
    builder_res = await db.execute(builder_query)
    builder = builder_res.scalar_one_or_none()
    
    if not builder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Builder profile not found")
        
    existing_query = select(Quote).where(Quote.project_id == project_id, Quote.builder_id == payload.builder_id)
    existing_res = await db.execute(existing_query)
    existing_quote = existing_res.scalar_one_or_none()
    
    if existing_quote:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A quote request or bid already exists for this builder")
        
    quote = Quote(
        project_id=project_id,
        builder_id=payload.builder_id,
        cost=0.0,
        timeline_estimate="Requested",
        materials_notes="Direct quote request from customer.",
        status=QuoteStatus.pending.value
    )
    db.add(quote)
    await db.commit()
    return {"detail": "Quote request successfully sent to builder"}


@router.post("/quotes", response_model=QuoteResponse)
async def submit_quote(
    payload: QuoteSubmit,
    current_user: User = Depends(require_role(UserRole.builder)),
    db: AsyncSession = Depends(get_db)
):
    """Builder submits a quote bid (creates new or updates placeholder request)."""
    proj_query = select(Project).where(Project.id == payload.project_id)
    proj_res = await db.execute(proj_query)
    project = proj_res.scalar_one_or_none()
    
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
        
    if project.status in [ProjectStatus.completed.value, ProjectStatus.cancelled.value, ProjectStatus.hired.value]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This project is no longer accepting bids")
        
    quote_query = select(Quote).where(Quote.project_id == payload.project_id, Quote.builder_id == current_user.id)
    quote_res = await db.execute(quote_query)
    quote = quote_res.scalar_one_or_none()
    
    if quote:
        quote.cost = payload.cost
        quote.timeline_estimate = payload.timeline_estimate
        quote.materials_notes = payload.materials_notes
        quote.warranty_period = payload.warranty_period
        quote.status = QuoteStatus.pending.value
        quote.submitted_at = datetime.utcnow()
    else:
        quote = Quote(
            project_id=payload.project_id,
            builder_id=current_user.id,
            cost=payload.cost,
            timeline_estimate=payload.timeline_estimate,
            materials_notes=payload.materials_notes,
            warranty_period=payload.warranty_period,
            status=QuoteStatus.pending.value
        )
        db.add(quote)
        
    if project.status == ProjectStatus.open.value:
        project.status = ProjectStatus.quoted.value
        
    await db.commit()
    await db.refresh(quote)
    
    b_res = await db.execute(select(BuilderProfile).where(BuilderProfile.user_id == current_user.id))
    b_profile = b_res.scalar_one_or_none()
    
    return QuoteResponse(
        id=quote.id,
        project_id=quote.project_id,
        builder_id=quote.builder_id,
        cost=float(quote.cost),
        timeline_estimate=quote.timeline_estimate,
        materials_notes=quote.materials_notes,
        warranty_period=quote.warranty_period,
        status=quote.status,
        submitted_at=quote.submitted_at,
        builder_name=b_profile.business_name if b_profile else current_user.name,
        builder_rating=b_profile.avg_rating if b_profile else 0.0
    )


@router.get("/{project_id}/quotes", response_model=List[QuoteResponse])
async def get_project_quotes(
    project_id: int,
    current_user: User = Depends(require_role(UserRole.customer)),
    db: AsyncSession = Depends(get_db)
):
    """Customer lists all bids submitted for their project."""
    proj_query = select(Project).where(Project.id == project_id, Project.customer_id == current_user.id)
    proj_res = await db.execute(proj_query)
    project = proj_res.scalar_one_or_none()
    
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found or unauthorized")
        
    query = (
        select(Quote)
        .where(Quote.project_id == project_id)
        .options(selectinload(Quote.builder).selectinload(BuilderProfile.user))
    )
    result = await db.execute(query)
    quotes = result.scalars().all()
    
    mapped_quotes = []
    for q in quotes:
        if float(q.cost) == 0.0:
            continue
        mapped_quotes.append(
            QuoteResponse(
                id=q.id,
                project_id=q.project_id,
                builder_id=q.builder_id,
                cost=float(q.cost),
                timeline_estimate=q.timeline_estimate,
                materials_notes=q.materials_notes,
                warranty_period=q.warranty_period,
                status=q.status,
                submitted_at=q.submitted_at,
                builder_name=q.builder.business_name if q.builder else "Builder",
                builder_rating=q.builder.avg_rating if q.builder else 0.0
            )
        )
    return mapped_quotes


@router.post("/quotes/{quote_id}/accept")
async def accept_quote(
    quote_id: int,
    current_user: User = Depends(require_role(UserRole.customer)),
    db: AsyncSession = Depends(get_db)
):
    """Customer accepts a specific quote bid. Marks other bids rejected, creates milestones."""
    quote_query = select(Quote).where(Quote.id == quote_id).options(selectinload(Quote.project))
    q_res = await db.execute(quote_query)
    quote = q_res.scalar_one_or_none()
    
    if not quote or not quote.project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quote not found")
        
    project = quote.project
    
    if project.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
        
    if project.status in [ProjectStatus.hired.value, ProjectStatus.in_progress.value]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Project already hired")
        
    quote.status = QuoteStatus.accepted.value
    project.status = ProjectStatus.hired.value
    
    reject_res = await db.execute(select(Quote).where(Quote.project_id == project.id, Quote.id != quote_id))
    for oq in reject_res.scalars().all():
        oq.status = QuoteStatus.rejected.value
        
    m1 = ProjectMilestone(
        project_id=project.id,
        title="Project Planning & Prep",
        description="Engineering designs review, material purchase ordering, and local permits filing.",
        status=MilestoneStatus.in_progress.value,
        due_date=date.today() + timedelta(days=14)
    )
    m2 = ProjectMilestone(
        project_id=project.id,
        title="Core Execution & Building",
        description="Primary site structural framing, concrete pouring, and utility utilities rough-ins.",
        status=MilestoneStatus.pending.value,
        due_date=date.today() + timedelta(days=60)
    )
    m3 = ProjectMilestone(
        project_id=project.id,
        title="Final Handover & Inspection",
        description="Cosmetic paint finishes, inspector sign-off, cleaning, and customer checklist handover.",
        status=MilestoneStatus.pending.value,
        due_date=date.today() + timedelta(days=90)
    )
    db.add_all([m1, m2, m3])
    await db.flush()
    
    downpayment = Payment(
        project_id=project.id,
        milestone_id=m1.id,
        amount=float(quote.cost) * 0.20,
        status=PaymentStatus.pending.value
    )
    db.add(downpayment)
    await db.commit()
    
    return {
        "detail": "Quote accepted. Project status set to 'hired'.",
        "project_id": project.id,
        "hired_builder_id": quote.builder_id
    }


@router.post("/{project_id}/complete", response_model=ProjectResponse)
async def complete_project(
    project_id: int,
    current_user: User = Depends(require_role(UserRole.customer)),
    db: AsyncSession = Depends(get_db)
):
    """Customer marks the project as completed (enables review submissions)."""
    proj_query = select(Project).where(Project.id == project_id, Project.customer_id == current_user.id)
    proj_res = await db.execute(proj_query)
    project = proj_res.scalar_one_or_none()
    
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found or unauthorized"
        )
        
    if project.status == ProjectStatus.completed.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Project is already completed"
        )
        
    project.status = ProjectStatus.completed.value
    await db.commit()
    await db.refresh(project)
    return project


# ── Recommendation & Budget Checks ──────────────────────────────

@router.get("/{project_id}/recommended-builders", response_model=List[RecommendedBuilderResponse])
async def get_recommended_builders(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get top 5 recommended builders for a project based on specialization, location, budget, and rating."""
    import re
    import json
    
    # 1. Fetch project
    project = await authorize_project_access(project_id, current_user, db)
    
    # 2. Fetch all builders
    builder_query = select(BuilderProfile).options(selectinload(BuilderProfile.user), selectinload(BuilderProfile.portfolio_items))
    builder_res = await db.execute(builder_query)
    builders = builder_res.scalars().all()
    
    # Helper to parse budget range
    def parse_budget_range(budget_str: str):
        digits = [int(s) for s in re.findall(r'\d+', budget_str.replace(',', ''))]
        if len(digits) >= 2:
            return digits[0], digits[1]
        elif len(digits) == 1:
            return digits[0], digits[0]
        return 0, 10000000
        
    proj_min, proj_max = parse_budget_range(project.budget_range)
    
    scored_builders = []
    for b in builders:
        # A. Specialization Match (40%)
        spec_match = 0.0
        spec_val = b.specialization.value if hasattr(b.specialization, "value") else b.specialization
        if spec_val and str(spec_val).lower() == project.project_type.lower():
            spec_match = 1.0
            
        # B. Location Match (30%)
        loc_match = 0.0
        try:
            areas = json.loads(b.service_areas) if isinstance(b.service_areas, str) else b.service_areas
            if not isinstance(areas, list):
                areas = []
        except Exception:
            areas = []
            
        if any(project.location.strip().lower() == area.strip().lower() for area in areas):
            loc_match = 1.0
            
        # C. Budget Overlap (20%)
        budget_overlap = 0.0
        if b.budget_range_min <= proj_max and b.budget_range_max >= proj_min:
            budget_overlap = 1.0
            
        # D. Rating Match (10%)
        rating_score = (b.avg_rating or 0.0) / 5.0
        
        # Calculate overall score
        score = (spec_match * 0.40) + (loc_match * 0.30) + (budget_overlap * 0.20) + (rating_score * 0.10)
        
        thumbnail = None
        if b.portfolio_items:
            thumbnail = b.portfolio_items[0].image_url
            
        scored_builders.append(
            RecommendedBuilderResponse(
                builder_id=b.user_id,
                business_name=b.business_name,
                specialization=str(spec_val) if spec_val else "General",
                years_experience=b.years_experience,
                avg_rating=b.avg_rating or 0.0,
                is_verified=b.is_verified,
                score=round(score, 2),
                thumbnail_url=thumbnail
            )
        )
        
    # Sort by score descending and return top 5
    scored_builders.sort(key=lambda x: x.score, reverse=True)
    return scored_builders[:5]


@router.post("/{project_id}/budget-check", response_model=BudgetCheckResponse)
async def check_quote_budget(
    project_id: int,
    payload: BudgetCheckRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Compares a quote cost against the average accepted quotes for past projects of same type."""
    # 1. Fetch project
    project = await authorize_project_access(project_id, current_user, db)
    
    # 2. Find similar past projects that have accepted quotes
    past_quotes_query = (
        select(Quote.cost)
        .join(Project)
        .where(
            Project.project_type == project.project_type,
            Quote.status == QuoteStatus.accepted.value
        )
    )
    result = await db.execute(past_quotes_query)
    costs = [float(c) for c in result.scalars().all()]
    
    if not costs:
        return BudgetCheckResponse(
            status="not enough data to judge",
            average_cost=None,
            message="No historical quote data is available for this project type to run budget comparisons."
        )
        
    avg_cost = sum(costs) / len(costs)
    
    # Define bounds: 20% variance is typical
    lower_bound = avg_cost * 0.80
    upper_bound = avg_cost * 1.20
    
    if payload.cost < lower_bound:
        status_flag = "below typical range"
        msg = f"This quote is below the historical average of ${avg_cost:,.2f} for {project.project_type} projects."
    elif payload.cost > upper_bound:
        status_flag = "above typical range"
        msg = f"This quote is above the historical average of ${avg_cost:,.2f} for {project.project_type} projects."
    else:
        status_flag = "within typical range"
        msg = f"This quote is within the typical historical average of ${avg_cost:,.2f} for {project.project_type} projects."
        
    return BudgetCheckResponse(
        status=status_flag,
        average_cost=round(avg_cost, 2),
        message=msg
    )


# ── Project Tracking: Milestones ─────────────────────────────────


@router.get("/{project_id}/milestones", response_model=List[MilestoneResponse])
async def get_project_milestones(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieve milestones for a project (authorized customer or builder)."""
    await authorize_project_access(project_id, current_user, db)
    query = select(ProjectMilestone).where(ProjectMilestone.project_id == project_id).order_by(ProjectMilestone.due_date.asc())
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/{project_id}/milestones", response_model=MilestoneResponse)
async def create_milestone(
    project_id: int,
    payload: MilestoneCreate,
    current_user: User = Depends(require_role(UserRole.builder)),
    db: AsyncSession = Depends(get_db)
):
    """Hired builder adds a project milestone."""
    await verify_hired_builder(project_id, current_user, db)
    
    milestone = ProjectMilestone(
        project_id=project_id,
        title=payload.title,
        description=payload.description,
        status=MilestoneStatus.pending.value,
        due_date=payload.due_date
    )
    db.add(milestone)
    
    proj_query = select(Project).where(Project.id == project_id)
    proj_res = await db.execute(proj_query)
    project = proj_res.scalar_one()
    if project.status == ProjectStatus.hired.value:
        project.status = ProjectStatus.in_progress.value
        
    await db.commit()
    await db.refresh(milestone)
    return milestone


@milestones_router.patch("/{milestone_id}", response_model=MilestoneResponse)
async def update_milestone(
    milestone_id: int,
    payload: MilestoneUpdate,
    current_user: User = Depends(require_role(UserRole.builder)),
    db: AsyncSession = Depends(get_db)
):
    """Hired builder updates a milestone status or description."""
    query = select(ProjectMilestone).where(ProjectMilestone.id == milestone_id)
    res = await db.execute(query)
    milestone = res.scalar_one_or_none()
    
    if not milestone:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Milestone not found")
        
    await verify_hired_builder(milestone.project_id, current_user, db)
    
    if payload.title is not None:
        milestone.title = payload.title
    if payload.description is not None:
        milestone.description = payload.description
    if payload.due_date is not None:
        milestone.due_date = payload.due_date
        
    if payload.status is not None:
        milestone.status = payload.status.value
        if payload.status == MilestoneStatus.done:
            milestone.completed_at = datetime.utcnow()
        else:
            milestone.completed_at = None
            
    await db.commit()
    await db.refresh(milestone)
    return milestone


@milestones_router.delete("/{milestone_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_milestone(
    milestone_id: int,
    current_user: User = Depends(require_role(UserRole.builder)),
    db: AsyncSession = Depends(get_db)
):
    """Hired builder deletes a milestone."""
    query = select(ProjectMilestone).where(ProjectMilestone.id == milestone_id)
    res = await db.execute(query)
    milestone = res.scalar_one_or_none()
    
    if not milestone:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Milestone not found")
        
    await verify_hired_builder(milestone.project_id, current_user, db)
    
    await db.delete(milestone)
    await db.commit()
    return None


# ── Project Tracking: Documents ──────────────────────────────────

@router.get("/{project_id}/documents", response_model=List[DocumentResponse])
async def get_project_documents(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """List documents for a project (authorized customer or builder)."""
    await authorize_project_access(project_id, current_user, db)
    
    query = (
        select(ProjectDocument)
        .where(ProjectDocument.project_id == project_id)
        .options(selectinload(ProjectDocument.uploader))
        .order_by(ProjectDocument.uploaded_at.desc())
    )
    result = await db.execute(query)
    docs = result.scalars().all()
    
    return [
        DocumentResponse(
            id=d.id,
            project_id=d.project_id,
            uploaded_by=d.uploaded_by,
            file_url=d.file_url,
            file_name=d.file_name,
            doc_type=d.doc_type,
            uploaded_at=d.uploaded_at,
            uploader_name=d.uploader.name if d.uploader else "System"
        )
        for d in docs
    ]


@router.post("/{project_id}/documents", response_model=DocumentResponse)
async def upload_project_document(
    project_id: int,
    request: Request,
    file: UploadFile = File(...),
    doc_type: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Upload project document (contracts, receipts, plans)."""
    await authorize_project_access(project_id, current_user, db)
    
    file_ext = os.path.splitext(file.filename)[1]
    unique_filename = f"{uuid.uuid4()}{file_ext}"
    dest_path = os.path.join(UPLOAD_DIR, unique_filename)
    
    try:
        with open(dest_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save document: {str(e)}"
        )
        
    base_url = str(request.base_url)
    file_url = f"{base_url}uploads/{unique_filename}"
    
    doc = ProjectDocument(
        project_id=project_id,
        uploaded_by=current_user.id,
        file_url=file_url,
        file_name=file.filename,
        doc_type=doc_type
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)
    
    return DocumentResponse(
        id=doc.id,
        project_id=doc.project_id,
        uploaded_by=doc.uploaded_by,
        file_url=doc.file_url,
        file_name=doc.file_name,
        doc_type=doc.doc_type,
        uploaded_at=doc.uploaded_at,
        uploader_name=current_user.name
    )


# ── Project Tracking: Messages ───────────────────────────────────

@router.get("/{project_id}/messages", response_model=List[MessageResponse])
async def get_project_messages(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieve message thread for a project."""
    await authorize_project_access(project_id, current_user, db)
    
    query = (
        select(Message)
        .where(Message.project_id == project_id)
        .options(selectinload(Message.sender))
        .order_by(Message.sent_at.asc())
    )
    result = await db.execute(query)
    messages = result.scalars().all()
    
    return [
        MessageResponse(
            id=m.id,
            project_id=m.project_id,
            sender_id=m.sender_id,
            content=m.content,
            sent_at=m.sent_at,
            sender_name=m.sender.name if m.sender else "Unknown"
        )
        for m in messages
    ]


@router.post("/{project_id}/messages", response_model=MessageResponse)
async def post_project_message(
    project_id: int,
    payload: MessageCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Post message in project chat thread."""
    await authorize_project_access(project_id, current_user, db)
    
    msg = Message(
        project_id=project_id,
        sender_id=current_user.id,
        content=payload.content
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)
    
    return MessageResponse(
        id=msg.id,
        project_id=msg.project_id,
        sender_id=msg.sender_id,
        content=msg.content,
        sent_at=msg.sent_at,
        sender_name=current_user.name
    )


# ── Project Tracking: Payments ───────────────────────────────────

@router.get("/{project_id}/payments", response_model=List[PaymentResponse])
async def get_project_payments(
    project_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Retrieve payment log for a project."""
    await authorize_project_access(project_id, current_user, db)
    
    query = (
        select(Payment)
        .where(Payment.project_id == project_id)
        .options(selectinload(Payment.milestone))
        .order_by(Payment.id.asc())
    )
    result = await db.execute(query)
    payments = result.scalars().all()
    
    return [
        PaymentResponse(
            id=p.id,
            project_id=p.project_id,
            milestone_id=p.milestone_id,
            amount=float(p.amount),
            status=p.status,
            paid_at=p.paid_at,
            milestone_title=p.milestone.title if p.milestone else "Downpayment"
        )
        for p in payments
    ]


@router.post("/{project_id}/payments", response_model=PaymentResponse)
async def create_payment_expected(
    project_id: int,
    payload: PaymentCreate,
    current_user: User = Depends(require_role(UserRole.builder)),
    db: AsyncSession = Depends(get_db)
):
    """Hired builder logs expected payments linked to a milestone."""
    await verify_hired_builder(project_id, current_user, db)
    
    milestone_title = "General"
    if payload.milestone_id:
        m_res = await db.execute(select(ProjectMilestone).where(ProjectMilestone.id == payload.milestone_id))
        milestone = m_res.scalar_one_or_none()
        if not milestone or milestone.project_id != project_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid milestone link")
        milestone_title = milestone.title
        
    payment = Payment(
        project_id=project_id,
        milestone_id=payload.milestone_id,
        amount=payload.amount,
        status=PaymentStatus.pending.value
    )
    db.add(payment)
    await db.commit()
    await db.refresh(payment)
    
    return PaymentResponse(
        id=payment.id,
        project_id=payment.project_id,
        milestone_id=payment.milestone_id,
        amount=float(payment.amount),
        status=payment.status,
        paid_at=payment.paid_at,
        milestone_title=milestone_title
    )


@payments_router.post("/{payment_id}/pay", response_model=PaymentResponse)
async def pay_invoice(
    payment_id: int,
    current_user: User = Depends(require_role(UserRole.customer)),
    db: AsyncSession = Depends(get_db)
):
    """Customer pays a pending milestone payment invoice."""
    query = select(Payment).where(Payment.id == payment_id).options(selectinload(Payment.project), selectinload(Payment.milestone))
    res = await db.execute(query)
    payment = res.scalar_one_or_none()
    
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment record not found")
        
    if payment.project.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
        
    if payment.status == PaymentStatus.paid.value:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invoice already paid")
        
    payment.status = PaymentStatus.paid.value
    payment.paid_at = datetime.utcnow()
    
    await db.commit()
    await db.refresh(payment)
    
    return PaymentResponse(
        id=payment.id,
        project_id=payment.project_id,
        milestone_id=payment.milestone_id,
        amount=float(payment.amount),
        status=payment.status,
        paid_at=payment.paid_at,
        milestone_title=payment.milestone.title if payment.milestone else "Downpayment"
    )
