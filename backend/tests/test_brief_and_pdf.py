"""Tests for 13-section brief builder, editing, and ReportLab Unicode/₹ PDF export."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import create_app


APPLE_TEXT = (
    "Need a modern website, like Apple but fun. Simple one page, "
    "with a blog and shop. Need it ASAP. As discussed on call."
)


def test_brief_build_edit_and_unicode_pdf_export(test_db_env):
    app = create_app()
    with TestClient(app) as client:
        analyze_res = client.post("/api/analyze", json={"text": APPLE_TEXT})
        assert analyze_res.status_code == 200
        analysis_id = analyze_res.json()["analysis_id"]

        # Generate 13-section brief
        brief_res = client.post(f"/api/analysis/{analysis_id}/brief", json={})
        assert brief_res.status_code == 200
        brief = brief_res.json()
        assert len(brief["sections"]) == 13
        assert brief["sections"][7]["key"] == "budget"
        # Budget was not provided/confirmed, so section 8 should be empty
        assert brief["sections"][7]["items"] == []
        # Pending SUGGESTED_CONFIRM items land in Section 10 (Suggested decisions)
        assert len(brief["sections"][9]["items"]) >= 1

        brief_id = brief["brief_id"]

        # Edit brief inline (including ₹ symbol and Unicode punctuation to verify DejaVu PDF rendering)
        sections = brief["sections"]
        sections[7]["items"].append(
            {
                "id": "bi_custom_1",
                "text": "Confirmed fixed fee: ₹75,000 — 50% advance, 50% on launch.",
                "label": "STATED",
                "source_finding_id": None,
            }
        )
        put_res = client.put(
            f"/api/brief/{brief_id}",
            json={"title": "Apple-Inspired Fun Site — Final Brief", "sections": sections},
        )
        assert put_res.status_code == 200
        assert put_res.json()["title"] == "Apple-Inspired Fun Site — Final Brief"
        assert "₹75,000" in put_res.json()["sections"][7]["items"][0]["text"]

        # Export PDF
        pdf_res = client.get(f"/api/brief/{brief_id}/pdf")
        assert pdf_res.status_code == 200
        assert pdf_res.headers["content-type"] == "application/pdf"
        assert pdf_res.content.startswith(b"%PDF-")
        assert len(pdf_res.content) > 2000

        # History shows brief_id linked
        hist_res = client.get("/api/history")
        assert hist_res.status_code == 200
        matching = [item for item in hist_res.json()["items"] if item["analysis_id"] == analysis_id]
        assert matching[0]["brief_id"] == brief_id
