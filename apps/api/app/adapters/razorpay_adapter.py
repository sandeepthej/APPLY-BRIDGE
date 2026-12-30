import hashlib
import hmac
import httpx
from app.core.config import get_settings


def verify_razorpay_webhook_signature(body: bytes, signature: str | None) -> bool:
    settings = get_settings()
    if not settings.RAZORPAY_WEBHOOK_SECRET or not signature:
        return False
    expected = hmac.new(
        settings.RAZORPAY_WEBHOOK_SECRET.encode("utf-8"),
        body,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature)


async def create_razorpay_order(
    amount_inr: float, receipt: str, notes: dict | None = None
) -> dict:
    settings = get_settings()
    if not settings.RAZORPAY_ENABLED or not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        return {"configured": False, "status": "Not configured"}

    amount_paise = int(round(amount_inr * 100))
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(
            "https://api.razorpay.com/v1/orders",
            auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET),
            json={
                "amount": amount_paise,
                "currency": "INR",
                "receipt": receipt,
                "notes": notes or {},
            },
        )
    if resp.status_code >= 400:
        return {"configured": True, "error": resp.text}
    data = resp.json()
    return {
        "configured": True,
        "order_id": data["id"],
        "amount_paise": data["amount"],
        "currency": data["currency"],
        "key_id": settings.RAZORPAY_KEY_ID,
    }
