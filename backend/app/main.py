"""BuildConnect — FastAPI application entry point."""

from contextlib import asynccontextmanager
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app.config import settings
from app.database import engine


# ── Lifespan ──────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown hooks."""
    # Verify DB connectivity on startup (non-fatal — API still starts)
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        print("[OK] Database connection verified")
    except Exception as e:
        print(f"[WARN] Database not reachable at startup: {e}")
        print("       The API will still run -- DB-dependent routes will fail until Postgres is up.")
    yield
    await engine.dispose()


# ── App ───────────────────────────────────────────────────────
app = FastAPI(
    title="BuildConnect API",
    description="Connecting customers with verified builders & contractors.",
    version="0.1.0",
    lifespan=lifespan,
)

# ── CORS ──────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Static File Hosting ────────────────────────────────────────
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "..", "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

# ── Routers ───────────────────────────────────────────────────
from app.routers.auth import router as auth_router
from app.routers.builders import router as builders_router, reviews_router
from app.routers.projects import router as projects_router, milestones_router, payments_router
app.include_router(auth_router, prefix="/api")
app.include_router(builders_router, prefix="/api")
app.include_router(reviews_router, prefix="/api")
app.include_router(projects_router, prefix="/api")
app.include_router(milestones_router, prefix="/api")
app.include_router(payments_router, prefix="/api")


# ── Health-check ──────────────────────────────────────────────
@app.get("/api/health", tags=["Health"])
async def health_check():
    """Returns service status + confirms DB is reachable."""
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception:
        db_status = "unreachable"

    return {
        "status": "healthy",
        "service": "BuildConnect API",
        "version": "0.1.0",
        "database": db_status,
    }
