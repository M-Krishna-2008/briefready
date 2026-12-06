"""Route for exporting a project brief as a ReportLab PDF."""

from __future__ import annotations

from io import BytesIO
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from ..db import get_brief_record
from ..services.pdf_export import generate_brief_pdf

router = APIRouter(prefix="/api", tags=["export"])


@router.get("/brief/{brief_id}/pdf")
def export_brief_pdf(brief_id: str) -> StreamingResponse:
    """Generate and stream a downloadable PDF for a saved project brief."""
    brief = get_brief_record(brief_id)
    if brief is None:
        raise HTTPException(status_code=404, detail="Brief not found.")

    pdf_bytes = generate_brief_pdf(brief)
    filename = f"briefready-{brief.brief_id}.pdf"
    return StreamingResponse(
        BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
