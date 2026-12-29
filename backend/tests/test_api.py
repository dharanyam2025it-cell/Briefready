from __future__ import annotations

import os
from pathlib import Path
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.ambiguity import (
    MISSING_DETAIL_CATEGORIES,
    evidence_exists_in_text,
    scan_ambiguities,
)
from app.database import init_db
from app.llm_service import LLMAPIError, _build_verified_record
from app.main import app


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_briefready.db"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    # Ensure no real API key leaks into tests
    for var in ["GEMINI_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GROQ_API_KEY", "OPENROUTER_API_KEY"]:
        monkeypatch.delenv(var, raising=False)
    monkeypatch.setattr("app.config.ENV_FILE", tmp_path / ".env.nonexistent")
    init_db(db_file)
    with TestClient(app) as c:
        yield c


def test_health_and_unconfigured_status(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    cfg = client.get("/api/config/status")
    assert cfg.status_code == 200
    data = cfg.json()
    assert data["configured"] is False
    assert "GEMINI_API_KEY" in data["required_env_vars"]


def test_input_validation_rules(client: TestClient):
    # Empty
    r1 = client.post("/api/analyze", json={"request_text": ""})
    assert r1.status_code == 422

    # Whitespace only
    r2 = client.post("/api/analyze", json={"request_text": "     "})
    assert r2.status_code == 422

    # Too short
    r3 = client.post("/api/analyze", json={"request_text": "Build app"})
    assert r3.status_code == 422

    # Too long
    r4 = client.post("/api/analyze", json={"request_text": "a" * 15005})
    assert r4.status_code == 422


def test_analyze_fails_honestly_when_no_api_key(client: TestClient):
    res = client.post(
        "/api/analyze",
        json={"request_text": "Build a modern e-commerce website ASAP."},
    )
    assert res.status_code == 503
    body = res.json()
    assert body["error_code"] == "LLM_NOT_CONFIGURED"
    assert "GEMINI_API_KEY" in body["detail"]


def test_analyze_handles_upstream_llm_failure(client: TestClient):
    with patch(
        "app.main.analyze_client_request",
        new=AsyncMock(side_effect=LLMAPIError("Gemini API error (429): Quota exceeded")),
    ):
        res = client.post(
            "/api/analyze",
            json={"request_text": "Build a modern e-commerce website ASAP."},
        )
    assert res.status_code == 502
    assert res.json()["error_code"] == "LLM_API_ERROR"
    assert "Quota exceeded" in res.json()["detail"]


def test_ambiguity_radar_detects_all_required_terms():
    sample = (
        "We need a modern, simple, professional, and user-friendly website. "
        "It must look attractive, load fast, and launch ASAP."
    )
    hits = scan_ambiguities(sample)
    detected_lower = {h.term.lower().replace(" ", "-") for h in hits}
    for term in ["modern", "simple", "professional", "user-friendly", "asap", "fast", "attractive"]:
        assert term in detected_lower, f"Expected '{term}' to be detected"


def test_no_guess_verifier_drops_hallucinated_confirmed_and_fills_missing():
    orig = "Build a modern e-commerce website ASAP."
    raw_llm = {
        "title": "E-Commerce Website Build",
        "confirmed": [
            {
                "requirement": "Build an e-commerce website",
                "category": "Project Type",
                "evidence": "Build a modern e-commerce website ASAP.",
            },
            {
                # Hallucinated claim not present in original text
                "requirement": "Integrate Stripe payments",
                "category": "Features",
                "evidence": "Must support Stripe credit cards",
            },
        ],
        "unclear": [
            {
                "requirement": "Modern visual style",
                "category": "Design preferences",
                "evidence": "modern",
                "reason": "Subjective visual term",
                "suggested_clarification": "Share 2-3 reference sites",
            }
        ],
        "missing": [],
        "ambiguity_radar": [],
        "missing_details": [
            {
                "category": "Budget",
                "status": "Confirmed",
                "evidence": "$10,000 budget",  # hallucinated!
                "explanation": "Budget provided",
            }
        ],
        "brief": {
            "project_title": "E-Commerce Website Build",
            "project_overview": "Client requested an e-commerce website with unspecified scope and urgency.",
        },
        "checklist": [
            {"title": "Confirm target launch date with client", "source": "scoping"}
        ],
        "client_questions": [
            {
                "question": "What exact launch date does 'ASAP' mean for your team?",
                "priority": "High Priority",
                "related_item": "ASAP",
                "category": "Deadline",
            }
        ],
    }

    record = _build_verified_record(raw_llm, orig, "Google Gemini", "gemini-2.5-flash")
    # Hallucinated confirmed claim must be stripped!
    assert len(record.confirmed) == 1
    assert record.confirmed[0].requirement == "Build an e-commerce website"
    assert len(record.verification_notes) >= 1

    # Hallucinated Budget confirmation must be downgraded!
    budget_check = next(d for d in record.missing_details if d.category == "Budget")
    assert budget_check.status == "To be confirmed"
    assert budget_check.evidence == ""

    # All 10 required missing detail categories must exist
    assert {d.category for d in record.missing_details} == set(MISSING_DETAIL_CATEGORIES)

    # Deterministic radar must still catch "modern" and "ASAP"
    radar_terms = {a.term.lower() for a in record.ambiguity_radar}
    assert "modern" in radar_terms
    assert "asap" in radar_terms

    # Unknown brief sections default strictly to "To be confirmed"
    assert record.brief.timeline == "To be confirmed"
    assert record.brief.deliverables == "To be confirmed"
    assert record.brief.responsibilities == "To be confirmed"
    assert evidence_exists_in_text("e-commerce website", orig) is True


def test_full_crud_stats_edit_and_pdf_export(client: TestClient):
    orig = "Build a modern e-commerce website ASAP."
    record = _build_verified_record(
        raw={
            "title": "E-Commerce Website Build",
            "confirmed": [
                {
                    "requirement": "Build an e-commerce website",
                    "category": "Project Type",
                    "evidence": "Build a modern e-commerce website ASAP.",
                }
            ],
            "unclear": [
                {
                    "requirement": "Urgent timeline",
                    "category": "Deadline",
                    "evidence": "ASAP",
                    "reason": "No date specified",
                    "suggested_clarification": "Confirm exact date",
                }
            ],
            "client_questions": [
                {
                    "question": "What is your exact launch date?",
                    "priority": "High Priority",
                    "related_item": "ASAP",
                    "category": "Deadline",
                }
            ],
            "checklist": [{"title": "Confirm launch date", "source": "scoping"}],
        },
        original_request=orig,
        provider_label="Google Gemini",
        model_used="gemini-2.5-flash",
    )

    with patch("app.main.analyze_client_request", new=AsyncMock(return_value=record)):
        created = client.post("/api/analyze", json={"request_text": orig})
    assert created.status_code == 201
    saved = created.json()
    aid = saved["id"]

    # Dashboard stats reflect actual database row
    stats = client.get("/api/dashboard/stats").json()
    assert stats["total_requests"] == 1
    assert stats["total_confirmed"] == 1
    assert stats["total_unclear"] == 1
    assert stats["total_missing"] >= 9

    # Search history
    listed = client.get("/api/analyses", params={"search": "E-Commerce"}).json()
    assert len(listed) == 1
    assert listed[0]["id"] == aid

    # Edit brief & checklist
    updated_brief = dict(saved["brief"])
    updated_brief["timeline"] = "Target launch: March 15, 2027 (confirmed on call)"
    updated_checklist = list(saved["checklist"])
    updated_checklist[0]["completed"] = True

    edit = client.put(
        f"/api/analyses/{aid}",
        json={"brief": updated_brief, "checklist": updated_checklist},
    )
    assert edit.status_code == 200
    edited = edit.json()
    assert "March 15, 2027" in edited["brief"]["timeline"]
    assert edited["checklist"][0]["completed"] is True

    # PDF export works and returns a real PDF binary
    pdf_res = client.get(f"/api/analyses/{aid}/pdf")
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF-")

    # Delete history item
    del_res = client.delete(f"/api/analyses/{aid}")
    assert del_res.status_code == 204
    assert client.get(f"/api/analyses/{aid}").status_code == 404
    assert client.get("/api/dashboard/stats").json()["total_requests"] == 0


def test_spa_fallback_and_unknown_api_404(client: TestClient):
    # Unknown API routes must still return 404 JSON, never HTML
    api_404 = client.get("/api/does-not-exist")
    assert api_404.status_code == 404
    assert api_404.json()["detail"] == "Not Found"

    # Root route serves index.html when frontend/dist exists (or JSON status otherwise)
    root = client.get("/")
    assert root.status_code == 200
    content_type = root.headers.get("content-type", "")
    assert "text/html" in content_type or "application/json" in content_type

    # Client-side route falls back cleanly to SPA HTML when built
    spa = client.get("/dashboard")
    assert spa.status_code in (200, 404)
    if spa.status_code == 200:
        assert "BriefReady" in spa.text
