import logging
from dataclasses import dataclass
from functools import lru_cache
from typing import Annotated
from uuid import UUID

import jwt
from jwt import PyJWKClient
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.session import AsyncSessionLocal, set_rls_claims
from app.models.core import User

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class CurrentUser:
    id: UUID
    auth_user_id: UUID
    email: str
    role: str
    status: str
    mfa_enabled: bool


@lru_cache(maxsize=4)
def _get_jwks_client(jwks_url: str) -> PyJWKClient:
    return PyJWKClient(jwks_url, cache_keys=True)


def decode_supabase_jwt(token: str) -> UUID:
    """
    Decode and validate Supabase JWT and return `sub` (auth_user_id).
    Supports both asymmetric JWKS (ES256/RS256 on Supabase Cloud) and HS256 (local/legacy).
    NEVER trust role or privilege claims from user-editable JWT metadata.
    """
    settings = get_settings()
    try:
        header = jwt.get_unverified_header(token)
        alg = header.get("alg", "HS256")

        if alg in ("ES256", "RS256"):
            if not settings.SUPABASE_URL:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Authentication is not configured (missing SUPABASE_URL for JWKS).",
                )
            jwks_url = f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/.well-known/jwks.json"
            signing_key = _get_jwks_client(jwks_url).get_signing_key_from_jwt(token)
            payload = jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                leeway=30,
                options={"verify_aud": False},
            )
        else:
            if not settings.SUPABASE_JWT_SECRET:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Authentication is not configured (missing SUPABASE_JWT_SECRET).",
                )
            payload = jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                leeway=30,
                options={"verify_aud": False},
            )

        sub = payload.get("sub")
        if not sub:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token: missing subject.",
            )
        return UUID(sub)
    except HTTPException:
        raise
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please sign in again.",
        )
    except (jwt.InvalidTokenError, ValueError) as exc:
        logging.getLogger("uvicorn.error").warning("JWT decode failed: %s: %s", type(exc).__name__, exc)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        )


async def get_rls_session_and_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
):
    """
    Opens a transaction with `request.jwt.claims` set to the verified `sub`,
    then loads the user's authoritative role from `public.users`.
    """
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )

    auth_user_id = decode_supabase_jwt(credentials.credentials)

    async with AsyncSessionLocal() as session:
        async with session.begin():
            await set_rls_claims(session, auth_user_id)
            result = await session.execute(
                select(User).where(
                    User.auth_user_id == auth_user_id,
                    User.deleted_at.is_(None),
                )
            )
            user = result.scalar_one_or_none()
            if not user:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="User profile not found or deactivated.",
                )
            if user.status != "active":
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Account is {user.status}.",
                )
            current = CurrentUser(
                id=user.id,
                auth_user_id=user.auth_user_id,
                email=user.email,
                role=user.role,
                status=user.status,
                mfa_enabled=user.mfa_enabled,
            )
            yield session, current


async def get_current_user(
    ctx: Annotated[tuple[AsyncSession, CurrentUser], Depends(get_rls_session_and_user)],
) -> CurrentUser:
    return ctx[1]


async def get_db(
    ctx: Annotated[tuple[AsyncSession, CurrentUser], Depends(get_rls_session_and_user)],
) -> AsyncSession:
    return ctx[0]


def require_roles(*allowed_roles: str):
    async def _guard(
        current_user: Annotated[CurrentUser, Depends(get_current_user)],
    ) -> CurrentUser:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action.",
            )
        return current_user

    return _guard


def get_client_ip(request: Request) -> str | None:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else None
