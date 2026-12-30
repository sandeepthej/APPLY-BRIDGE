from uuid import UUID, uuid4
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.core import ActivityLog


async def log_activity(
    session: AsyncSession,
    *,
    actor_user_id: UUID | None,
    actor_role: str | None,
    action: str,
    target_entity: str,
    target_id: UUID | None = None,
    metadata: dict | None = None,
    ip_address: str | None = None,
) -> None:
    """Write an immutable, timestamped, attributed entry to activity_logs."""
    entry = ActivityLog(
        id=uuid4(),
        actor_user_id=actor_user_id,
        actor_role=actor_role,
        action=action,
        target_entity=target_entity,
        target_id=target_id,
        metadata_json=metadata or {},
        ip_address=ip_address,
        created_at=datetime.now(timezone.utc),
    )
    session.add(entry)
