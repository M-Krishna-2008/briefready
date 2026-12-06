"""Single source of truth for BriefReady Pydantic v2 schemas.

Defines:
- Core domain enums/literals (labels, categories, impacts, statuses, bands)
- Flat AI-facing output schemas for Groq Structured Outputs (json_schema / json_object)
- Enriched server-side analysis, readiness, brief, and API request/response schemas
- Helper to build a Groq-compatible JSON schema without exotic schema constructs
"""

from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator


# ---------------------------------------------------------------------------
# Core domain literals
# ---------------------------------------------------------------------------

FindingLabel = Literal["STATED", "ASSUMED", "SUGGESTED_CONFIRM", "UNKNOWN"]

FindingCategory = Literal[
    "goal",
    "audience",
    "deliverable",
    "functional_requirement",
    "feature",
    "budget",
    "timeline",
    "constraint",
    "responsibility",
    "dependency",
    "success_criteria",
    "asset",
    "approval",
    "exclusion",
]

ImpactLevel = Literal["low", "medium", "high"]
FindingStatus = Literal["pending", "accepted", "rejected", "edited"]
GapKind = Literal["missing", "ambiguous", "vague"]
ReadinessBand = Literal["Not ready", "Needs decisions", "Almost ready", "Ready"]


# ---------------------------------------------------------------------------
# AI-facing flat schemas (sent to Groq Structured Outputs)
# Keep flat, all properties required, no server-only IDs or user edit fields.
# ---------------------------------------------------------------------------


class AIFinding(BaseModel):
    """Single finding extracted or inferred by the LLM."""

    model_config = ConfigDict(extra="forbid")

    category: FindingCategory
    text: str = Field(..., min_length=1)
    label: FindingLabel
    source_quote: Optional[str] = None
    rationale: str = Field(..., min_length=1)
    impact: ImpactLevel


class AIRewrite(BaseModel):
    """Clarified rewrite of an ambiguous client phrase."""

    model_config = ConfigDict(extra="forbid")

    original_phrase: str = Field(..., min_length=1)
    clear_text: str = Field(..., min_length=1)
    related_category: Optional[FindingCategory] = None


class AIContradiction(BaseModel):
    """Conflict detected between two statements in the client request."""

    model_config = ConfigDict(extra="forbid")

    statement_a: str = Field(..., min_length=1)
    quote_a: str = Field(..., min_length=1)
    statement_b: str = Field(..., min_length=1)
    quote_b: str = Field(..., min_length=1)
    explanation: str = Field(..., min_length=1)
    severity: ImpactLevel
    suggested_action: str = Field(..., min_length=1)


class AIGapItem(BaseModel):
    """Missing, ambiguous, or vague element detected in the request."""

    model_config = ConfigDict(extra="forbid")

    kind: GapKind
    description: str = Field(..., min_length=1)
    severity: ImpactLevel


class AIClarificationPoint(BaseModel):
    """Essential decision or question that genuinely requires human input."""

    model_config = ConfigDict(extra="forbid")

    question: str = Field(..., min_length=1)
    why_it_matters: str = Field(..., min_length=1)
    blocking: bool


class AIAnalysisPayload(BaseModel):
    """Top-level structured output returned by the LLM before server verification."""

    model_config = ConfigDict(extra="forbid")

    project_summary: str = Field(..., min_length=1)
    findings: list[AIFinding]
    rewrites: list[AIRewrite]
    contradictions: list[AIContradiction]
    gaps: list[AIGapItem]
    clarification_points: list[AIClarificationPoint]


def _inline_schema_refs(node: Any, defs: dict[str, Any]) -> Any:
    """Recursively inline $defs references and enforce Groq-friendly object constraints."""
    if isinstance(node, list):
        return [_inline_schema_refs(item, defs) for item in node]
    if not isinstance(node, dict):
        return node

    if "$ref" in node:
        ref_name = node["$ref"].split("/")[-1]
        resolved = defs.get(ref_name, {})
        merged = {k: v for k, v in resolved.items()}
        for k, v in node.items():
            if k != "$ref":
                merged[k] = v
        return _inline_schema_refs(merged, defs)

    cleaned: dict[str, Any] = {}
    for key, value in node.items():
        if key in ("$defs", "title"):
            continue
        cleaned[key] = _inline_schema_refs(value, defs)

    if cleaned.get("type") == "object" and "properties" in cleaned:
        cleaned["required"] = list(cleaned["properties"].keys())
        cleaned["additionalProperties"] = False

    return cleaned


def get_ai_json_schema() -> dict[str, Any]:
    """Build a flat, inlined JSON schema from AIAnalysisPayload for Groq Structured Outputs."""
    raw = AIAnalysisPayload.model_json_schema()
    defs = raw.get("$defs", {})
    return _inline_schema_refs(raw, defs)


# ---------------------------------------------------------------------------
# Server-side & API domain models
# ---------------------------------------------------------------------------


