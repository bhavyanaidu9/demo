from datetime import datetime, date
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field
from app.models.models import SpecializationType


class PortfolioItemCreate(BaseModel):
    image_url: str = Field(..., max_length=512)
    title: str = Field(..., max_length=255)
    description: Optional[str] = None
    project_date: Optional[date] = None


class PortfolioItemResponse(BaseModel):
    id: int
    builder_id: int
    image_url: str
    title: str
    description: Optional[str] = None
    project_date: Optional[date] = None

    class Config:
        from_attributes = True


class ReviewResponse(BaseModel):
    id: int
    project_id: int
    builder_id: int
    customer_id: int
    rating: int
    comment: Optional[str] = None
    created_at: datetime
    customer_name: Optional[str] = None

    class Config:
        from_attributes = True


class BuilderProfileUpdate(BaseModel):
    business_name: str = Field(..., max_length=255)
    specialization: SpecializationType
    years_experience: int = Field(..., ge=0)
    service_areas: List[str] = Field(default_factory=list)
    budget_range_min: float = Field(..., ge=0)
    budget_range_max: float = Field(..., ge=0)
    bio: Optional[str] = None


class BuilderProfileResponse(BaseModel):
    user_id: int
    business_name: str
    specialization: SpecializationType
    years_experience: int
    service_areas: List[str]
    budget_range_min: float
    budget_range_max: float
    bio: Optional[str] = None
    is_verified: bool
    verification_notes: Optional[str] = None
    avg_rating: float
    created_at: datetime
    
    # Linked user fields
    email: EmailStr
    name: str
    phone: Optional[str] = None
    
    # Nested relationships
    portfolio_items: List[PortfolioItemResponse] = []
    reviews: List[ReviewResponse] = []

    class Config:
        from_attributes = True


class BuilderSearchResponse(BaseModel):
    user_id: int
    business_name: str
    specialization: SpecializationType
    years_experience: int
    service_areas: List[str]
    budget_range_min: float
    budget_range_max: float
    bio: Optional[str] = None
    is_verified: bool
    avg_rating: float
    name: str
    thumbnail_url: Optional[str] = None

    class Config:
        from_attributes = True


class PaginatedBuilderSearchResponse(BaseModel):
    total_count: int
    page: int
    limit: int
    results: List[BuilderSearchResponse]


class ReviewCreate(BaseModel):
    project_id: int
    rating: int = Field(..., ge=1, le=5)
    comment: Optional[str] = None


