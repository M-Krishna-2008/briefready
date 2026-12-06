"""Assemble the 13-section structured project brief from curated analysis data."""

from __future__ import annotations

import uuid
from typing import Iterable

from ..db import utc_now_iso
from ..schemas import AnalysisResult, Brief, BriefItem, BriefSection, Finding


def _effective_text(finding: Finding) -> str:
    return (finding.user_edited_text or finding.text).strip()


def _item_from_finding(counter: list[int], finding: Finding) -> BriefItem:
    counter[0] += 1
    return BriefItem(
        id=f"bi_{counter[0]}",
        text=_effective_text(finding),
        label=finding.label,
        source_finding_id=finding.id,
    )


def _new_item(counter: list[int], text: str, label: str = "ASSUMED") -> BriefItem:
    counter[0] += 1
    return BriefItem(
        id=f"bi_{counter[0]}",
        text=text.strip(),
        label=label,  # type: ignore[arg-type]
        source_finding_id=None,
    )


def build_brief_from_analysis(
    analysis_id: str,
    analysis: AnalysisResult,
    title: str | None = None,
) -> Brief:
    """Construct all 13 sections of a BriefReady document from verified + edited findings."""
    counter = [0]
    active_findings = [f for f in analysis.findings if f.status != "rejected"]

    confirmed = [
        f
        for f in active_findings
        if f.status in ("accepted", "edited")
        and f.label in ("STATED", "ASSUMED", "SUGGESTED_CONFIRM")
    ]

    def items_for_categories(categories: Iterable[str]) -> list[BriefItem]:
        cat_set = set(categories)
        return [_item_from_finding(counter, f) for f in confirmed if f.category in cat_set]

    # 1. Project overview
    overview_items = [_new_item(counter, analysis.project_summary, label="STATED")]
    if analysis.rewrites:
        overview_items.append(
            _new_item(
                counter,
                f"Clarity summary: {analysis.rewrites[0].clear_text}",
                label="ASSUMED",
            )
        )

    # 2. Goals and objectives
    goals_items = items_for_categories({"goal", "success_criteria"})

    # 3. Target audience
    audience_items = items_for_categories({"audience"})

    # 4. Deliverables
    deliverables_items = items_for_categories({"deliverable", "feature"})

    # 5. Functional requirements
    functional_items = items_for_categories({"functional_requirement"})

    # 6. Constraints and dependencies
    constraints_items = items_for_categories(
        {"constraint", "dependency", "asset", "exclusion", "responsibility"}
    )

    # 7. Timeline
    timeline_items = items_for_categories({"timeline"})

    # 8. Budget (only if provided / confirmed)
    budget_items = items_for_categories({"budget"})

    # 9. Assumptions (surface all active ASSUMED findings clearly)
    assumption_items = [
        _item_from_finding(counter, f)
        for f in confirmed
        if f.label == "ASSUMED"
    ]

    # 10. Suggested decisions (pending SUGGESTED_CONFIRM items requiring approval)
    suggested_items = [
        _item_from_finding(counter, f)
        for f in active_findings
        if f.label == "SUGGESTED_CONFIRM" and f.status == "pending"
    ]

    # 11. Missing information (UNKNOWN findings + missing/ambiguous gaps)
    missing_items = [
        _item_from_finding(counter, f)
        for f in active_findings
        if f.label == "UNKNOWN"
    ]
    existing_missing_texts = {item.text.lower() for item in missing_items}
    for gap in analysis.gaps:
        if gap.kind in ("missing", "ambiguous") and gap.description.lower() not in existing_missing_texts:
            missing_items.append(_new_item(counter, gap.description, label="UNKNOWN"))
            existing_missing_texts.add(gap.description.lower())

    # 12. Unresolved questions
    question_items = [
        _new_item(
            counter,
            f"{cp.question} — Why it matters: {cp.why_it_matters}",
            label="UNKNOWN" if cp.blocking else "SUGGESTED_CONFIRM",
        )
        for cp in analysis.clarification_points
    ]

    # 13. Acceptance criteria
    acceptance_items = items_for_categories({"approval", "success_criteria"})
    if not acceptance_items and deliverables_items:
        acceptance_items.append(
            _new_item(
                counter,
                "All listed deliverables match the confirmed brief, pass responsive QA, and receive written sign-off from the designated approver.",
                label="ASSUMED",
            )
        )

    sections = [
        BriefSection(
            number=1,
            key="project_overview",
            title="Project overview",
            description="High-level summary of the engagement and core direction.",
            items=overview_items,
        ),
        BriefSection(
            number=2,
            key="goals_and_objectives",
            title="Goals and objectives",
            description="Business and user outcomes this project aims to achieve.",
            items=goals_items,
        ),
        BriefSection(
            number=3,
            key="target_audience",
            title="Target audience",
            description="Intended end users, buyers, or readers.",
            items=audience_items,
        ),
        BriefSection(
            number=4,
            key="deliverables",
            title="Deliverables",
            description="Concrete outputs and included features.",
            items=deliverables_items,
        ),
        BriefSection(
            number=5,
            key="functional_requirements",
            title="Functional requirements",
            description="Technical and operational behaviors required by the deliverables.",
            items=functional_items,
        ),
        BriefSection(
            number=6,
            key="constraints_and_dependencies",
            title="Constraints and dependencies",
            description="Client assets, off-channel references, responsibilities, and exclusions.",
            items=constraints_items,
        ),
        BriefSection(
            number=7,
            key="timeline",
            title="Timeline",
            description="Target dates, urgency constraints, and confirmed milestones.",
            items=timeline_items,
        ),
        BriefSection(
            number=8,
            key="budget",
            title="Budget",
            description="Included only when budget or pricing terms were provided or confirmed.",
            items=budget_items,
        ),
        BriefSection(
            number=9,
            key="assumptions",
            title="Assumptions",
            description="Low-impact baseline details filled in automatically; editable.",
            items=assumption_items,
        ),
        BriefSection(
            number=10,
            key="suggested_decisions",
            title="Suggested decisions",
            description="Scope, cost, or responsibility recommendations awaiting human approval.",
            items=suggested_items,
        ),
        BriefSection(
            number=11,
            key="missing_information",
            title="Missing information",
            description="Essential details that could not be safely determined from the request.",
            items=missing_items,
        ),
        BriefSection(
            number=12,
            key="unresolved_questions",
            title="Unresolved questions",
            description="Minimal set of blocking questions that genuinely need client or stakeholder input.",
            items=question_items,
        ),
        BriefSection(
            number=13,
            key="acceptance_criteria",
            title="Acceptance criteria",
            description="Conditions and sign-off rules for considering the work complete.",
            items=acceptance_items,
        ),
    ]

    now = utc_now_iso()
    derived_title = (title or "").strip()
    if not derived_title:
        summary_short = analysis.project_summary.split(".")[0].strip()
        if len(summary_short) > 72:
            summary_short = summary_short[:69].rsplit(" ", 1)[0] + "..."
        derived_title = summary_short or "Project Brief"

    return Brief(
        brief_id=f"br_{uuid.uuid4().hex[:12]}",
        analysis_id=analysis_id,
        title=derived_title,
        created_at=now,
        updated_at=now,
        sections=sections,
    )


def brief_to_markdown(brief: Brief) -> str:
    """Render a 13-section Brief to clean Markdown with inline provenance labels."""
    lines: list[str] = [f"# {brief.title}", ""]
    for section in brief.sections:
        lines.append(f"## {section.number}. {section.title}")
        if not section.items:
            if section.key == "budget":
                lines.append("_Not provided by client._")
            else:
                lines.append("_None recorded._")
        else:
            for item in section.items:
                lines.append(f"- **[{item.label}]** {item.text}")
        lines.append("")
    return "\n".join(lines).strip() + "\n"
