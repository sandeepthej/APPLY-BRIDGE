"""
APPLY BRIDGE — Idempotent Seed Script
Creates the first Admin user (for development) and clearly labelled "Sample"
staff and customer records when run against a configured database.
"""

import asyncio
from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import text

from app.db.session import AsyncSessionLocal


SAMPLE_ADMIN_AUTH_ID = UUID("00000000-0000-0000-0000-000000000001")
SAMPLE_STAFF_AUTH_ID = UUID("00000000-0000-0000-0000-000000000002")
SAMPLE_CUSTOMER_A_AUTH_ID = UUID("00000000-0000-0000-0000-000000000003")
SAMPLE_CUSTOMER_B_AUTH_ID = UUID("00000000-0000-0000-0000-000000000004")


async def seed_sample_users() -> None:
    now = datetime.now(timezone.utc)
    async with AsyncSessionLocal() as session:
        async with session.begin():
            # Set admin context for seeding
            await session.execute(
                text("SELECT set_config('request.jwt.claims', :claims, true)"),
                {"claims": f'{{"sub": "{SAMPLE_ADMIN_AUTH_ID}"}}'},
            )
            # Note: Initial admin row must exist or be seeded via migration/superuser
            await session.execute(
                text(
                    """
                    INSERT INTO public.users (id, auth_user_id, email, role, status, created_at, updated_at)
                    VALUES (:id, :auth_id, 'admin@applybridge.local', 'admin', 'active', :now, :now)
                    ON CONFLICT (email) DO NOTHING
                    """
                ),
                {"id": uuid4(), "auth_id": SAMPLE_ADMIN_AUTH_ID, "now": now},
            )
            await session.execute(
                text(
                    """
                    INSERT INTO public.users (id, auth_user_id, email, role, status, created_at, updated_at)
                    VALUES (:id, :auth_id, 'sample.staff@applybridge.local', 'staff', 'active', :now, :now)
                    ON CONFLICT (email) DO NOTHING
                    """
                ),
                {"id": uuid4(), "auth_id": SAMPLE_STAFF_AUTH_ID, "now": now},
            )
            await session.execute(
                text(
                    """
                    INSERT INTO public.users (id, auth_user_id, email, role, status, created_at, updated_at)
                    VALUES (:id, :auth_id, 'sample.customer.a@applybridge.local', 'customer', 'active', :now, :now)
                    ON CONFLICT (email) DO NOTHING
                    """
                ),
                {"id": uuid4(), "auth_id": SAMPLE_CUSTOMER_A_AUTH_ID, "now": now},
            )
            await session.execute(
                text(
                    """
                    INSERT INTO public.users (id, auth_user_id, email, role, status, created_at, updated_at)
                    VALUES (:id, :auth_id, 'sample.customer.b@applybridge.local', 'customer', 'active', :now, :now)
                    ON CONFLICT (email) DO NOTHING
                    """
                ),
                {"id": uuid4(), "auth_id": SAMPLE_CUSTOMER_B_AUTH_ID, "now": now},
            )
    print("Sample users seeded (idempotent).")


if __name__ == "__main__":
    asyncio.run(seed_sample_users())
