"""Routes for client request analysis and interactive finding/contradiction updates."""

from __future__ import annotations

import uuid
from fastapi import APIRouter, HTTPException

from ..config import get_settings
from ..db import get_analysis_record, save_analysis, update_analysis_state, utc_now_iso
from ..schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    ContradictionPatchRequest,
    ContradictionPatchResponse,
    FindingPatchRequest,
    FindingPatchResponse,
)
from ..services.ai_client import AIServiceError, analyze_with_ai
from ..services.rules import run_deterministic_rules
from ..services.sanitize import InputValidationError, sanitize_client_text
from ..services.scoring import compute_readiness_score
from ..services.verify import verify_and_build_analysis

router = APIRouter(prefix="/api", tags=["analysis"])


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze_request(body: AnalyzeRequest) -> AnalyzeResponse:
    """Run the full BriefReady analysis pipeline on a raw client request."""
    settings = get_settings()

    try:
        cleaned_text = sanitize_client_text(body.text, max_chars=settings.max_input_chars)
    except InputValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    rule_result = run_deterministic_rules(cleaned_text)

    try:
        ai_payload, mock_used, model_used = analyze_with_ai(
            sanitized_text=cleaned_text,
            rules=rule_result,
            settings=settings,
        )
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    analysis = verify_and_build_analysis(ai_payload, cleaned_text)
    readiness = compute_readiness_score(analysis)

    analysis_id = f"an_{uuid.uuid4().hex[:12]}"
    created_at = utc_now_iso()

    save_analysis(
        analysis_id=analysis_id,
        created_at=created_at,
        original_text=cleaned_text,
        analysis=analysis,
        readiness=readiness,
        rule_hints=rule_result.hints,
        mock_used=mock_used,
        model_used=model_used,
    )

    return AnalyzeResponse(
        analysis_id=analysis_id,
        created_at=created_at,
        original_text=cleaned_text,
        analysis=analysis,
        readiness=readiness,
        rule_hints=rule_result.hints,
        mock_used=mock_used,
        model_used=model_used,
    )


@router.get("/analysis/{analysis_id}", response_model=AnalyzeResponse)
def get_analysis(analysis_id: str) -> AnalyzeResponse:
    """Retrieve a saved analysis by ID."""
    record = get_analysis_record(analysis_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Analysis not found.")
    return AnalyzeResponse(**{k: v for k, v in record.items() if k != "updated_at"})


@router.patch("/analysis/{analysis_id}/findings/{finding_id}", response_model=FindingPatchResponse)
def patch_finding(
    analysis_id: str,
    finding_id: str,
    body: FindingPatchRequest,
) -> FindingPatchResponse:
    """Accept, reject, or edit a finding and recompute the readiness score."""
    record = get_analysis_record(analysis_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Analysis not found.")

    analysis = record["analysis"]
    target_finding = None
    for finding in analysis.findings:
        if finding.id == finding_id:
            target_finding = finding
            break

    if target_finding is None:
        raise HTTPException(status_code=404, detail="Finding not found.")

    if body.action == "accept":
        target_finding.status = "accepted"
    elif body.action == "reject":
        target_finding.status = "rejected"
    elif body.action == "edit":
        target_finding.status = "edited"
        target_finding.user_edited_text = body.edited_text

    readiness = compute_readiness_score(analysis)
    update_analysis_state(analysis_id, analysis, readiness)

    return FindingPatchResponse(finding=target_finding, readiness=readiness)


@router.patch(
    "/analysis/{analysis_id}/contradictions/{contradiction_id}",
    response_model=ContradictionPatchResponse,
)
def patch_contradiction(
    analysis_id: str,
    contradiction_id: str,
    body: ContradictionPatchRequest,
) -> ContradictionPatchResponse:
    """Dismiss or restore a contradiction and recompute the readiness score."""
    record = get_analysis_record(analysis_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Analysis not found.")

    analysis = record["analysis"]
    target_contradiction = None
    for item in analysis.contradictions:
        if item.id == contradiction_id:
            target_contradiction = item
            break

    if target_contradiction is None:
        raise HTTPException(status_code=404, detail="Contradiction not found.")

    target_contradiction.dismissed = body.dismissed
    readiness = compute_readiness_score(analysis)
    update_analysis_state(analysis_id, analysis, readiness)

    return ContradictionPatchResponse(contradiction=target_contradiction, readiness=readiness)
