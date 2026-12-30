from fastapi import APIRouter
from sqlalchemy import text

from app.core.config import get_settings
from app.db.session import AsyncSessionLocal, set_rls_claims
from app.schemas.core import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    settings = get_settings()
    db_status = "connected"
    try:
        async with AsyncSessionLocal() as session:
            async with session.begin():
                await set_rls_claims(session, None)
                await session.execute(text("SELECT 1"))
    except Exception:
        db_status = "unavailable"

    return HealthResponse(
        status="ok" if db_status == "connected" else "degraded",
        database=db_status,
        integrations={
            "supabase_auth": "configured" if settings.SUPABASE_JWT_SECRET else "Not configured",
            "email": "configured" if settings.RESEND_API_KEY else "Not configured (console fallback)",
            "whatsapp": "configured" if settings.WHATSAPP_ENABLED and settings.WHATSAPP_API_KEY else "Not configured",
            "ai": "configured" if settings.AI_ENABLED and settings.OPENAI_API_KEY else "Not configured (switched off)",
            "razorpay": "configured" if settings.RAZORPAY_ENABLED and settings.RAZORPAY_KEY_ID else "Not configured",
        },
        timezone=settings.APP_TIMEZONE,
    )
