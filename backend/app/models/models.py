import enum
from datetime import datetime, date
from typing import List, Optional
from sqlalchemy import (
    String, Integer, Float, Boolean, Text, ForeignKey, DateTime, Date, Numeric, CheckConstraint
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.database import Base

# ── Enums ─────────────────────────────────────────────────────

class UserRole(str, enum.Enum):
    customer = "customer"
    builder = "builder"


class SpecializationType(str, enum.Enum):
    residential = "residential"
    commercial = "commercial"
    renovation = "renovation"


class ProjectStatus(str, enum.Enum):
    open = "open"
    quoted = "quoted"
    hired = "hired"
    in_progress = "in_progress"
    completed = "completed"
    cancelled = "cancelled"


class QuoteStatus(str, enum.Enum):
    pending = "pending"
    accepted = "accepted"
    rejected = "rejected"


class MilestoneStatus(str, enum.Enum):
    pending = "pending"
    in_progress = "in_progress"
    done = "done"


class PaymentStatus(str, enum.Enum):
    pending = "pending"
    paid = "paid"


# ── Models ────────────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(String(50), nullable=False)  # Stored as string to support both sqlite & pg easily
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    builder_profile: Mapped[Optional["BuilderProfile"]] = relationship(
        "BuilderProfile", back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    projects: Mapped[List["Project"]] = relationship(
        "Project", back_populates="customer", cascade="all, delete-orphan"
    )
    uploaded_documents: Mapped[List["ProjectDocument"]] = relationship(
        "ProjectDocument", back_populates="uploader"
    )
    messages: Mapped[List["Message"]] = relationship(
        "Message", back_populates="sender", cascade="all, delete-orphan"
    )


class BuilderProfile(Base):
    __tablename__ = "builder_profiles"

    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    business_name: Mapped[str] = mapped_column(String(255), nullable=False)
    specialization: Mapped[SpecializationType] = mapped_column(String(50), nullable=False)
    years_experience: Mapped[int] = mapped_column(Integer, nullable=False)
    # Storing service areas as JSON for cross-DB compatibility (both SQLite and PostgreSQL support JSON)
    from sqlalchemy.types import JSON
    service_areas: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    budget_range_min: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    budget_range_max: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    bio: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    verification_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    avg_rating: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    user: Mapped["User"] = relationship("User", back_populates="builder_profile")
    portfolio_items: Mapped[List["PortfolioItem"]] = relationship(
        "PortfolioItem", back_populates="builder", cascade="all, delete-orphan"
    )
    quotes: Mapped[List["Quote"]] = relationship(
        "Quote", back_populates="builder", cascade="all, delete-orphan"
    )
    reviews: Mapped[List["Review"]] = relationship(
        "Review", back_populates="builder", cascade="all, delete-orphan"
    )


class PortfolioItem(Base):
    __tablename__ = "portfolio_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    builder_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("builder_profiles.user_id", ondelete="CASCADE"), nullable=False
    )
    image_url: Mapped[str] = mapped_column(String(512), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    project_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    # Relationships
    builder: Mapped["BuilderProfile"] = relationship("BuilderProfile", back_populates="portfolio_items")


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    customer_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    project_type: Mapped[str] = mapped_column(String(100), nullable=False)  # residential/commercial/etc
    location: Mapped[str] = mapped_column(String(255), nullable=False)
    budget_range: Mapped[str] = mapped_column(String(100), nullable=False)  # stored as descriptive string
    desired_timeline: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[ProjectStatus] = mapped_column(String(50), default=ProjectStatus.open, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    customer: Mapped["User"] = relationship("User", back_populates="projects")
    quotes: Mapped[List["Quote"]] = relationship(
        "Quote", back_populates="project", cascade="all, delete-orphan"
    )
    milestones: Mapped[List["ProjectMilestone"]] = relationship(
        "ProjectMilestone", back_populates="project", cascade="all, delete-orphan"
    )
    documents: Mapped[List["ProjectDocument"]] = relationship(
        "ProjectDocument", back_populates="project", cascade="all, delete-orphan"
    )
    messages: Mapped[List["Message"]] = relationship(
        "Message", back_populates="project", cascade="all, delete-orphan"
    )
    payments: Mapped[List["Payment"]] = relationship(
        "Payment", back_populates="project", cascade="all, delete-orphan"
    )
    review: Mapped[Optional["Review"]] = relationship(
        "Review", back_populates="project", uselist=False, cascade="all, delete-orphan"
    )


class Quote(Base):
    __tablename__ = "quotes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    builder_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("builder_profiles.user_id", ondelete="CASCADE"), nullable=False
    )
    cost: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    timeline_estimate: Mapped[str] = mapped_column(String(255), nullable=False)
    materials_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    warranty_period: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    status: Mapped[QuoteStatus] = mapped_column(String(50), default=QuoteStatus.pending, nullable=False)
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    project: Mapped["Project"] = relationship("Project", back_populates="quotes")
    builder: Mapped["BuilderProfile"] = relationship("BuilderProfile", back_populates="quotes")


class ProjectMilestone(Base):
    __tablename__ = "project_milestones"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[MilestoneStatus] = mapped_column(String(50), default=MilestoneStatus.pending, nullable=False)
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    project: Mapped["Project"] = relationship("Project", back_populates="milestones")
    payments: Mapped[List["Payment"]] = relationship("Payment", back_populates="milestone")


class ProjectDocument(Base):
    __tablename__ = "project_documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    uploaded_by: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    file_url: Mapped[str] = mapped_column(String(512), nullable=False)
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    doc_type: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)  # contract/plan/receipt/etc
    uploaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    project: Mapped["Project"] = relationship("Project", back_populates="documents")
    uploader: Mapped[Optional["User"]] = relationship("User", back_populates="uploaded_documents")


class Message(Base):
    __tablename__ = "messages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    sender_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    sent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    project: Mapped["Project"] = relationship("Project", back_populates="messages")
    sender: Mapped["User"] = relationship("User", back_populates="messages")


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    milestone_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("project_milestones.id", ondelete="SET NULL"), nullable=True
    )
    amount: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    status: Mapped[PaymentStatus] = mapped_column(String(50), default=PaymentStatus.pending, nullable=False)
    paid_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    project: Mapped["Project"] = relationship("Project", back_populates="payments")
    milestone: Mapped[Optional["ProjectMilestone"]] = relationship("ProjectMilestone", back_populates="payments")


class Review(Base):
    __tablename__ = "reviews"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    builder_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("builder_profiles.user_id", ondelete="CASCADE"), nullable=False
    )
    customer_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    rating: Mapped[int] = mapped_column(Integer, nullable=False)
    comment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (
        CheckConstraint("rating >= 1 AND rating <= 5", name="check_rating_range"),
    )

    # Relationships
    project: Mapped["Project"] = relationship("Project", back_populates="review")
    builder: Mapped["BuilderProfile"] = relationship("BuilderProfile", back_populates="reviews")
