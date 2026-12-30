import asyncio
import os
import sys
import asyncpg


async def promote(email: str) -> None:
    dsn = os.getenv("ADMIN_DATABASE_URL")
    if not dsn:
        print("Error: set ADMIN_DATABASE_URL environment variable first.")
        sys.exit(1)

    conn = await asyncpg.connect(dsn)
    try:
        auth_row = await conn.fetchrow(
            "SELECT id, email, email_confirmed_at FROM auth.users WHERE LOWER(email) = LOWER($1)",
            email,
        )
        print("auth.users:", dict(auth_row) if auth_row else None)
        if not auth_row:
            print("User not found in auth.users. Register or create the user in Supabase Auth first.")
            return

        await conn.execute(
            """
            INSERT INTO public.users (auth_user_id, email, role, status)
            VALUES ($1, $2, 'admin', 'active')
            ON CONFLICT (auth_user_id) DO UPDATE SET role = 'admin', status = 'active'
            """,
            auth_row["id"],
            auth_row["email"].lower(),
        )
        pub_row = await conn.fetchrow(
            "SELECT id, email, role, status FROM public.users WHERE auth_user_id = $1",
            auth_row["id"],
        )
        print("public.users:", dict(pub_row) if pub_row else None)
    finally:
        await conn.close()


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python promote_admin.py <email>")
        sys.exit(1)
    asyncio.run(promote(sys.argv[1]))
