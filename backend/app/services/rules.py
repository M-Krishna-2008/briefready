"""Deterministic pre-checks run on client requests before calling the LLM."""

from __future__ import annotations

import re
from dataclasses import dataclass

from .sanitize import detect_prompt_injection_signals


@dataclass(frozen=True)
class RuleCheckResult:
    """Output of deterministic heuristics passed as hints into the AI prompt."""

    hints: list[str]
    has_budget: bool
    has_deadline: bool
    has_audience: bool
    has_brand_ref: bool
    has_offchannel_ref: bool
    has_scope_conflict: bool


_URGENCY_RE = re.compile(
    r"\b(asap|urgent|urgently|soon|as soon as possible|right away|immediately|yesterday|eod)\b",
    re.IGNORECASE,
)

_EXPLICIT_DATE_RE = re.compile(
    r"(\b\d{4}-\d{2}-\d{2}\b|"
    r"\b\d{1,2}[/-]\d{1,2}([/-]\d{2,4})?\b|"
    r"\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2}\b|"
    r"\b(january|february|march|april|may|june|july|august|september|october|november|december)\b|"
    r"\b\d+\s+(days?|weeks?|months?)\b|"
    r"\bq[1-4]\b)",
    re.IGNORECASE,
)

_BRAND_REF_RE = re.compile(
    r"\b(?:like|similar to|inspired by|style of|vibe of|just like)\s+([A-Z][A-Za-z0-9&._-]{1,30})\b"
)

_OFFCHANNEL_RE = re.compile(
    r"\b(as discussed|on the call|on call|as we talked|per our call|in our meeting|"
    r"we spoke about|like we discussed|as mentioned earlier|from our chat)\b",
    re.IGNORECASE,
)

_SUBJECTIVE_RE = re.compile(
    r"\b(modern|premium|simple|clean|fun|sleek|pop|fresh|cool|minimalist|edgy|"
    r"vibrant|wow|luxury|professional|catchy|clean-looking|aesthetic)\b",
    re.IGNORECASE,
)

_BUDGET_RE = re.compile(
    r"([$₹€£]\s?\d|\b\d[\d,.]*\s?(?:usd|inr|eur|gbp|dollars|rupees|k)\b|"
    r"\bbudget\b|\bfixed price\b|\bpricing\b|\bretainer\b)",
    re.IGNORECASE,
)

_AUDIENCE_RE = re.compile(
    r"\b(audience|target market|customers?|users?|buyers?|shoppers?|readers?|"
    r"visitors?|students?|founders?|b2b|b2c|enterprise|smb|gen-?z|millennials?|"
    r"parents?|developers?|freelancers?|patients?|clients?)\b",
    re.IGNORECASE,
)

_APPROVAL_RE = re.compile(
    r"\b(approv(?:e|al|er)|sign[- ]?off|stakeholder|decision[- ]?maker|founder|cto|cmo|ceo|manager)\b",
    re.IGNORECASE,
)

_ONE_PAGE_RE = re.compile(
    r"\b(one[- ]page|single[- ]page|1[- ]page|landing page only|static(?:\s+[\w-]+){0,3}\s+(?:brochure|site|website)|brochure\s+site)\b",
    re.IGNORECASE,
)
_MULTI_FEATURE_RE = re.compile(
    r"\b(blog|shop|e-?commerce|store|checkout|cart|portal|dashboard|cms|catalog|sso|mobile app|billing analytics)\b",
    re.IGNORECASE,
)


def run_deterministic_rules(text: str) -> RuleCheckResult:
    """Inspect the client text for common ambiguity, contradiction, and missing-info signals."""
    hints: list[str] = []

    hints.extend(detect_prompt_injection_signals(text))

    words = text.split()
    if len(words) < 8 or len(text) < 40:
        hints.append("Extremely brief input: most project dimensions are missing and must be marked UNKNOWN or carefully bounded.")

    has_date = bool(_EXPLICIT_DATE_RE.search(text))
    if _URGENCY_RE.search(text) and not has_date:
        hints.append("Urgency phrase ('ASAP'/'urgent'/'soon') used without a concrete calendar deadline.")

    brand_matches = _BRAND_REF_RE.findall(text)
    has_brand_ref = bool(brand_matches)
    if brand_matches:
        brands = ", ".join(dict.fromkeys(brand_matches))
        hints.append(f"Unclear brand reference detected ('like {brands}'): specify which attributes (layout, typography, motion, copy) are desired.")

    has_offchannel_ref = bool(_OFFCHANNEL_RE.search(text))
    if has_offchannel_ref:
        hints.append("Off-channel reference detected ('as discussed'/'on call'): referenced context is unavailable in the text.")

    subjective_matches = _SUBJECTIVE_RE.findall(text)
    if subjective_matches:
        unique_words = ", ".join(dict.fromkeys(w.lower() for w in subjective_matches))
        hints.append(f"Subjective terms found ({unique_words}): translate into observable design/copy criteria without adding scope.")

    has_one_page = bool(_ONE_PAGE_RE.search(text))
    multi_features = _MULTI_FEATURE_RE.findall(text)
    has_scope_conflict = has_one_page and len(set(m.lower() for m in multi_features)) >= 1
    if has_scope_conflict:
        found = ", ".join(dict.fromkeys(m.lower() for m in multi_features))
        hints.append(f"Potential scope/architecture contradiction: minimal/static format requested alongside complex features ({found}).")

    has_budget = bool(_BUDGET_RE.search(text))
    if not has_budget:
        hints.append("No budget, price range, or payment terms stated.")

    has_deadline = has_date
    if not has_deadline:
        hints.append("No explicit calendar deadline or milestone schedule stated.")

    has_audience = bool(_AUDIENCE_RE.search(text))
    if not has_audience:
        hints.append("Target audience / end-user segment is not explicitly defined.")

    if not _APPROVAL_RE.search(text):
        hints.append("Decision-maker / final approver is not identified.")

    # Non-ASCII heuristic (useful for multilingual inputs)
    non_ascii_count = sum(1 for ch in text if ord(ch) > 127 and ch not in "₹€£—–‘’“”•")
    if non_ascii_count > 5:
        hints.append("Non-English / non-ASCII text detected: keep source_quote verbatim in the original script and write analysis in clear English.")

    return RuleCheckResult(
        hints=hints,
        has_budget=has_budget,
        has_deadline=has_deadline,
        has_audience=has_audience,
        has_brand_ref=has_brand_ref,
        has_offchannel_ref=has_offchannel_ref,
        has_scope_conflict=has_scope_conflict,
    )
