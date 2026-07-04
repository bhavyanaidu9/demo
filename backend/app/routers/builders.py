import os
import uuid
import shutil
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.models import User, BuilderProfile, PortfolioItem, Review, UserRole, SpecializationType
from app.schemas.builders import (
    BuilderProfileUpdate, BuilderProfileResponse, BuilderSearchResponse,
    PortfolioItemCreate, PortfolioItemResponse, ReviewResponse, PaginatedBuilderSearchResponse,
    ReviewCreate
)
from app.dependencies import get_current_user, require_role

router = APIRouter(prefix="/builders", tags=["Builders"])

# Ensure uploads directory exists
UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)


@router.get("/search", response_model=PaginatedBuilderSearchResponse)
async def search_builders(
    location: Optional[str] = None,
    specialization: Optional[SpecializationType] = None,
    min_budget: Optional[float] = None,
    max_budget: Optional[float] = None,
    min_rating: Optional[float] = None,
    page: int = 1,
    limit: int = 10,
    db: AsyncSession = Depends(get_db)
):
    """Search and filter builders with pagination support."""
    # Query builder profiles with related user & portfolio items loaded
    query = select(BuilderProfile).options(
        selectinload(BuilderProfile.user),
        selectinload(BuilderProfile.portfolio_items)
    )
    
    # Filter by specialization
    if specialization:
        query = query.where(BuilderProfile.specialization == specialization.value)
        
    # Filter by budget range overlap
    if min_budget is not None:
        query = query.where(BuilderProfile.budget_range_max >= min_budget)
    if max_budget is not None:
        query = query.where(BuilderProfile.budget_range_min <= max_budget)
        
    # Filter by minimum rating
    if min_rating is not None:
        query = query.where(BuilderProfile.avg_rating >= min_rating)
        
    result = await db.execute(query)
    profiles = result.scalars().all()
    
    # Python-side filtering for service area location to ensure cross-database safety
    matching_builders = []
    for profile in profiles:
        if location and location.strip():
            areas = [a.lower() for a in (profile.service_areas or [])]
            if location.lower() not in areas:
                continue
                
        # Grab first portfolio image as thumbnail
        thumbnail = None
        if profile.portfolio_items and len(profile.portfolio_items) > 0:
            thumbnail = profile.portfolio_items[0].image_url
            
        matching_builders.append(
            BuilderSearchResponse(
                user_id=profile.user_id,
                business_name=profile.business_name,
                specialization=profile.specialization,
                years_experience=profile.years_experience,
                service_areas=profile.service_areas,
                budget_range_min=float(profile.budget_range_min),
                budget_range_max=float(profile.budget_range_max),
                bio=profile.bio,
                is_verified=profile.is_verified,
                avg_rating=profile.avg_rating,
                name=profile.user.name if profile.user else "Unknown Builder",
                thumbnail_url=thumbnail
            )
        )
        
    # Apply pagination slicing
    total_count = len(matching_builders)
    offset = (page - 1) * limit
    results = matching_builders[offset : offset + limit]
    
    return PaginatedBuilderSearchResponse(
        total_count=total_count,
        page=page,
        limit=limit,
        results=results
    )



@router.get("/{builder_id}", response_model=BuilderProfileResponse)
async def get_builder_detail(builder_id: int, db: AsyncSession = Depends(get_db)):
    """Retrieve full details of a builder profile including portfolios and reviews."""
    # Query the profile with relationships loaded
    profile_query = (
        select(BuilderProfile)
        .where(BuilderProfile.user_id == builder_id)
        .options(
            selectinload(BuilderProfile.user),
            selectinload(BuilderProfile.portfolio_items),
            selectinload(BuilderProfile.reviews)
        )
    )
    
    profile_result = await db.execute(profile_query)
    profile = profile_result.scalar_one_or_none()
    
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Builder profile not found"
        )
        
    # Map portfolio items
    portfolios = [
        PortfolioItemResponse.model_validate(p) for p in (profile.portfolio_items or [])
    ]
    
    # Map reviews, joining customer name
    mapped_reviews = []
    for r in (profile.reviews or []):
        cust_query = select(User).where(User.id == r.customer_id)
        cust_res = await db.execute(cust_query)
        customer = cust_res.scalar_one_or_none()
        
        mapped_reviews.append(
            ReviewResponse(
                id=r.id,
                project_id=r.project_id,
                builder_id=r.builder_id,
                customer_id=r.customer_id,
                rating=r.rating,
                comment=r.comment,
                created_at=r.created_at,
                customer_name=customer.name if customer else "Verified Customer"
            )
        )
        
    return BuilderProfileResponse(
        user_id=profile.user_id,
        business_name=profile.business_name,
        specialization=profile.specialization,
        years_experience=profile.years_experience,
        service_areas=profile.service_areas,
        budget_range_min=float(profile.budget_range_min),
        budget_range_max=float(profile.budget_range_max),
        bio=profile.bio,
        is_verified=profile.is_verified,
        verification_notes=profile.verification_notes,
        avg_rating=profile.avg_rating,
        created_at=profile.created_at,
        email=profile.user.email,
        name=profile.user.name,
        phone=profile.user.phone,
        portfolio_items=portfolios,
        reviews=mapped_reviews
    )


