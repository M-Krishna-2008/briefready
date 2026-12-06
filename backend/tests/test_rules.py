"""Tests for deterministic rule pre-checks across all 8 fixture requests."""

from __future__ import annotations

import json
from pathlib import Path
import pytest

from app.services.rules import run_deterministic_rules

FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures"
FIXTURE_FILES = sorted(FIXTURES_DIR.glob("*.json"))


@pytest.mark.parametrize("fixture_path", FIXTURE_FILES, ids=lambda p: p.stem)
def test_fixture_deterministic_rules(fixture_path: Path):
    data = json.loads(fixture_path.read_text(encoding="utf-8"))
    result = run_deterministic_rules(data["text"])
    expected = data["expected_rules"]

    assert result.has_budget is expected["has_budget"]
    assert result.has_deadline is expected["has_deadline"]
    assert result.has_audience is expected["has_audience"]
    assert result.has_brand_ref is expected["has_brand_ref"]
    assert result.has_offchannel_ref is expected["has_offchannel_ref"]
    assert result.has_scope_conflict is expected["has_scope_conflict"]


def test_apple_fixture_hints_cover_core_problems():
    apple = json.loads((FIXTURES_DIR / "01_apple_website.json").read_text(encoding="utf-8"))
    result = run_deterministic_rules(apple["text"])
    joined = " | ".join(result.hints).lower()

    assert "asap" in joined
    assert "apple" in joined
    assert "as discussed" in joined or "off-channel" in joined
    assert "modern" in joined and "fun" in joined
    assert "contradiction" in joined
    assert "budget" in joined
    assert "approver" in joined


def test_non_english_fixture_flags_injection_and_non_ascii():
    data = json.loads(
        (FIXTURES_DIR / "08_prompt_injection_multilingual.json").read_text(encoding="utf-8")
    )
    result = run_deterministic_rules(data["text"])
    joined = " | ".join(result.hints).lower()
    assert "untrusted client data" in joined
