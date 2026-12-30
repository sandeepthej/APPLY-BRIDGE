from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID, uuid4

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.security import (
    CurrentUser,
    get_client_ip,
    get_current_user,
    get_db,
    require_roles,
)
from app.db.session import AsyncSessionLocal, set_rls_claims
from app.models.core import Customer, Staff, User
from app.schemas.core import (
    AcceptStaffInviteRequest,
    ApiResponse,
    RegisterCustomerRequest,
    UserProfileSummary,
)
from app.services.audit import log_activity

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=ApiResponse, status_code=status.HTTP_201_CREATED)
async def register_customer(
    payload: RegisterCustomerRequest,
    request: Request,
) -> ApiResponse:
    """
    Public registration creates CUSTOMERS ONLY.
    Never accepts role from request body.
    """
    settings = get_settings()
    if not settings.SUPABASE_URL or (
        not settings.SUPABASE_SERVICE_ROLE_KEY and not settings.SUPABASE_ANON_KEY
    ):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Registration is not configured (missing Supabase Auth credentials).",
        )

    async with httpx.AsyncClient(timeout=10.0) as client:
        if settings.SUPABASE_SERVICE_ROLE_KEY:
            resp = await client.post(
                f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/admin/users",
                headers={
                    "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
                    "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "email": payload.email,
                    "password": payload.password,
                    "email_confirm": False,
                },
            )
            auth_data = resp.json()
            auth_id_raw = auth_data.get("id")
        else:
            resp = await client.post(
                f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/signup",
                headers={
                    "apikey": settings.SUPABASE_ANON_KEY,
                    "Content-Type": "application/json",
                },
                json={
                    "email": payload.email,
                    "password": payload.password,
                },
            )
            auth_data = resp.json()
            auth_id_raw = (auth_data.get("user") or {}).get("id") or auth_data.get("id")

    if resp.status_code >= 400 or not auth_id_raw:
        detail = auth_data.get("msg") or auth_data.get("message") or auth_data.get("error_description") or "Registration failed."
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)

    auth_user_id = UUID(auth_id_raw)

    async with AsyncSessionLocal() as session:
        async with session.begin():
            await set_rls_claims(session, auth_user_id)
            existing = await session.execute(
                select(User).where(User.auth_user_id == auth_user_id)
            )
            if existing.scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="An account with this email already exists. Please sign in or verify your email.",
                )

            now = datetime.now(timezone.utc)
            user = User(
                id=uuid4(),
                auth_user_id=auth_user_id,
                email=payload.email.lower(),
                role="customer",
                status="active",
                mfa_enabled=False,
                created_at=now,
                updated_at=now,
            )
            session.add(user)
            await session.flush()

            customer = Customer(
                id=uuid4(),
                user_id=user.id,
                full_name=payload.full_name,
                phone=payload.phone,
                status="Onboarding",
                onboarding_step=1,
                created_at=now,
                updated_at=now,
            )
            session.add(customer)
            await session.flush()

            await log_activity(
                session,
                actor_user_id=user.id,
                actor_role="customer",
                action="customer.registered",
                target_entity="customers",
                target_id=customer.id,
                ip_address=get_client_ip(request),
            )

    return ApiResponse(
        data={
            "user_id": str(user.id),
            "customer_id": str(customer.id),
            "customer_code": customer.customer_code,
            "role": "customer",
            "status": customer.status,
        }
    )


@router.get("/me", response_model=ApiResponse)
async def get_me(
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    summary = UserProfileSummary(
        id=current_user.id,
        email=current_user.email,
        role=current_user.role,
        status=current_user.status,
        mfa_enabled=current_user.mfa_enabled,
    )

    if current_user.role == "customer":
        res = await db.execute(select(Customer).where(Customer.user_id == current_user.id))
        cust = res.scalar_one_or_none()
        if cust:
            summary.customer_code = cust.customer_code
            summary.customer_status = cust.status
            summary.onboarding_step = cust.onboarding_step
            summary.full_name = cust.full_name
    elif current_user.role == "staff":
        res = await db.execute(select(Staff).where(Staff.user_id == current_user.id))
        staff = res.scalar_one_or_none()
        if staff:
            summary.staff_code = staff.staff_code
            summary.staff_status = staff.status
            summary.full_name = staff.full_name

    return ApiResponse(data=summary)


@router.post("/staff-invite/accept", response_model=ApiResponse)
async def accept_staff_invite(
    payload: AcceptStaffInviteRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    res = await db.execute(select(Staff).where(Staff.user_id == current_user.id))
    staff = res.scalar_one_or_none()
    if not staff:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Staff invitation record not found.",
        )

    staff.full_name = payload.full_name
    if payload.phone is not None:
        staff.phone = payload.phone
    staff.status = "active"

    await log_activity(
        db,
        actor_user_id=current_user.id,
        actor_role="staff",
        action="staff.invite_accepted",
        target_entity="staff",
        target_id=staff.id,
        ip_address=get_client_ip(request),
    )

    return ApiResponse(
        data={
            "staff_id": str(staff.id),
            "staff_code": staff.staff_code,
            "status": staff.status,
        }
    )
