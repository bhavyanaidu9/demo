from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.database import get_db
from app.models.models import User, UserRole, BuilderProfile, SpecializationType
from app.schemas.auth import UserSignUp, UserLogin, TokenResponse, UserProfileResponse
from app.utils.auth import hash_password, verify_password, create_access_token
from app.dependencies import get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/signup", response_model=UserProfileResponse, status_code=status.HTTP_201_CREATED)
async def signup(payload: UserSignUp, db: AsyncSession = Depends(get_db)):
    """Registers a new User (Customer or Builder). If Builder, scaffolds an empty profile."""
    # Check if user already exists
    result = await db.execute(select(User).where(User.email == payload.email))
    existing_user = result.scalar_one_or_none()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email address already exists",
        )

    # Hash the password
    pwd_hash = hash_password(payload.password)

    # Create the User
    new_user = User(
        email=payload.email,
        password_hash=pwd_hash,
        role=payload.role.value,
        name=payload.name,
    )
    db.add(new_user)
    await db.flush()  # Generates the ID for the user

    # If role is builder, initialize a default profile
    if payload.role == UserRole.builder:
        default_profile = BuilderProfile(
            user_id=new_user.id,
            business_name=f"{new_user.name} Contracting",
            specialization=SpecializationType.residential.value,
            years_experience=0,
            service_areas=[],
            budget_range_min=0,
            budget_range_max=0,
            bio="",
            is_verified=False,
            avg_rating=0.0
        )
        db.add(default_profile)

    await db.commit()
    await db.refresh(new_user)

    return new_user


@router.post("/login", response_model=TokenResponse)
async def login(payload: UserLogin, db: AsyncSession = Depends(get_db)):
    """Verifies credentials and issues a JWT access token."""
    result = await db.execute(select(User).where(User.email == payload.email))
    user = result.scalar_one_or_none()

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    # Use email as JWT 'sub' subject
    token = create_access_token(subject=user.email)

    return {"access_token": token, "token_type": "bearer"}


@router.get("/me", response_model=UserProfileResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    """Returns the current authenticated user's profile."""
    return current_user
