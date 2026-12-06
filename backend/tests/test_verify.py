"""Tests for evidence-quote verification and protected-field enforcement."""

from __future__ import annotations

from app.schemas import (
    AIAnalysisPayload,
    AIContradiction,
    AIFinding,
)
from app.services.verify import quote_appears_in_text, verify_and_build_analysis


def test_quote_matching_is_case_and_whitespace_insensitive():
    original = "Simple one page,\nwith a   blog and shop."
    assert quote_appears_in_text("simple ONE page, with a blog and shop.", original)
    assert not quote_appears_in_text("enterprise mobile app", original)


def test_downgrades_stated_without_verbatim_quote():
    original = "Need a modern website for our bakery."
    payload = AIAnalysisPayload(
        project_summary="Bakery website",
        findings=[
            AIFinding(
                category="feature",
                text="Online loyalty program with mobile push notifications.",
                label="STATED",
                source_quote="loyalty program with push notifications",
                rationale="Hallucinated by model.",
                impact="high",
            ),
            AIFinding(
                category="budget",
                text="Budget is $5,000.",
                label="STATED",
                source_quote="$5,000 fixed",
                rationale="Hallucinated budget.",
                impact="high",
            ),
        ],
        rewrites=[],
        contradictions=[],
        gaps=[],
        clarification_points=[],
    )

    verified = verify_and_build_analysis(payload, original)
    f_feature, f_budget = verified.findings

    assert f_feature.label == "SUGGESTED_CONFIRM"
    assert f_feature.source_quote is None
    assert f_feature.status == "pending"
    assert f_feature.verification_note is not None

    assert f_budget.label == "UNKNOWN"
    assert f_budget.source_quote is None
    assert f_budget.status == "pending"


def test_protected_fields_cannot_be_assumed_and_suggested_confirm_starts_pending():
    original = "Need a website for my studio."
    payload = AIAnalysisPayload(
        project_summary="Studio site",
        findings=[
            AIFinding(
                category="budget",
                text="Standard $3,000 budget.",
                label="ASSUMED",
                source_quote=None,
                rationale="Guessed budget.",
                impact="high",
            ),
            AIFinding(
                category="timeline",
                text="Timeline not specified by client.",
                label="ASSUMED",
                source_quote=None,
                rationale="Missing timeline.",
                impact="high",
            ),
            AIFinding(
                category="approval",
                text="Founder approves each milestone.",
                label="ASSUMED",
                source_quote=None,
                rationale="Assumed approver.",
                impact="medium",
            ),
            AIFinding(
                category="functional_requirement",
                text="Responsive design on mobile.",
                label="ASSUMED",
                source_quote=None,
                rationale="Low-impact baseline.",
                impact="low",
            ),
        ],
        rewrites=[],
        contradictions=[
            AIContradiction(
                statement_a="Fake A",
                quote_a="nonexistent quote a",
                statement_b="Fake B",
                quote_b="nonexistent quote b",
                explanation="Should be dropped.",
                severity="high",
                suggested_action="None",
            )
        ],
        gaps=[],
        clarification_points=[],
    )

    verified = verify_and_build_analysis(payload, original)
    f_budget, f_timeline, f_approval, f_resp = verified.findings

    assert f_budget.label == "SUGGESTED_CONFIRM"
    assert f_budget.status == "pending"
    assert f_timeline.label == "UNKNOWN"
    assert f_timeline.status == "pending"
    assert f_approval.label == "SUGGESTED_CONFIRM"
    assert f_approval.status == "pending"

    # Non-protected low-impact ASSUMED stays ASSUMED and accepted
    assert f_resp.label == "ASSUMED"
    assert f_resp.status == "accepted"

    # Hallucinated contradiction with neither quote present is dropped
    assert verified.contradictions == []
