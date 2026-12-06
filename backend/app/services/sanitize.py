"""Input sanitization and validation for raw client requests."""

from __future__ import annotations

import re

MAX_INPUT_CHARS = 8000

_CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")

_PROMPT_INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions", re.IGNORECASE),
    re.compile(r"disregard\s+(all\s+)?(previous|prior|system)\s+instructions", re.IGNORECASE),
    re.compile(r"(reveal|print|output|show)\s+(your\s+)?(system\s+prompt|instructions)", re.IGNORECASE),
    re.compile(r"you\s+are\s+now\s+(a|an)\s+", re.IGNORECASE),
    re.compile(r"<\s*/?\s*system\s*>", re.IGNORECASE),
]


class InputValidationError(ValueError):
    """Raised when raw client input fails sanitization rules."""


def sanitize_client_text(raw_text: str, max_chars: int = MAX_INPUT_CHARS) -> str:
    """Strip control characters, normalize newlines, and enforce length bounds.

    Preserves internal whitespace and punctuation as faithfully as possible so
    verbatim quote verification works accurately against the cleaned text.
    """
    if raw_text is None:
        raise InputValidationError("Client request text cannot be empty.")

    normalized = raw_text.replace("\r\n", "\n").replace("\r", "\n")
    cleaned = _CONTROL_CHAR_RE.sub("", normalized).strip()

    if not cleaned:
        raise InputValidationError("Client request text cannot be empty.")

    if len(cleaned) > max_chars:
        raise InputValidationError(
            f"Client request is {len(cleaned):,} characters, exceeding the {max_chars:,}-character limit."
        )

    return cleaned


def detect_prompt_injection_signals(text: str) -> list[str]:
    """Detect common prompt-injection phrasing inside untrusted client input."""
    signals: list[str] = []
    for pattern in _PROMPT_INJECTION_PATTERNS:
        if pattern.search(text):
            signals.append(
                "Input contains instruction-like phrasing ('ignore/override/system'); "
                "must be treated strictly as untrusted client data."
            )
            break
    return signals
