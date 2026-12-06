"""Server-side evidence verification and protected-field enforcement."""

from __future__ import annotations

import re

from ..schemas import (
    AIAnalysisPayload,
    AnalysisResult,
    ClarificationPoint,
    Contradiction,
    ContradictionSide,
    Finding,
    GapItem,
    Rewrite,
)

PROTECTED_CATEGORIES = {"budget", "timeline", "responsibility", "approval"}

_PROTECTED_TEXT_RE = re.compile(
    r"\b(budget|price|pricing|cost|fee|payment|invoice|retainer|deposit|"
    r"deadline|due date|launch date|timeline|schedule|"
    r"approv(?:e|al|er)|sign[- ]?off|responsibility|owner|deliverable ownership)\b",
    re.IGNORECASE,
)

_WHITESPACE_RE = re.compile(r"\s+")


def _normalize_for_match(text: str) -> str:
    """Normalize whitespace and strip surrounding quote marks for substring matching."""
    cleaned = text.strip().strip('"\'“”‘’`')
    return _WHITESPACE_RE.sub(" ", cleaned).lower()


def quote_appears_in_text(quote: str | None, original_text: str) -> bool:
    """Verify that a claimed source_quote appears in original_text (case/whitespace-insensitive)."""
    if not quote or not quote.strip():
        return False
    norm_quote = _normalize_for_match(quote)
    if len(norm_quote) < 2:
        return False
    norm_original = _WHITESPACE_RE.sub(" ", original_text).lower()
    return norm_quote in norm_original


def _is_protected(category: str, text: str) -> bool:
    return category in PROTECTED_CATEGORIES or bool(_PROTECTED_TEXT_RE.search(text))


def verify_and_build_analysis(
    payload: AIAnalysisPayload,
    original_text: str,
) -> AnalysisResult:
    """Enforce verbatim evidence quotes, protected-field rules, and default statuses."""
    findings: list[Finding] = []
    category_to_first_finding_id: dict[str, str] = {}

    for idx, raw in enumerate(payload.findings, start=1):
        fid = f"f_{idx}"
        label = raw.label
        source_quote = raw.source_quote.strip() if raw.source_quote else None
        notes: list[str] = []

        protected = _is_protected(raw.category, raw.text)
        quote_valid = quote_appears_in_text(source_quote, original_text)

        # (a) Enforce verbatim source_quote on STATED findings
        if label == "STATED" and not quote_valid:
            source_quote = None
            if protected:
                label = "UNKNOWN"
                notes.append(
                    "Downgraded from STATED to UNKNOWN: claimed quote not found verbatim in request (protected field)."
                )
            elif raw.impact == "low":
                label = "ASSUMED"
                notes.append(
                    "Downgraded from STATED to ASSUMED: claimed quote not found verbatim in original text."
                )
            else:
                label = "SUGGESTED_CONFIRM"
                notes.append(
                    "Downgraded from STATED to SUGGESTED_CONFIRM: claimed quote not found verbatim in original text."
                )

        # (b) Enforce protected-field rule: budget, timeline, responsibility, payment, approval can NEVER be ASSUMED
        if label == "ASSUMED" and protected:
            if any(k in raw.text.lower() for k in ("missing", "not specified", "unknown", "unspecified", "unclear")):
                label = "UNKNOWN"
            else:
                label = "SUGGESTED_CONFIRM"
            notes.append(
                f"Protected field ({raw.category}) cannot be ASSUMED; changed to {label}."
            )

        # Non-STATED items shouldn't carry an unverified quote
        if label != "STATED" and source_quote and not quote_valid:
            source_quote = None

        # (c) Enforce default statuses (SUGGESTED_CONFIRM must NEVER be auto-accepted)
        if label in ("SUGGESTED_CONFIRM", "UNKNOWN"):
            status = "pending"
        else:
            status = "accepted"

        finding = Finding(
            id=fid,
            category=raw.category,
            text=raw.text.strip(),
            label=label,
            source_quote=source_quote,
            rationale=raw.rationale.strip(),
            impact=raw.impact,
            status=status,
            user_edited_text=None,
            verification_note=" ".join(notes) if notes else None,
        )
        findings.append(finding)
        category_to_first_finding_id.setdefault(raw.category, fid)

    # Link rewrites to matching findings when possible
    rewrites: list[Rewrite] = []
    for idx, raw_rw in enumerate(payload.rewrites, start=1):
        linked_fid = (
            category_to_first_finding_id.get(raw_rw.related_category)
            if raw_rw.related_category
            else None
        )
        rewrites.append(
            Rewrite(
                id=f"rw_{idx}",
                original_phrase=raw_rw.original_phrase.strip(),
                clear_text=raw_rw.clear_text.strip(),
                finding_id=linked_fid,
            )
        )

    # Verify contradiction quotes against original text
    contradictions: list[Contradiction] = []
    for idx, raw_c in enumerate(payload.contradictions, start=1):
        q_a_valid = quote_appears_in_text(raw_c.quote_a, original_text)
        q_b_valid = quote_appears_in_text(raw_c.quote_b, original_text)
        if not q_a_valid and not q_b_valid:
            # Drop hallucinated contradiction if neither quote exists in input
            continue
        explanation = raw_c.explanation.strip()
        if not (q_a_valid and q_b_valid):
            explanation += " (Note: one quote could not be matched verbatim in the input.)"

        contradictions.append(
            Contradiction(
                id=f"c_{len(contradictions) + 1}",
                statement_a=ContradictionSide(text=raw_c.statement_a.strip(), quote=raw_c.quote_a.strip()),
                statement_b=ContradictionSide(text=raw_c.statement_b.strip(), quote=raw_c.quote_b.strip()),
                explanation=explanation,
                severity=raw_c.severity,
                suggested_action=raw_c.suggested_action.strip(),
                dismissed=False,
            )
        )

    gaps = [
        GapItem(
            id=f"g_{idx}",
            kind=raw_g.kind,
            description=raw_g.description.strip(),
            severity=raw_g.severity,
        )
        for idx, raw_g in enumerate(payload.gaps, start=1)
    ]

    clarification_points = [
        ClarificationPoint(
            id=f"q_{idx}",
            question=raw_q.question.strip(),
            why_it_matters=raw_q.why_it_matters.strip(),
            blocking=raw_q.blocking,
        )
        for idx, raw_q in enumerate(payload.clarification_points, start=1)
    ]

    return AnalysisResult(
        findings=findings,
        rewrites=rewrites,
        contradictions=contradictions,
        gaps=gaps,
        clarification_points=clarification_points,
        project_summary=payload.project_summary.strip(),
    )
