"""API and AI client tests (MOCK_AI + mocked Groq fallback/retry/429 handling)."""

from __future__ import annotations

import json
from types import SimpleNamespace
from unittest.mock import MagicMock

import httpx
from fastapi.testclient import TestClient
from groq import BadRequestError, RateLimitError

from app.config import Settings
from app.main import create_app
from app.services.ai_client import AIServiceError, analyze_with_ai
from app.services.rules import run_deterministic_rules


APPLE_TEXT = (
    "Need a modern website, like Apple but fun. Simple one page, "
    "with a blog and shop. Need it ASAP. As discussed on call."
)


def test_health_and_analyze_apple_mock_end_to_end(test_db_env):
    app = create_app()
    with TestClient(app) as client:
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["mock_ai"] is True

        res = client.post("/api/analyze", json={"text": APPLE_TEXT})
        assert res.status_code == 200
        body = res.json()
        assert body["mock_used"] is True
        assert body["readiness"]["score"] <= 70
        assert body["readiness"]["band"] == "Not ready"

        findings = body["analysis"]["findings"]
        assert any(f["label"] == "STATED" and f["source_quote"] for f in findings)
        assert any(f["label"] == "SUGGESTED_CONFIRM" and f["status"] == "pending" for f in findings)
        assert len(body["analysis"]["contradictions"]) == 1

        analysis_id = body["analysis_id"]
        confirm_id = next(f["id"] for f in findings if f["label"] == "SUGGESTED_CONFIRM")

        # Accept a SUGGESTED_CONFIRM finding -> score updates
        patch_res = client.patch(
            f"/api/analysis/{analysis_id}/findings/{confirm_id}",
            json={"action": "accept"},
        )
        assert patch_res.status_code == 200
        assert patch_res.json()["finding"]["status"] == "accepted"
        assert patch_res.json()["readiness"]["score"] >= body["readiness"]["score"]

        # Edit a finding
        edit_res = client.patch(
            f"/api/analysis/{analysis_id}/findings/{confirm_id}",
            json={"action": "edit", "edited_text": "4-page site: Home, Shop, Product, Blog"},
        )
        assert edit_res.status_code == 200
        assert edit_res.json()["finding"]["status"] == "edited"

        # Dismiss contradiction
        cid = body["analysis"]["contradictions"][0]["id"]
        c_res = client.patch(
            f"/api/analysis/{analysis_id}/contradictions/{cid}",
            json={"dismissed": True},
        )
        assert c_res.status_code == 200
        assert c_res.json()["contradiction"]["dismissed"] is True

        # History lists the saved analysis
        hist = client.get("/api/history")
        assert hist.status_code == 200
        assert any(item["analysis_id"] == analysis_id for item in hist.json()["items"])


def test_rejects_empty_and_over_limit_requests(test_db_env):
    app = create_app()
    with TestClient(app) as client:
        empty_res = client.post("/api/analyze", json={"text": "   "})
        assert empty_res.status_code == 422

        long_res = client.post("/api/analyze", json={"text": "x" * 8001})
        assert long_res.status_code == 422

        missing_res = client.get("/api/analysis/does_not_exist")
        assert missing_res.status_code == 404


def test_groq_fallback_to_json_object_and_validation_retry(monkeypatch):
    valid_payload = {
        "project_summary": "Logo design project",
        "findings": [
            {
                "category": "deliverable",
                "text": "Minimalist startup logo.",
                "label": "STATED",
                "source_quote": "minimalist logo",
                "rationale": "Quoted directly.",
                "impact": "high",
            }
        ],
        "rewrites": [],
        "contradictions": [],
        "gaps": [],
        "clarification_points": [],
    }

    fake_response_bad_req = httpx.Response(400, request=httpx.Request("POST", "https://api.groq.com"))
    call_sequence: list[dict] = []

    def fake_create(**kwargs):
        call_sequence.append(kwargs)
        # 1st call: json_schema rejected by model
        if len(call_sequence) == 1:
            raise BadRequestError(
                "json_schema is not supported for this model",
                response=fake_response_bad_req,
                body=None,
            )
        # 2nd call: json_object returns invalid JSON -> triggers single repair retry
        if len(call_sequence) == 2:
            return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="{bad json"))])
        # 3rd call: repair retry succeeds
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(valid_payload)))]
        )

    mock_client = MagicMock()
    mock_client.chat.completions.create.side_effect = fake_create
    monkeypatch.setattr("app.services.ai_client.Groq", lambda **kwargs: mock_client)

    text = "Looking for a minimalist logo."
    settings = Settings(groq_api_key="gsk_real_looking", groq_model="llama-3.3-70b-versatile", mock_ai=False)
    payload, mock_used, model_used = analyze_with_ai(text, run_deterministic_rules(text), settings)

    assert mock_used is False
    assert model_used == "llama-3.3-70b-versatile"
    assert payload.project_summary == "Logo design project"
    assert call_sequence[0]["response_format"]["type"] == "json_schema"
    assert call_sequence[1]["response_format"]["type"] == "json_object"
    assert call_sequence[2]["response_format"]["type"] == "json_object"


def test_groq_429_rate_limit_backoff_raises_friendly_error(monkeypatch):
    monkeypatch.setattr("app.services.ai_client.time.sleep", lambda _s: None)
    fake_429 = httpx.Response(429, request=httpx.Request("POST", "https://api.groq.com"))

    mock_client = MagicMock()
    mock_client.chat.completions.create.side_effect = RateLimitError(
        "Rate limit exceeded",
        response=fake_429,
        body=None,
    )
    monkeypatch.setattr("app.services.ai_client.Groq", lambda **kwargs: mock_client)

    text = "Need a website."
    settings = Settings(groq_api_key="gsk_real_looking", mock_ai=False, groq_max_retries=3)

    try:
        analyze_with_ai(text, run_deterministic_rules(text), settings)
        assert False, "Expected AIServiceError on persistent 429"
    except AIServiceError as exc:
        assert exc.status_code == 429
        assert "429" in exc.message
        assert mock_client.chat.completions.create.call_count == 3
