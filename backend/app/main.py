"""BriefReady FastAPI entrypoint."""

from __future__ import annotations

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .db import check_db_health, init_db
from .routers import analyze, brief, export, history
from .schemas import HealthResponse


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite schema on startup."""
    init_db()
    yield


def create_app() -> FastAPI:
    """Build and configure the FastAPI application."""
    settings = get_settings()

    app = FastAPI(
        title="BriefReady API",
        description="Fill, Don't Ask — AI-powered project brief intelligence for freelancers.",
        version="0.1.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(analyze.router)
    app.include_router(brief.router)
    app.include_router(export.router)
    app.include_router(history.router)

    @app.get("/api/health", response_model=HealthResponse, tags=["health"])
    def health_check() -> HealthResponse:
        cfg = get_settings()
        db_status = check_db_health()
        return HealthResponse(
            status="ok",
            mock_ai=cfg.mock_ai,
            model="mock-ai-local" if cfg.mock_ai else cfg.groq_model,
            database=db_status,
        )

    return app


app = create_app()
