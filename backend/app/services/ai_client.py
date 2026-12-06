"""Groq AI client with structured outputs, json_object fallback, retry, 429 backoff, and mock mode."""

from __future__ import annotations

import json
import logging
import re
import time
from typing import Any

from groq import APIConnectionError, APIStatusError, APITimeoutError, BadRequestError, Groq, RateLimitError
from pydantic import ValidationError

from ..config import Settings, get_settings
from ..schemas import (
    AIAnalysisPayload,
    AIClarificationPoint,
    AIContradiction,
    AIFinding,
    AIGapItem,
    AIRewrite,
    get_ai_json_schema,
)
from .prompts import SYSTEM_PROMPT, build_user_prompt
from .rules import RuleCheckResult

logger = logging.getLogger(__name__)


class AIServiceError(Exception):
    """Error raised when the upstream AI provider fails or is misconfigured."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _extract_json_text(raw_content: str) -> str:
    """Strip optional markdown code fences around JSON output."""
    text = raw_content.strip()
    fence_match = re.match(r"^```(?:json)?\s*(.*?)\s*```$", text, re.DOTALL | re.IGNORECASE)
    if fence_match:
        return fence_match.group(1).strip()
    return text


def _build_mock_payload(text: str, rules: RuleCheckResult) -> AIAnalysisPayload:
    """Return a realistic, quote-accurate canned analysis for MOCK_AI=true."""
    lower = text.lower()

    # Exact match or close match to the canonical Apple website example
    if "apple" in lower and ("one page" in lower or "one-page" in lower or "blog" in lower or "shop" in lower):
        return AIAnalysisPayload(
            project_summary=(
                "Marketing website redesign aiming for an approachable, playful Apple-inspired aesthetic, "
                "with unresolved tension between a single-page layout and full blog + e-commerce features."
            ),
            findings=[
                AIFinding(
                    category="goal",
                    text="Create a clean, visually polished website blending Apple-like minimalism with a playful tone.",
                    label="STATED",
                    source_quote="modern website, like Apple but fun",
                    rationale="Client explicitly named their aesthetic direction, though subjective terms need concrete criteria.",
                    impact="medium",
                ),
                AIFinding(
                    category="deliverable",
                    text="Primary website built as a single-page layout.",
                    label="STATED",
                    source_quote="Simple one page",
                    rationale="Client directly requested a single-page site.",
                    impact="high",
                ),
                AIFinding(
                    category="feature",
                    text="Blog publishing capability and an online shop / product checkout.",
                    label="STATED",
                    source_quote="with a blog and shop",
                    rationale="Client explicitly asked for both blog and e-commerce functionality.",
                    impact="high",
                ),
                AIFinding(
                    category="timeline",
                    text="Client requested delivery 'ASAP' without specifying a calendar deadline.",
                    label="STATED",
                    source_quote="Need it ASAP.",
                    rationale="Urgency was stated verbatim, but no actionable target date or milestone exists.",
                    impact="high",
                ),
                AIFinding(
                    category="dependency",
                    text="Additional requirements referenced from a prior phone call are unavailable in writing.",
                    label="STATED",
                    source_quote="As discussed on call.",
                    rationale="Client assumes undocumented call context is in scope.",
                    impact="high",
                ),
                AIFinding(
                    category="functional_requirement",
                    text="Responsive layout across desktop, tablet, and mobile viewports with HTTPS and baseline SEO meta tags.",
                    label="ASSUMED",
                    source_quote=None,
                    rationale="Standard low-impact web delivery baseline required for any modern site.",
                    impact="low",
                ),
                AIFinding(
                    category="asset",
                    text="Client will supply brand logo, product photos, and initial copy unless copywriting is added to scope.",
                    label="ASSUMED",
                    source_quote=None,
                    rationale="Standard content assumption for web builds; keeps delivery focused on design and build.",
                    impact="low",
                ),
                AIFinding(
                    category="deliverable",
                    text="Use a compact multi-page architecture (Home, Shop, Product, Blog) instead of a literal single page to support e-commerce and articles cleanly.",
                    label="SUGGESTED_CONFIRM",
                    source_quote=None,
                    rationale="A true one-page site cannot cleanly host browsable blog posts and multi-product shop checkout without hurting UX and SEO.",
                    impact="high",
                ),
                AIFinding(
                    category="timeline",
                    text="Propose a 4-week milestone schedule (Week 1 wireframe, Week 2 design, Week 3 build, Week 4 QA & launch) instead of open-ended 'ASAP'.",
                    label="SUGGESTED_CONFIRM",
                    source_quote=None,
                    rationale="Protects both parties against unrealistic turnaround expectations.",
                    impact="high",
                ),
                AIFinding(
                    category="responsibility",
                    text="Client handles product catalog setup, pricing, and Stripe/payment account onboarding; freelancer handles storefront integration.",
                    label="SUGGESTED_CONFIRM",
                    source_quote=None,
                    rationale="Clarifies payment and catalog ownership before build starts.",
                    impact="medium",
                ),
                AIFinding(
                    category="budget",
                    text="Project budget, pricing model, and payment milestones are not specified.",
                    label="UNKNOWN",
                    source_quote=None,
                    rationale="No budget or fee cap was mentioned in the request.",
                    impact="high",
                ),
                AIFinding(
                    category="audience",
                    text="Target customer segment and primary conversion goal are unspecified.",
                    label="UNKNOWN",
                    source_quote=None,
                    rationale="Audience details are needed to calibrate the 'fun' tone and shop layout.",
                    impact="medium",
                ),
                AIFinding(
                    category="approval",
                    text="Final decision-maker and sign-off turnaround expectations are unknown.",
                    label="UNKNOWN",
                    source_quote=None,
                    rationale="No approver or review SLA was named.",
                    impact="medium",
                ),
            ],
            rewrites=[
                AIRewrite(
                    original_phrase="modern website, like Apple but fun",
                    clear_text="Clean, generous-whitespace visual layout inspired by Apple's product presentation, paired with upbeat copy and warm accent colors.",
                    related_category="goal",
                ),
                AIRewrite(
                    original_phrase="Simple one page, with a blog and shop",
                    clear_text="Focused marketing homepage with dedicated routes for Blog posts and a lightweight Shop catalog/checkout.",
                    related_category="deliverable",
                ),
                AIRewrite(
                    original_phrase="Need it ASAP",
                    clear_text="Target launch date to be locked against a milestone schedule upon kickoff.",
                    related_category="timeline",
                ),
                AIRewrite(
                    original_phrase="As discussed on call",
                    clear_text="All deliverables and constraints must be confirmed in this written brief before work begins.",
                    related_category="dependency",
                ),
            ],
            contradictions=[
                AIContradiction(
                    statement_a="Client wants a 'Simple one page' website.",
                    quote_a="Simple one page",
                    statement_b="Client also requires both a blog and an online shop.",
                    quote_b="with a blog and shop",
                    explanation="A single-page site conflicts with a multi-article blog and an e-commerce shop with product pages, cart, and checkout.",
                    severity="high",
                    suggested_action="Confirm a compact multi-page structure (Home + Blog + Shop) or reduce launch scope to a single-page waitlist/teaser first.",
                )
            ],
            gaps=[
                AIGapItem(
                    kind="missing",
                    description="No budget range or payment structure provided.",
                    severity="high",
                ),
                AIGapItem(
                    kind="missing",
                    description="Unwritten requirements referenced from a prior phone call ('As discussed on call').",
                    severity="high",
                ),
                AIGapItem(
                    kind="vague",
                    description="'ASAP' gives no actionable launch date or hard external event deadline.",
                    severity="high",
                ),
                AIGapItem(
                    kind="ambiguous",
                    description="'like Apple but fun' leaves typography, motion, product count, and tone open to interpretation.",
                    severity="medium",
                ),
                AIGapItem(
                    kind="missing",
                    description="Target audience and final approver are omitted.",
                    severity="medium",
                ),
            ],
            clarification_points=[
                AIClarificationPoint(
                    question="Should we structure this as a compact multi-page site (Home, Blog, Shop) or launch a single-page site first and phase the blog/shop?",
                    why_it_matters="Directly determines architecture, timeline, and e-commerce setup cost.",
                    blocking=True,
                ),
                AIClarificationPoint(
                    question="What is your target budget range and preferred launch date?",
                    why_it_matters="A shop + blog build varies significantly by platform (e.g., Shopify vs custom) and turnaround.",
                    blocking=True,
                ),
                AIClarificationPoint(
                    question="Which specific takeaways from our call must be locked into scope, and who gives final sign-off?",
                    why_it_matters="Prevents undocumented expectations and review bottlenecks.",
                    blocking=True,
                ),
            ],
        )

    # Generic fallback mock builder for any other input (e.g. logo, marketing, short, complete)
    findings: list[AIFinding] = []
    rewrites: list[AIRewrite] = []
    contradictions: list[AIContradiction] = []
    gaps: list[AIGapItem] = []
    clarifications: list[AIClarificationPoint] = []

    first_sentence = text.split("\n")[0].strip()
    if len(first_sentence) > 120:
        first_sentence = first_sentence[:117].rsplit(" ", 1)[0]

    findings.append(
        AIFinding(
            category="deliverable",
            text=f"Core request captured from client: {first_sentence}",
            label="STATED",
            source_quote=first_sentence,
            rationale="Quoted directly from the opening of the client's message.",
            impact="high",
        )
    )

    if not rules.has_budget:
        findings.append(
            AIFinding(
                category="budget",
                text="Budget range and payment terms were not provided.",
                label="UNKNOWN",
                source_quote=None,
                rationale="No currency amount or budget boundary appeared in the request.",
                impact="high",
            )
        )
        gaps.append(
            AIGapItem(kind="missing", description="Project budget and payment schedule missing.", severity="high")
        )
        clarifications.append(
            AIClarificationPoint(
                question="What budget range or cap are you working within for this project?",
                why_it_matters="Determines viable scope, tooling, and level of polish.",
                blocking=True,
            )
        )
    else:
        findings.append(
            AIFinding(
                category="budget",
                text="Client included budget context in their request; confirm milestone payment split before kickoff.",
                label="SUGGESTED_CONFIRM",
                source_quote=None,
                rationale="Payment schedule affects cashflow and responsibility.",
                impact="medium",
            )
        )

    if not rules.has_deadline:
        findings.append(
            AIFinding(
                category="timeline",
                text="Concrete target delivery date is missing.",
                label="UNKNOWN",
                source_quote=None,
                rationale="No explicit date or sprint duration was specified.",
                impact="high",
            )
        )
        clarifications.append(
            AIClarificationPoint(
                question="What is your target launch date or any fixed external deadline?",
                why_it_matters="Required to schedule milestones and confirm availability.",
                blocking=True,
            )
        )

    if not rules.has_audience:
        findings.append(
            AIFinding(
                category="audience",
                text="Target audience is not defined in the client message.",
                label="UNKNOWN",
                source_quote=None,
                rationale="Knowing who the deliverable serves guides tone and UX.",
                impact="medium",
            )
        )

    findings.append(
        AIFinding(
            category="approval",
            text="Final approver and maximum revision rounds need confirmation.",
            label="SUGGESTED_CONFIRM",
            source_quote=None,
            rationale="Protects against unbounded revisions and delayed sign-offs.",
            impact="medium",
        )
    )
    findings.append(
        AIFinding(
            category="responsibility",
            text="Standard two-round feedback cycle with a single consolidated review document.",
            label="SUGGESTED_CONFIRM",
            source_quote=None,
            rationale="Touches scope and review responsibility.",
            impact="medium",
        )
    )
    findings.append(
        AIFinding(
            category="constraint",
            text="Deliverables will be shared in standard editable/web-ready formats with clean handoff notes.",
            label="ASSUMED",
            source_quote=None,
            rationale="Low-impact industry standard handoff assumption.",
            impact="low",
        )
    )

    if rules.has_scope_conflict:
        contradictions.append(
            AIContradiction(
                statement_a="Request asks for a constrained single-page format.",
                quote_a="one page" if "one page" in lower else first_sentence,
                statement_b="Request also calls for multi-view features (blog/shop/portal).",
                quote_b="blog" if "blog" in lower else first_sentence,
                explanation="Requested multi-view functionality conflicts with a single-page constraint.",
                severity="high",
                suggested_action="Confirm whether to expand to a compact multi-page layout or trim features.",
            )
        )

    rewrites.append(
        AIRewrite(
            original_phrase=first_sentence,
            clear_text=f"Deliver the requested scope ({first_sentence}) with clear milestones, defined acceptance criteria, and documented handoff.",
            related_category="deliverable",
        )
    )

    return AIAnalysisPayload(
        project_summary=f"Mock analysis of client request: {first_sentence}",
        findings=findings,
        rewrites=rewrites,
        contradictions=contradictions,
        gaps=gaps,
        clarification_points=clarifications,
    )


def _is_schema_unsupported_error(exc: BadRequestError) -> bool:
    msg = str(exc).lower()
    return any(
        token in msg
        for token in (
            "json_schema",
            "response_format",
            "structured output",
            "not supported",
            "unsupported",
            "invalid schema",
        )
    )


def _call_groq_with_backoff(
    client: Groq,
    model: str,
    messages: list[dict[str, str]],
    response_format: dict[str, Any],
    max_retries: int,
) -> str:
    """Call Groq chat.completions.create with exponential backoff on HTTP 429 / transient errors."""
    last_exc: Exception | None = None
    for attempt in range(max_retries):
        try:
            completion = client.chat.completions.create(
                model=model,
                messages=messages,
                temperature=0.2,
                response_format=response_format,
                stream=False,
            )
            content = completion.choices[0].message.content
            if not content:
                raise AIServiceError("Groq returned an empty response.", status_code=502)
            return content
        except RateLimitError as exc:
            last_exc = exc
            if attempt < max_retries - 1:
                sleep_s = 2**attempt
                logger.warning("Groq rate limit (429), retrying in %ss (attempt %d/%d)", sleep_s, attempt + 1, max_retries)
                time.sleep(sleep_s)
                continue
            raise AIServiceError(
                "Groq rate limit reached (HTTP 429). Please wait a few seconds and try again, or enable MOCK_AI=true.",
                status_code=429,
            ) from exc
        except APITimeoutError as exc:
            last_exc = exc
            if attempt < max_retries - 1:
                time.sleep(2**attempt)
                continue
            raise AIServiceError(
                "Groq request timed out. Please try again shortly.",
                status_code=504,
            ) from exc
        except APIConnectionError as exc:
            last_exc = exc
            if attempt < max_retries - 1:
                time.sleep(2**attempt)
                continue
            raise AIServiceError(
                "Unable to reach GroqCloud API. Check your network connection and try again.",
                status_code=502,
            ) from exc
        except BadRequestError:
            raise
        except APIStatusError as exc:
            status = getattr(exc, "status_code", 502) or 502
            if status == 401:
                raise AIServiceError(
                    "Invalid GROQ_API_KEY. Verify your key at https://console.groq.com/keys.",
                    status_code=401,
                ) from exc
            if status == 429 and attempt < max_retries - 1:
                time.sleep(2**attempt)
                continue
            raise AIServiceError(f"Groq API error (HTTP {status}): {exc}", status_code=502) from exc

    raise AIServiceError(f"Groq request failed after {max_retries} attempts: {last_exc}", status_code=502)


def analyze_with_ai(
    sanitized_text: str,
    rules: RuleCheckResult,
    settings: Settings | None = None,
) -> tuple[AIAnalysisPayload, bool, str]:
    """Run AI analysis via Groq (or mock mode), returning (payload, mock_used, model_used)."""
    cfg = settings or get_settings()

    if cfg.mock_ai:
        return _build_mock_payload(sanitized_text, rules), True, "mock-ai-local"

    if not cfg.groq_api_key or cfg.groq_api_key == "gsk_your_key_here":
        raise AIServiceError(
            "GROQ_API_KEY is not configured. Add a key from https://console.groq.com/keys to .env or set MOCK_AI=true.",
            status_code=503,
        )

    client = Groq(api_key=cfg.groq_api_key, timeout=cfg.groq_timeout_seconds)
    schema = get_ai_json_schema()

    use_json_schema = True
    messages: list[dict[str, str]] = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": build_user_prompt(sanitized_text, rules.hints)},
    ]

    response_format: dict[str, Any] = {
        "type": "json_schema",
        "json_schema": {
            "name": "briefready_analysis",
            "schema": schema,
            "strict": False,
        },
    }

    try:
        raw_json = _call_groq_with_backoff(
            client=client,
            model=cfg.groq_model,
            messages=messages,
            response_format=response_format,
            max_retries=cfg.groq_max_retries,
        )
    except BadRequestError as exc:
        if not _is_schema_unsupported_error(exc):
            raise AIServiceError(f"Groq rejected the request: {exc}", status_code=502) from exc
        # Fallback to json_object with inline schema + explicit JSON-only instruction
        logger.info("Model %s rejected json_schema; falling back to json_object mode.", cfg.groq_model)
        use_json_schema = False
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": build_user_prompt(
                    sanitized_text,
                    rules.hints,
                    schema_for_json_object_fallback=schema,
                ),
            },
        ]
        response_format = {"type": "json_object"}
        raw_json = _call_groq_with_backoff(
            client=client,
            model=cfg.groq_model,
            messages=messages,
            response_format=response_format,
            max_retries=cfg.groq_max_retries,
        )

    # Pydantic validation with single repair retry on failure
    for validation_attempt in range(2):
        cleaned_json = _extract_json_text(raw_json)
        try:
            payload = AIAnalysisPayload.model_validate_json(cleaned_json)
            return payload, False, cfg.groq_model
        except (ValidationError, json.JSONDecodeError, ValueError) as val_err:
            if validation_attempt == 0:
                logger.warning("AI output validation failed on first attempt; retrying once: %s", val_err)
                messages.append({"role": "assistant", "content": raw_json})
                messages.append(
                    {
                        "role": "user",
                        "content": (
                            "Your previous JSON response failed strict Pydantic validation with this error:\n"
                            f"{val_err}\n\n"
                            "Fix ONLY the schema/JSON issues and return valid JSON matching the schema. "
                            "Do not wrap in markdown."
                        ),
                    }
                )
                if not use_json_schema:
                    response_format = {"type": "json_object"}
                raw_json = _call_groq_with_backoff(
                    client=client,
                    model=cfg.groq_model,
                    messages=messages,
                    response_format=response_format,
                    max_retries=cfg.groq_max_retries,
                )
            else:
                raise AIServiceError(
                    f"AI returned invalid structured data after retry: {val_err}",
                    status_code=502,
                ) from val_err

    raise AIServiceError("Unexpected AI validation failure.", status_code=502)
