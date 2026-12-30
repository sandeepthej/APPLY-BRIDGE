from datetime import datetime, timezone
from urllib.parse import urlparse, urlunparse
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.all_models import (
    Application,
    CustomerAssignment,
    Notification,
    Subscription,
)
from app.models.core import Customer


def normalize_job_url(url: str) -> str:
    parsed = urlparse(url.strip())
    scheme = (parsed.scheme or "https").lower()
    netloc = parsed.netloc.lower()
    path = parsed.path.rstrip("/") or "/"
    return urlunparse((scheme, netloc, path, "", "", ""))


async def create_notification(
    db: AsyncSession,
    *,
    recipient_user_id: UUID,
    ntype: str,
    title: str,
    body: str,
    metadata: dict | None = None,
) -> None:
    """Create an in-app notification (never include salary or sensitive PII)."""
    db.add(
        Notification(
            id=uuid4(),
            recipient_user_id=recipient_user_id,
            type=ntype,
            title=title,
            body=body,
            channel="in_app",
            is_read=False,
            metadata_json=metadata or {},
            created_at=datetime.now(timezone.utc),
        )
    )


async def check_duplicate_application(
    db: AsyncSession,
    *,
    customer_id: UUID,
    source_job_id: str | None,
    normalized_url: str,
    company_name: str,
    role_title: str,
    location: str,
) -> Application | None:
    """
    One application per customer per job (source job ID, normalized URL,
    or company + role + location), ignoring Failed, Declined, Withdrawn.
    """
    conditions = [
        Application.normalized_url == normalized_url,
        (
            (func.lower(Application.company_name) == company_name.strip().lower())
            & (func.lower(Application.role_title) == role_title.strip().lower())
            & (func.lower(Application.location) == location.strip().lower())
        ),
    ]
    if source_job_id:
        conditions.append(Application.source_job_id == source_job_id)

    res = await db.execute(
        select(Application).where(
            Application.customer_id == customer_id,
            Application.deleted_at.is_(None),
            Application.status.notin_(["Failed", "Declined", "Withdrawn"]),
            or_(*conditions),
        )
    )
    return res.scalar_one_or_none()


async def check_application_eligibility(
    db: AsyncSession,
    *,
    customer_id: UUID,
    staff_id: UUID | None = None,
) -> Customer:
    """
    Applications are allowed ONLY when:
    1. Customer is Active (not Paused, Suspended, Onboarding, Unassigned, Closed)
    2. Customer has an Active subscription
    3. Customer has an active primary assigned executive (matching staff_id if provided)
    """
    cust_res = await db.execute(
        select(Customer).where(Customer.id == customer_id, Customer.deleted_at.is_(None))
    )
    cust = cust_res.scalar_one_or_none()
    if not cust:
        raise HTTPException(status_code=404, detail="Customer not found.")
    if cust.status != "Active":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Customer is {cust.status} and cannot receive new applications.",
        )

    sub_res = await db.execute(
        select(Subscription).where(
            Subscription.customer_id == customer_id,
            Subscription.status == "Active",
        )
    )
    if not sub_res.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Customer does not have an Active subscription.",
        )

    assign_q = select(CustomerAssignment).where(
        CustomerAssignment.customer_id == customer_id,
        CustomerAssignment.is_active.is_(True),
        CustomerAssignment.is_primary.is_(True),
    )
    if staff_id is not None:
        assign_q = assign_q.where(CustomerAssignment.staff_id == staff_id)
    assign_res = await db.execute(assign_q)
    if not assign_res.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Customer does not have an active assignment to this executive.",
        )

    return cust
