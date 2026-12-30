import json
from collections.abc import AsyncGenerator
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.pool import NullPool

from app.core.config import get_settings

settings = get_settings()

engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.APP_ENV == "development",
    poolclass=NullPool,
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


class Base(DeclarativeBase):
    pass


async def set_rls_claims(session: AsyncSession, auth_user_id: UUID | str | None) -> None:
    """
    Set transaction-local JWT claims so PostgreSQL RLS policies apply to the
    non-privileged `applybridge_api` role (which has NOBYPASSRLS).
    """
    claims = json.dumps({"sub": str(auth_user_id)}) if auth_user_id else "{}"
    await session.execute(
        text("SELECT set_config('request.jwt.claims', :claims, true)"),
        {"claims": claims},
    )


async def get_public_db() -> AsyncGenerator[AsyncSession, None]:
    """Database session for unauthenticated/public endpoints (no user claims)."""
    async with AsyncSessionLocal() as session:
        async with session.begin():
            await set_rls_claims(session, None)
            yield session
