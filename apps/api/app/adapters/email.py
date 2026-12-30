import logging
import httpx
from app.core.config import get_settings

logger = logging.getLogger("applybridge.email")


async def send_email(to_email: str, subject: str, html_body: str) -> dict:
    """
    Send transactional email via Resend when configured, otherwise log cleanly.
    NEVER include salary or sensitive personal data in email bodies.
    """
    settings = get_settings()
    if settings.EMAIL_PROVIDER == "resend" and settings.RESEND_API_KEY:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": settings.EMAIL_FROM,
                    "to": [to_email],
                    "subject": subject,
                    "html": html_body,
                },
            )
            return {"sent": resp.status_code < 400, "provider": "resend", "status": resp.status_code}

    logger.info("Email (console fallback) to=%s subject=%s", to_email, subject)
    return {"sent": True, "provider": "console_fallback"}