class Finding(BaseModel):
    """Verified finding stored in DB and surfaced to the frontend."""

    id: str
    category: FindingCategory
    text: str
    label: FindingLabel
    source_quote: Optional[str] = None
    rationale: str
    impact: ImpactLevel
    status: FindingStatus = "pending"
    user_edited_text: Optional[str] = None
    verification_note: Optional[str] = None


class Rewrite(BaseModel):
    """Faithful clarity rewrite linked optionally to a finding."""

    id: str
    original_phrase: str
    clear_text: str
    finding_id: Optional[str] = None


class ContradictionSide(BaseModel):
    """One half of a contradiction with its verbatim quote."""

    text: str
    quote: str


class Contradiction(BaseModel):
    """Verified contradiction between two parts of the client input."""

    id: str
    statement_a: ContradictionSide
    statement_b: ContradictionSide
    explanation: str
    severity: ImpactLevel
    suggested_action: str
    dismissed: bool = False


class GapItem(BaseModel):
    """Identified gap, ambiguity, or vagueness."""

    id: str
    kind: GapKind
    description: str
    severity: ImpactLevel


class ClarificationPoint(BaseModel):
    """Essential unresolved decision requiring human input."""

    id: str
    question: str
    why_it_matters: str
    blocking: bool


class AnalysisResult(BaseModel):
    """Complete verified analysis payload."""

    findings: list[Finding]
    rewrites: list[Rewrite]
    contradictions: list[Contradiction]
    gaps: list[GapItem]
    clarification_points: list[ClarificationPoint]
    project_summary: str


class ReadinessScore(BaseModel):
    """Deterministic readiness assessment computed in code."""

    score: int = Field(..., ge=0, le=100)
    band: ReadinessBand
    missing: list[str]
    unresolved_decisions: list[str]
    risks: list[str]
    explanation: str


class BriefItem(BaseModel):
    """Individual line item inside a brief section, preserving its provenance label."""

    id: str
    text: str
    label: FindingLabel
    source_finding_id: Optional[str] = None


class BriefSection(BaseModel):
    """One of the 13 standard BriefReady document sections."""

    number: int = Field(..., ge=1, le=13)
    key: str
    title: str
    description: str = ""
    items: list[BriefItem] = Field(default_factory=list)


class Brief(BaseModel):
    """Complete 13-section structured project brief."""

    brief_id: str
    analysis_id: str
    title: str
    created_at: str
    updated_at: str
    sections: list[BriefSection]


# ---------------------------------------------------------------------------
# HTTP Request / Response schemas
# ---------------------------------------------------------------------------


class AnalyzeRequest(BaseModel):
    """Request body for POST /api/analyze."""

    text: str = Field(..., description="Raw client message, email, or call notes.")

    @field_validator("text")
    @classmethod
    def check_non_empty(cls, value: str) -> str:
        if not value or not value.strip():
            raise ValueError("Client request text cannot be empty.")
        return value


class AnalyzeResponse(BaseModel):
    """Response body for POST /api/analyze and GET /api/analysis/{id}."""

    analysis_id: str
    created_at: str
    original_text: str
    analysis: AnalysisResult
    readiness: ReadinessScore
    rule_hints: list[str] = Field(default_factory=list)
    mock_used: bool = False
    model_used: str = ""


class FindingPatchRequest(BaseModel):
    """Request body for PATCH /api/analysis/{id}/findings/{fid}."""

    action: Literal["accept", "reject", "edit"]
    edited_text: Optional[str] = None

    @field_validator("edited_text")
    @classmethod
    def validate_edit_text(cls, value: Optional[str], info: Any) -> Optional[str]:
        if info.data.get("action") == "edit":
            if not value or not value.strip():
                raise ValueError("edited_text is required when action is 'edit'.")
            return value.strip()
        return value


class FindingPatchResponse(BaseModel):
    """Updated finding and recalculated readiness score."""

    finding: Finding
    readiness: ReadinessScore


class ContradictionPatchRequest(BaseModel):
    """Request body for PATCH /api/analysis/{id}/contradictions/{cid}."""

    dismissed: bool


class ContradictionPatchResponse(BaseModel):
    """Updated contradiction and recalculated readiness score."""

    contradiction: Contradiction
    readiness: ReadinessScore


class BriefBuildRequest(BaseModel):
    """Optional overrides when generating a brief from an analysis."""

    title: Optional[str] = None


class BriefUpdateRequest(BaseModel):
    """Request body for PUT /api/brief/{id}."""

    title: Optional[str] = None
    sections: list[BriefSection]


class HistoryItem(BaseModel):
    """Summary entry for GET /api/history."""

    analysis_id: str
    created_at: str
    project_summary: str
    original_text_preview: str
    score: int
    band: ReadinessBand
    brief_id: Optional[str] = None


class HistoryListResponse(BaseModel):
    """Response body for GET /api/history."""

    items: list[HistoryItem]


class HealthResponse(BaseModel):
    """Response body for GET /api/health."""

    status: str
    mock_ai: bool
    model: str
    database: str
