from app.core.config import get_settings


async def send_whatsapp_message(to_phone: str, template_name: str, params: list[str]) -> dict:
    """WhatsApp adapter — disabled until approved."""
    settings = get_settings()
    if not settings.WHATSAPP_ENABLED or not settings.WHATSAPP_API_KEY:
        return {"sent": False, "status": "Not configured"}
    return {"sent": False, "status": "Not configured (approval pending)"}
