"""Tests for deterministic readiness scoring."""

from __future__ import annotations

from app.schemas import AnalysisResult, Contradiction, ContradictionSide, Finding
from app.services.scoring import compute_readiness_score


def _finding(
    fid: str,
    category: str,
    label: str,
    status: str = "accepted",
    impact: str = "medium",
) -> Finding:
    return Finding(
        id=fid,
        category=category,  # type: ignore[arg-type]
        text=f"{category} detail",
        label=label,  # type: ignore[arg-type]
        source_quote="quote" if label == "STATED" else None,
        rationale="rationale",
        impact=impact,  # type: ignore[arg-type]
        status=status,  # type: ignore[arg-type]
    )


def test_caps_score_at_70_when_any_critical_category_is_unknown():
    analysis = AnalysisResult(
        project_summary="Almost complete except budget",
        findings=[
            _finding("f_1", "deliverable", "STATED", "accepted"),
            _finding("f_2", "timeline", "STATED", "accepted"),
            _finding("f_3", "audience", "STATED", "accepted"),
            _finding("f_4", "approval", "STATED", "accepted"),
            _finding("f_5", "budget", "UNKNOWN", "pending", "high"),
        ],
        rewrites=[],
        contradictions=[],
        gaps=[],
        clarification_points=[],
    )
    readiness = compute_readiness_score(analysis)
    assert readiness.score <= 70
    assert "capped at 70" in readiness.explanation


def test_complete_brief_scores_ready_band():
    analysis = AnalysisResult(
        project_summary="Complete brief",
        findings=[
            _finding("f_1", "deliverable", "STATED", "accepted"),
            _finding("f_2", "timeline", "STATED", "accepted"),
            _finding("f_3", "audience", "STATED", "accepted"),
            _finding("f_4", "approval", "STATED", "accepted"),
            _finding("f_5", "budget", "STATED", "accepted"),
        ],
        rewrites=[],
        contradictions=[],
        gaps=[],
        clarification_points=[],
    )
    readiness = compute_readiness_score(analysis)
    assert readiness.score == 100
    assert readiness.band == "Ready"


def test_dismissing_contradiction_and_accepting_confirm_increases_score():
    contradiction = Contradiction(
        id="c_1",
        statement_a=ContradictionSide(text="A", quote="one page"),
        statement_b=ContradictionSide(text="B", quote="blog and shop"),
        explanation="Scope mismatch",
        severity="high",
        suggested_action="Pick multi-page",
        dismissed=False,
    )
    confirm_finding = _finding("f_2", "timeline", "SUGGESTED_CONFIRM", "pending", "high")
    analysis = AnalysisResult(
        project_summary="Test",
        findings=[
            _finding("f_1", "deliverable", "STATED", "accepted"),
            _finding("f_3", "audience", "STATED", "accepted"),
            _finding("f_4", "approval", "STATED", "accepted"),
            _finding("f_5", "budget", "STATED", "accepted"),
            confirm_finding,
        ],
        rewrites=[],
        contradictions=[contradiction],
        gaps=[],
        clarification_points=[],
    )
    before = compute_readiness_score(analysis).score

    contradiction.dismissed = True
    confirm_finding.status = "accepted"
    after = compute_readiness_score(analysis).score

    assert after > before
