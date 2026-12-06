"""Routes for listing past analyses."""

from __future__ import annotations

from fastapi import APIRouter

from ..db import list_history
from ..schemas import HistoryListResponse

router = APIRouter(prefix="/api", tags=["history"])


@router.get("/history", response_model=HistoryListResponse)
def get_history() -> HistoryListResponse:
    """List past analyses with readiness score and summary."""
    return HistoryListResponse(items=list_history())
