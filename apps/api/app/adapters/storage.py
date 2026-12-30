import httpx
from fastapi import HTTPException, status

from app.core.config import get_settings


async def upload_private_file(
    bucket: str,
    object_path: str,
    content: bytes,
    content_type: str,
    user_jwt: str | None = None,
) -> str:
    """Upload a file to a private Supabase Storage bucket."""
    settings = get_settings()
    token = settings.SUPABASE_SERVICE_ROLE_KEY or user_jwt
    if not settings.SUPABASE_URL or not token:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Private file storage is not configured.",
        )

    url = f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/{bucket}/{object_path}"
    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.post(
            url,
            headers={
                "apikey": settings.SUPABASE_SERVICE_ROLE_KEY or settings.SUPABASE_ANON_KEY,
                "Authorization": f"Bearer {token}",
                "Content-Type": content_type,
                "x-upsert": "true",
            },
            content=content,
        )
    if resp.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Storage upload failed: {resp.text}",
        )
    return object_path


async def create_signed_url(
    bucket: str,
    object_path: str,
    expires_in: int = 300,
    user_jwt: str | None = None,
) -> str:
    """Generate a short-lived signed URL (default 5 min) for a private file."""
    settings = get_settings()
    token = settings.SUPABASE_SERVICE_ROLE_KEY or user_jwt
    if not settings.SUPABASE_URL or not token:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Private file storage is not configured.",
        )

    url = f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/sign/{bucket}/{object_path}"
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(
            url,
            headers={
                "apikey": settings.SUPABASE_SERVICE_ROLE_KEY or settings.SUPABASE_ANON_KEY,
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
            json={"expiresIn": expires_in},
        )
    if resp.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not generate signed file URL.",
        )
    signed_path = resp.json().get("signedURL") or resp.json().get("signedUrl")
    if not signed_path:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Storage signed URL missing from response.",
        )
    if signed_path.startswith("http"):
        return signed_path
    return f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1{signed_path}"
