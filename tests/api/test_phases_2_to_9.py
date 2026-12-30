import hashlib
import hmac
import sys
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

API_DIR = Path(__file__).resolve().parents[2] / "apps" / "api"
sys.path.insert(0, str(API_DIR))

from app.adapters.ai import match_job_with_ai, tailor_resume_truthfully  # noqa: E402
from app.adapters.razorpay_adapter import verify_razorpay_webhook_signature  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.main import app  # noqa: E402
from app.services.workflows import normalize_job_url  # noqa: E402


def test_public_plans_returns_seeded_inr_plans():
    client = TestClient(app)
    resp = client.get("/api/v1/public/plans")
    assert resp.status_code == 200
    body = resp.json()
    slugs = {p["slug"] for p in body["data"]}
    assert {"starter", "professional", "premium"}.issubset(slugs)


def test_contact_honeypot_blocks_spam():
    client = TestClient(app)
    resp = client.post(
        "/api/v1/public/contact",
        json={
            "name": "Bot",
            "email": "bot@example.com",
            "subject": "Spam",
            "message": "Buy cheap links now!",
            "website": "http://spam.example.com",
        },
    )
    assert resp.status_code == 400


def test_normalize_job_url_strips_tracking_and_trailing_slash():
    u1 = normalize_job_url("https://Careers.Example.com/jobs/123/?utm_source=linkedin")
    u2 = normalize_job_url("https://careers.example.com/jobs/123")
    assert u1 == u2 == "https://careers.example.com/jobs/123"


@pytest.mark.asyncio
async def test_ai_works_with_ai_switched_off(monkeypatch):
    monkeypatch.setenv("AI_ENABLED", "false")
    get_settings.cache_clear()

    match = await match_job_with_ai(["Python", "FastAPI"], 3.0, "Python Backend Engineer", "Looking for Python and PostgreSQL.")
    assert match["ai_configured"] is False
    assert "Python" in match["matched_skills"]

    tailor = await tailor_resume_truthfully(["React", "Python"], [], "Python Engineer", "Python backend role")
    assert tailor["human_review_required"] is True
    assert tailor["prioritized_skills"][0] == "Python"
    get_settings.cache_clear()


def test_razorpay_webhook_signature_verification(monkeypatch):
    monkeypatch.setenv("RAZORPAY_WEBHOOK_SECRET", "whsec_test_123")
    get_settings.cache_clear()

    body = b'{"event":"payment.captured"}'
    good_sig = hmac.new(b"whsec_test_123", body, hashlib.sha256).hexdigest()
    assert verify_razorpay_webhook_signature(body, good_sig) is True
    assert verify_razorpay_webhook_signature(body, "invalid-sig") is False

    client = TestClient(app)
    resp = client.post("/api/v1/webhooks/razorpay", content=body, headers={"X-Razorpay-Signature": "bad"})
    assert resp.status_code == 401
    get_settings.cache_clear()


def test_protected_routes_block_unauthenticated_requests():
    client = TestClient(app)
    for path in [
        "/api/v1/admin/overview",
        "/api/v1/staff/overview",
        "/api/v1/customer/overview",
        "/api/v1/onboarding/state",
        "/api/v1/notifications",
    ]:
        assert client.get(path).status_code == 401
