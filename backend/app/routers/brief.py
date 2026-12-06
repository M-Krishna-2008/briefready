"""Routes for building, reading, and updating 13-section project briefs."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..db import get_analysis_record, get_brief_record, save_brief, utc_now_iso
from ..schemas import Brief, BriefBuildRequest, BriefUpdateRequest
from ..services.brief_builder import build_brief_from_analysis

router = APIRouter(prefix="/api", tags=["brief"])


@router.post("/analysis/{analysis_id}/brief", response_model=Brief)
def create_brief(analysis_id: str, body: BriefBuildRequest | None = None) -> Brief:
    """Build and persist the 13-section project brief from accepted and edited analysis data."""
    record = get_analysis_record(analysis_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Analysis not found.")

    brief = build_brief_from_analysis(
        analysis_id=analysis_id,
        analysis=record["analysis"],
        title=body.title if body else None,
    )
    save_brief(brief)
    return brief


@router.get("/brief/{brief_id}", response_model=Brief)
def read_brief(brief_id: str) -> Brief:
    """Fetch a saved project brief by ID."""
    brief = get_brief_record(brief_id)
    if brief is None:
        raise HTTPException(status_code=404, detail="Brief not found.")
    return brief


@router.put("/brief/{brief_id}", response_model=Brief)
def update_brief(brief_id: str, body: BriefUpdateRequest) -> Brief:
    """Persist inline user edits to a 13-section brief."""
    existing = get_brief_record(brief_id)
    if existing is None:
        raise HTTPException(status_code=404, detail="Brief not found.")

    updated = Brief(
        brief_id=existing.brief_id,
        analysis_id=existing.analysis_id,
        title=body.title.strip() if body.title and body.title.strip() else existing.title,
        created_at=existing.created_at,
        updated_at=utc_now_iso(),
        sections=body.sections,
    )
    save_brief(updated)
    return updated