@router.put("/profile", response_model=BuilderProfileResponse)
async def update_builder_profile(
    payload: BuilderProfileUpdate,
    current_user: User = Depends(require_role(UserRole.builder)),
    db: AsyncSession = Depends(get_db)
):
    """Update current logged in builder's profile details."""
    query = (
        select(BuilderProfile)
        .where(BuilderProfile.user_id == current_user.id)
        .options(
            selectinload(BuilderProfile.user),
            selectinload(BuilderProfile.portfolio_items)
        )
    )
    result = await db.execute(query)
    profile = result.scalar_one_or_none()
    
    if not profile:
        # Initialize profile if it somehow doesn't exist
        profile = BuilderProfile(user_id=current_user.id)
        db.add(profile)
        
    profile.business_name = payload.business_name
    profile.specialization = payload.specialization.value
    profile.years_experience = payload.years_experience
    profile.service_areas = payload.service_areas
    profile.budget_range_min = payload.budget_range_min
    profile.budget_range_max = payload.budget_range_max
    profile.bio = payload.bio
    
    await db.commit()
    await db.refresh(profile)
    
    # Map portfolio items
    portfolios = [
        PortfolioItemResponse.model_validate(p) for p in (profile.portfolio_items or [])
    ]
    
    return BuilderProfileResponse(
        user_id=profile.user_id,
        business_name=profile.business_name,
        specialization=profile.specialization,
        years_experience=profile.years_experience,
        service_areas=profile.service_areas,
        budget_range_min=float(profile.budget_range_min),
        budget_range_max=float(profile.budget_range_max),
        bio=profile.bio,
        is_verified=profile.is_verified,
        verification_notes=profile.verification_notes,
        avg_rating=profile.avg_rating,
        created_at=profile.created_at,
        email=current_user.email,
        name=current_user.name,
        phone=current_user.phone,
        portfolio_items=portfolios,
        reviews=[]
    )


@router.post("/portfolio/upload")
async def upload_portfolio_image(
    request: Request,
    file: UploadFile = File(...),
    current_user: User = Depends(require_role(UserRole.builder))
):
    """Upload portfolio image file and return its locally hosted static URL."""
    # Validate file extension
    file_ext = os.path.splitext(file.filename)[1].lower()
    if file_ext not in [".jpg", ".jpeg", ".png", ".webp", ".gif"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image format. Supported formats: jpg, jpeg, png, webp, gif"
        )
        
    # Generate unique filename
    unique_filename = f"{uuid.uuid4()}{file_ext}"
    dest_path = os.path.join(UPLOAD_DIR, unique_filename)
    
    # Save the file
    try:
        with open(dest_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save file: {str(e)}"
        )
        
    # Build dynamic host URL
    # Replace "api/builders/portfolio/upload" with static folder url
    base_url = str(request.base_url)
    file_url = f"{base_url}uploads/{unique_filename}"
    
    return {"url": file_url}


@router.post("/portfolio", response_model=PortfolioItemResponse)
async def add_portfolio_item(
    payload: PortfolioItemCreate,
    current_user: User = Depends(require_role(UserRole.builder)),
    db: AsyncSession = Depends(get_db)
):
    """Add a new item to builder's portfolio."""
    # Ensure profile exists
    query = select(BuilderProfile).where(BuilderProfile.user_id == current_user.id)
    res = await db.execute(query)
    profile = res.scalar_one_or_none()
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Builder profile not found"
        )
        
    item = PortfolioItem(
        builder_id=current_user.id,
        image_url=payload.image_url,
        title=payload.title,
        description=payload.description,
        project_date=payload.project_date
    )
    
    db.add(item)
    await db.commit()
    await db.refresh(item)
    
    return item


@router.delete("/portfolio/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_portfolio_item(
    item_id: int,
    current_user: User = Depends(require_role(UserRole.builder)),
    db: AsyncSession = Depends(get_db)
):
    """Delete a specific portfolio item."""
    query = (
        select(PortfolioItem)
        .where(PortfolioItem.id == item_id, PortfolioItem.builder_id == current_user.id)
    )
    result = await db.execute(query)
    item = result.scalar_one_or_none()
    
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Portfolio item not found or unauthorized to delete"
        )
        
    await db.delete(item)
    await db.commit()
    return None


