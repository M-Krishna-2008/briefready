"""Deterministic readiness scoring computed purely in Python code."""

from __future__ import annotations

from ..schemas import AnalysisResult, ReadinessBand, ReadinessScore

CRITICAL_CATEGORIES = {"deliverable", "timeline", "budget", "audience", "approval"}

CATEGORY_DISPLAY_NAMES = {
    "deliverable": "Deliverables",
    "timeline": "Timeline / deadline",
    "budget": "Budget",
    "audience": "Target audience",
    "approval": "Approver / sign-off",
}


def _score_to_band(score: int) -> ReadinessBand:
    if score < 40:
        return "Not ready"
    if score < 65:
        return "Needs decisions"
    if score < 85:
        return "Almost ready"
    return "Ready"


def compute_readiness_score(analysis: AnalysisResult) -> ReadinessScore:
    """Compute a conservative readiness score (0-100) from verified findings and contradictions.

    Never lets the score imply false certainty:
    - Caps score at 70 if any critical category is UNKNOWN or completely unconfirmed.
    - Deducts weighted penalties for UNKNOWN items, pending SUGGESTED_CONFIRM items,
      active contradictions, and high-severity missing gaps.
    """
    score = 100
    missing: list[str] = []
    unresolved_decisions: list[str] = []
    risks: list[str] = []
    critical_unknown_triggered = False

    # Track whether critical categories have at least one accepted/edited finding
    confirmed_critical: set[str] = set()
    unknown_critical: set[str] = set()

    unknown_non_critical_penalty = 0
    pending_confirm_penalty = 0

    for finding in analysis.findings:
        effective_text = (finding.user_edited_text or finding.text).strip()

        if finding.status == "rejected":
            continue

        if finding.label == "UNKNOWN" and finding.status == "pending":
            if finding.category in CRITICAL_CATEGORIES:
                unknown_critical.add(finding.category)
                critical_unknown_triggered = True
                score -= 12
                missing.append(f"{CATEGORY_DISPLAY_NAMES[finding.category]}: {effective_text}")
            else:
                if unknown_non_critical_penalty < 18:
                    score -= 6
                    unknown_non_critical_penalty += 6
                missing.append(effective_text)

        elif finding.label == "SUGGESTED_CONFIRM" and finding.status == "pending":
            penalty = {"high": 7, "medium": 5, "low": 3}[finding.impact]
            if pending_confirm_penalty < 28:
                score -= penalty
                pending_confirm_penalty += penalty
            unresolved_decisions.append(effective_text)

        elif finding.status in ("accepted", "edited") and finding.category in CRITICAL_CATEGORIES:
            confirmed_critical.add(finding.category)

    # Check if any critical category is completely absent from accepted findings
    for cat in sorted(CRITICAL_CATEGORIES):
        if cat not in confirmed_critical and cat not in unknown_critical:
            # Check if there's a pending SUGGESTED_CONFIRM covering it; otherwise mark missing
            has_pending_confirm = any(
                f.category == cat and f.label == "SUGGESTED_CONFIRM" and f.status == "pending"
                for f in analysis.findings
            )
            if not has_pending_confirm:
                critical_unknown_triggered = True
                score -= 10
                missing.append(f"{CATEGORY_DISPLAY_NAMES[cat]} is missing from the brief.")

    # Deduct for active (undismissed) contradictions
    for contradiction in analysis.contradictions:
        if contradiction.dismissed:
            continue
        penalty = {"high": 14, "medium": 8, "low": 4}[contradiction.severity]
        score -= penalty
        risks.append(f"Contradiction ({contradiction.severity}): {contradiction.explanation}")

    # Deduct slightly for high-severity ambiguity/missing gaps not already covered
    gap_penalty = 0
    for gap in analysis.gaps:
        if gap.severity == "high" and gap_penalty < 12:
            score -= 4
            gap_penalty += 4
            if gap.kind == "missing" and gap.description not in missing:
                missing.append(gap.description)
            elif gap.kind in ("ambiguous", "vague"):
                risks.append(gap.description)

    # Blocking clarification points not yet resolved by confirmations
    for cp in analysis.clarification_points:
        if cp.blocking and cp.question not in unresolved_decisions:
            unresolved_decisions.append(cp.question)

    score = max(0, min(100, score))

    capped_note = ""
    if critical_unknown_triggered and score > 70:
        score = 70
        capped_note = " Score capped at 70 because one or more critical categories remain unknown."

    band = _score_to_band(score)

    active_contradictions = sum(1 for c in analysis.contradictions if not c.dismissed)
    pending_confirms = sum(
        1 for f in analysis.findings if f.label == "SUGGESTED_CONFIRM" and f.status == "pending"
    )
    unknown_count = sum(
        1 for f in analysis.findings if f.label == "UNKNOWN" and f.status == "pending"
    )

    explanation = (
        f"Readiness is {score}/100 ({band}): "
        f"{unknown_count} unknown item(s), {pending_confirms} pending confirmation(s), "
        f"and {active_contradictions} active contradiction(s)."
        f"{capped_note}"
    )

    return ReadinessScore(
        score=score,
        band=band,
        missing=missing[:8],
        unresolved_decisions=unresolved_decisions[:8],
        risks=risks[:8],
        explanation=explanation,
    )
