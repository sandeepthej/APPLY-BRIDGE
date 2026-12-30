import os
import sys
from pathlib import Path
from uuid import uuid4

import jwt
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

# Add apps/api to sys.path
API_DIR = Path(__file__).resolve().parents[2] / "apps" / "api"
sys.path.insert(0, str(API_DIR))

from app.core.config import get_settings  # noqa: E402
from app.core.security import CurrentUser, decode_supabase_jwt, require_roles  # noqa: E402
from app.main import app  # noqa: E402


def test_health_endpoint_reports_unconfigured_integrations():
    client = TestClient(app)
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["timezone"] == "Asia/Kolkata"
    assert "integrations" in body
    assert body["integrations"]["whatsapp"] == "Not configured"
    assert body["integrations"]["razorpay"] == "Not configured"


def test_jwt_decode_ignores_user_metadata_role(monkeypatch):
    monkeypatch.setenv("SUPABASE_JWT_SECRET", "test-secret-key-at-least-32-bytes-long")
    get_settings.cache_clear()

    sub = str(uuid4())
    forged_token = jwt.encode(
        {
            "sub": sub,
            "user_metadata": {"role": "admin"},
            "app_metadata": {"role": "admin"},
        },
        "test-secret-key-at-least-32-bytes-long",
        algorithm="HS256",
    )
    decoded_sub = decode_supabase_jwt(forged_token)
    assert str(decoded_sub) == sub
    get_settings.cache_clear()


def test_jwt_decode_rejects_invalid_token(monkeypatch):
    monkeypatch.setenv("SUPABASE_JWT_SECRET", "test-secret-key-at-least-32-bytes-long")
    get_settings.cache_clear()

    with pytest.raises(HTTPException) as exc:
        decode_supabase_jwt("not-a-valid-jwt")
    assert exc.value.status_code == 401
    get_settings.cache_clear()


@pytest.mark.asyncio
async def test_require_roles_enforces_rbac():
    guard = require_roles("admin")
    customer = CurrentUser(
        id=uuid4(),
        auth_user_id=uuid4(),
        email="cust@example.com",
        role="customer",
        status="active",
        mfa_enabled=False,
    )
    with pytest.raises(HTTPException) as exc:
        await guard(customer)
    assert exc.value.status_code == 403

    admin = CurrentUser(
        id=uuid4(),
        auth_user_id=uuid4(),
        email="admin@example.com",
        role="admin",
        status="active",
        mfa_enabled=True,
    )
    allowed = await guard(admin)
    assert allowed.role == "admin"


def test_me_requires_authentication():
    client = TestClient(app)
    resp = client.get("/api/v1/auth/me")
    assert resp.status_code == 401
    assert resp.json()["error"]["code"] == "HTTP_401"


@pytest.mark.asyncio
async def test_rls_isolation_against_postgres():
    """
    Verifies real PostgreSQL RLS using the non-privileged `applybridge_api` role.
    Runs when local Supabase/Postgres is reachable; skips cleanly with a clear
    message if Docker/Postgres is not running.
    """
    import asyncpg

    settings = get_settings()
    default_dsn = settings.DATABASE_URL.replace("postgresql+asyncpg://", "postgresql://")
    db_url = os.getenv("TEST_PG_DSN", default_dsn)
    try:
        conn = await asyncpg.connect(db_url, timeout=2.0)
    except Exception as exc:
        pytest.skip(f"Local Supabase/Postgres not running ({exc}). Start Docker + Supabase to run live RLS test.")

    try:
        # 1. Confirm role cannot bypass RLS
        bypass = await conn.fetchval(
            "SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user"
        )
        assert bypass is False, "FastAPI DB role MUST have NOBYPASSRLS"

        # 2. Confirm Customer A cannot see Customer B
        async with conn.transaction():
            await conn.execute(
                "SELECT set_config('request.jwt.claims', $1, true)",
                '{"sub": "00000000-0000-0000-0000-000000000003"}',
            )
            rows = await conn.fetch("SELECT email FROM public.users")
            emails = {r["email"] for r in rows}
            assert "sample.customer.b@applybridge.local" not in emails
    finally:
        await conn.close()