@router.post("/{builder_id}/verify")
async def toggle_builder_verification(
    builder_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Toggle a builder's verification status (Admin-only)."""
    # Simple admin check: role == "admin" or email == "admin@buildconnect.com"
    if current_user.role != "admin" and current_user.email != "admin@buildconnect.com":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: Admin role required for verification toggle"
        )
        
    query = select(BuilderProfile).where(BuilderProfile.user_id == builder_id)
    result = await db.execute(query)
    profile = result.scalar_one_or_none()
    
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Builder profile not found"
        )
        
    # Toggle verification
    profile.is_verified = not profile.is_verified
    profile.verification_notes = (
        "Verified by Admin" if profile.is_verified else "Verification revoked by Admin"
    )
    
    await db.commit()
    await db.refresh(profile)
    
    return {
        "builder_id": builder_id,
        "is_verified": profile.is_verified,
        "verification_notes": profile.verification_notes
    }


# ── GET Builder Reviews ────────────────────────────────────────

@router.get("/{builder_id}/reviews", response_model=List[ReviewResponse])
async def get_builder_reviews(builder_id: int, db: AsyncSession = Depends(get_db)):
    """Retrieve all reviews left for a specific builder."""
    # Check if builder profile exists
    b_query = select(BuilderProfile).where(BuilderProfile.user_id == builder_id)
    b_res = await db.execute(b_query)
    if not b_res.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Builder not found")
        
    query = (
        select(Review)
        .where(Review.builder_id == builder_id)
        .options(selectinload(Review.project))
        .order_by(Review.created_at.desc())
    )
    result = await db.execute(query)
    reviews = result.scalars().all()
    
    mapped_reviews = []
    for r in reviews:
        # Load customer name
        cust_res = await db.execute(select(User).where(User.id == r.customer_id))
        customer = cust_res.scalar_one_or_none()
        
        mapped_reviews.append(
            ReviewResponse(
                id=r.id,
                project_id=r.project_id,
                builder_id=r.builder_id,
                customer_id=r.customer_id,
                rating=r.rating,
                comment=r.comment,
                created_at=r.created_at,
                customer_name=customer.name if customer else "Verified Customer"
            )
        )
    return mapped_reviews


# ── Reviews Router (POST /reviews) ──────────────────────────────

reviews_router = APIRouter(prefix="/reviews", tags=["Reviews"])


@reviews_router.post("", response_model=ReviewResponse, status_code=status.HTTP_201_CREATED)
async def create_review(
    payload: ReviewCreate,
    current_user: User = Depends(require_role(UserRole.customer)),
    db: AsyncSession = Depends(get_db)
):
    """Customer submits a review on a completed project."""
    # 1. Fetch project and verify ownership
    from app.models.models import Project, Quote, ProjectStatus, QuoteStatus
    proj_query = select(Project).where(Project.id == payload.project_id)
    proj_res = await db.execute(proj_query)
    project = proj_res.scalar_one_or_none()
    
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )
        
    if project.customer_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: You do not own this project"
        )
        
    # 2. Verify project status is completed
    if project.status != ProjectStatus.completed.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Access denied: You can only leave a review on completed projects"
        )
        
    # 3. Verify no review already exists for this project
    existing_query = select(Review).where(Review.project_id == payload.project_id)
    existing_res = await db.execute(existing_query)
    if existing_res.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A review has already been submitted for this completed project"
        )
        
    # 4. Get the hired builder from accepted quote
    quote_query = select(Quote).where(
        Quote.project_id == payload.project_id,
        Quote.status == QuoteStatus.accepted.value
    )
    quote_res = await db.execute(quote_query)
    accepted_quote = quote_res.scalar_one_or_none()
    
    if not accepted_quote:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No hired builder found for this project"
        )
        
    # 5. Create Review
    review = Review(
        project_id=payload.project_id,
        builder_id=accepted_quote.builder_id,
        customer_id=current_user.id,
        rating=payload.rating,
        comment=payload.comment
    )
    db.add(review)
    await db.flush() # Generates review ID
    
    # 6. Recalculate builder's average rating
    all_ratings_query = select(Review.rating).where(Review.builder_id == accepted_quote.builder_id)
    ratings_res = await db.execute(all_ratings_query)
    ratings = ratings_res.scalars().all()
    
    avg = sum(ratings) / len(ratings) if ratings else 0.0
    
    # Update Builder Profile
    profile_query = select(BuilderProfile).where(BuilderProfile.user_id == accepted_quote.builder_id)
    profile_res = await db.execute(profile_query)
    profile = profile_res.scalar_one()
    profile.avg_rating = round(avg, 2)
    
    await db.commit()
    await db.refresh(review)
    
    return ReviewResponse(
        id=review.id,
        project_id=review.project_id,
        builder_id=review.builder_id,
        customer_id=review.customer_id,
        rating=review.rating,
        comment=review.comment,
        created_at=review.created_at,
        customer_name=current_user.name
    )

