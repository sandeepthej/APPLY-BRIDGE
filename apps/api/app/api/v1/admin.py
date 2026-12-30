import csv
import io
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Annotated
from uuid import UUID, uuid4

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.email import send_email
from app.core.config import get_settings
from app.core.security import CurrentUser, get_client_ip, get_db, require_roles
from app.models.all_models import (
    Application,
    ApplicationProof,
    ApplicationStatusHistory,
    CustomerAssignment,
    Interview,
    JobPreference,
    JobSource,
    Payment,
    Resume,
    Setting,
    Subscription,
)
from app.models.core import ActivityLog, Customer, Plan, Staff, User
from app.schemas.core import ApiResponse
from app.services.audit import log_activity
from app.services.workflows import create_notification

router = APIRouter(prefix="/admin", tags=["admin"])


def _date_bounds(date_filter: str, start_date: str | None, end_date: str | None):
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    if date_filter == "today":
        return today_start, now
    if date_filter == "yesterday":
        return today_start - timedelta(days=1), today_start
    if date_filter == "7d":
        return now - timedelta(days=7), now
    if date_filter == "30d":
        return now - timedelta(days=30), now
    if date_filter == "this_month":
        return today_start.replace(day=1), now
    if date_filter == "last_month":
        first_this = today_start.replace(day=1)
        last_prev = first_this - timedelta(seconds=1)
        return last_prev.replace(day=1, hour=0, minute=0, second=0, microsecond=0), first_this
    if date_filter == "custom" and start_date and end_date:
        return datetime.fromisoformat(start_date), datetime.fromisoformat(end_date)
    return datetime(2020, 1, 1, tzinfo=timezone.utc), now


@router.get("/overview", response_model=ApiResponse)
async def admin_overview(
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
    date_filter: str = Query(default="30d"),
    start_date: str | None = None,
    end_date: str | None = None,
) -> ApiResponse:
    dt_start, dt_end = _date_bounds(date_filter, start_date, end_date)
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = today_start.replace(day=1)

    total_customers = (await db.execute(select(func.count(Customer.id)).where(Customer.deleted_at.is_(None)))).scalar() or 0
    active_customers = (await db.execute(select(func.count(Customer.id)).where(Customer.status == "Active", Customer.deleted_at.is_(None)))).scalar() or 0
    paused_customers = (await db.execute(select(func.count(Customer.id)).where(Customer.status == "Paused", Customer.deleted_at.is_(None)))).scalar() or 0
    suspended_customers = (await db.execute(select(func.count(Customer.id)).where(Customer.status == "Suspended", Customer.deleted_at.is_(None)))).scalar() or 0
    unassigned_customers = (await db.execute(select(func.count(Customer.id)).where(Customer.status == "Unassigned", Customer.deleted_at.is_(None)))).scalar() or 0
    new_today = (await db.execute(select(func.count(Customer.id)).where(Customer.created_at >= today_start, Customer.deleted_at.is_(None)))).scalar() or 0

    total_staff = (await db.execute(select(func.count(Staff.id)).where(Staff.deleted_at.is_(None)))).scalar() or 0
    active_staff = (await db.execute(select(func.count(Staff.id)).where(Staff.status == "active", Staff.deleted_at.is_(None)))).scalar() or 0

    # Verified count STRICTLY from application_proofs.verification_status == 'verified'
    verified_total = (await db.execute(select(func.count(ApplicationProof.id)).where(ApplicationProof.verification_status == "verified"))).scalar() or 0
    verified_period = (await db.execute(select(func.count(ApplicationProof.id)).where(ApplicationProof.verification_status == "verified", ApplicationProof.submitted_at.between(dt_start, dt_end)))).scalar() or 0
    verified_today = (await db.execute(select(func.count(ApplicationProof.id)).where(ApplicationProof.verification_status == "verified", ApplicationProof.submitted_at >= today_start))).scalar() or 0
    verified_month = (await db.execute(select(func.count(ApplicationProof.id)).where(ApplicationProof.verification_status == "verified", ApplicationProof.submitted_at >= month_start))).scalar() or 0
    pending_verification = (await db.execute(select(func.count(ApplicationProof.id)).where(ApplicationProof.verification_status == "pending"))).scalar() or 0
    failed_apps = (await db.execute(select(func.count(Application.id)).where(Application.status == "Failed", Application.deleted_at.is_(None)))).scalar() or 0

    responses_count = (await db.execute(select(func.count(Interview.id)))).scalar() or 0
    scheduled_interviews = (await db.execute(select(func.count(Interview.id)).where(Interview.status == "Scheduled"))).scalar() or 0

    active_subs = (await db.execute(select(func.count(Subscription.id)).where(Subscription.status == "Active"))).scalar() or 0
    expired_subs = (await db.execute(select(func.count(Subscription.id)).where(Subscription.status == "Expired"))).scalar() or 0

    total_rev = (await db.execute(select(func.coalesce(func.sum(Payment.amount_inr), 0)).where(Payment.status == "captured"))).scalar() or Decimal("0")
    monthly_rev = (await db.execute(select(func.coalesce(func.sum(Payment.amount_inr), 0)).where(Payment.status == "captured", Payment.paid_at >= month_start))).scalar() or Decimal("0")

    return ApiResponse(
        data={
            "customers": {
                "total": total_customers,
                "active": active_customers,
                "paused": paused_customers,
                "suspended": suspended_customers,
                "unassigned": unassigned_customers,
                "new_today": new_today,
            },
            "staff": {"total": total_staff, "active": active_staff},
            "applications": {
                "verified_total": verified_total,
                "verified_in_period": verified_period,
                "verified_today": verified_today,
                "verified_this_month": verified_month,
                "pending_verification": pending_verification,
                "failed": failed_apps,
            },
            "interviews": {
                "recruiter_responses": responses_count,
                "scheduled": scheduled_interviews,
            },
            "subscriptions": {"active": active_subs, "expired": expired_subs},
            "revenue": {
                "monthly_inr": float(monthly_rev),
                "total_inr": float(total_rev),
            },
        },
        meta={
            "date_filter": date_filter,
            "verified_definition": "Counts only applications with a verified proof record (application_proofs.verification_status = 'verified').",
        },
    )


@router.get("/customers", response_model=ApiResponse)
async def list_customers(
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
    search: str | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> ApiResponse:
    q = select(Customer, User.email).join(User, User.id == Customer.user_id).where(Customer.deleted_at.is_(None))
    if status_filter:
        q = q.where(Customer.status == status_filter)
    if search:
        like = f"%{search.strip()}%"
        q = q.where(
            Customer.full_name.ilike(like)
            | Customer.customer_code.ilike(like)
            | User.email.ilike(like)
        )
    q = q.order_by(Customer.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    rows = (await db.execute(q)).all()

    items = []
    for cust, email in rows:
        assign_res = await db.execute(
            select(Staff.full_name, Staff.staff_code)
            .join(CustomerAssignment, CustomerAssignment.staff_id == Staff.id)
            .where(CustomerAssignment.customer_id == cust.id, CustomerAssignment.is_active.is_(True))
        )
        assign_row = assign_res.first()
        app_count = (await db.execute(select(func.count(Application.id)).where(Application.customer_id == cust.id, Application.deleted_at.is_(None)))).scalar() or 0
        items.append({
            "id": str(cust.id),
            "customer_code": cust.customer_code,
            "full_name": cust.full_name,
            "email": email,
            "phone": cust.phone,
            "location": cust.location,
            "experience_years": float(cust.total_experience_years) if cust.total_experience_years is not None else None,
            "current_title": cust.current_title,
            "status": cust.status,
            "executive": f"{assign_row[0]} ({assign_row[1]})" if assign_row else "Unassigned",
            "application_count": app_count,
            "created_at": cust.created_at,
        })
    return ApiResponse(data=items, meta={"page": page, "page_size": page_size})


@router.get("/customers/{customer_id}", response_model=ApiResponse)
async def get_customer_detail(
    customer_id: UUID,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    res = await db.execute(
        select(Customer, User.email).join(User, User.id == Customer.user_id).where(Customer.id == customer_id)
    )
    row = res.first()
    if not row:
        raise HTTPException(status_code=404, detail="Customer not found.")
    cust, email = row

    prefs = (await db.execute(select(JobPreference).where(JobPreference.customer_id == cust.id, JobPreference.is_current.is_(True)))).scalar_one_or_none()
    resumes = (await db.execute(select(Resume).where(Resume.customer_id == cust.id).order_by(Resume.version_number.desc()))).scalars().all()
    apps = (await db.execute(select(Application).where(Application.customer_id == cust.id, Application.deleted_at.is_(None)).order_by(Application.created_at.desc()))).scalars().all()
    interviews = (await db.execute(select(Interview).where(Interview.customer_id == cust.id).order_by(Interview.received_at.desc()))).scalars().all()
    assignments = (await db.execute(
        select(CustomerAssignment, Staff.full_name, Staff.staff_code)
        .join(Staff, Staff.id == CustomerAssignment.staff_id)
        .where(CustomerAssignment.customer_id == cust.id)
        .order_by(CustomerAssignment.assigned_at.desc())
    )).all()
    subs = (await db.execute(select(Subscription, Plan.name).join(Plan, Plan.id == Subscription.plan_id).where(Subscription.customer_id == cust.id).order_by(Subscription.created_at.desc()))).all()
    logs = (await db.execute(select(ActivityLog).where(ActivityLog.target_id == cust.id).order_by(ActivityLog.created_at.desc()).limit(50))).scalars().all()

    return ApiResponse(
        data={
            "personal": {
                "id": str(cust.id),
                "customer_code": cust.customer_code,
                "full_name": cust.full_name,
                "email": email,
                "phone": cust.phone,
                "location": cust.location,
                "status": cust.status,
                "created_at": cust.created_at,
            },
            "professional": {
                "current_company": cust.current_company,
                "current_title": cust.current_title,
                "total_experience_years": float(cust.total_experience_years) if cust.total_experience_years is not None else None,
                "current_salary_inr": float(cust.current_salary_inr) if cust.current_salary_inr is not None else None,
                "expected_salary_inr": float(cust.expected_salary_inr) if cust.expected_salary_inr is not None else None,
                "notice_period_days": cust.notice_period_days,
                "skills": cust.skills,
                "education": cust.education,
                "work_history": cust.work_history,
            },
            "preferences": {
                "preferred_titles": prefs.preferred_titles,
                "preferred_locations": prefs.preferred_locations,
                "work_modes": prefs.work_modes,
                "excluded_companies": prefs.excluded_companies,
                "instructions": prefs.instructions,
                "approval_mode": prefs.approval_mode,
            } if prefs else None,
            "resumes": [{"id": str(r.id), "version": r.version_number, "file_name": r.file_name, "is_current": r.is_current, "created_at": r.created_at} for r in resumes],
            "applications": [{"id": str(a.id), "company_name": a.company_name, "role_title": a.role_title, "status": a.status, "submitted_at": a.submitted_at} for a in apps],
            "interviews": [{"id": str(i.id), "company_name": i.company_name, "role_title": i.role_title, "status": i.status, "scheduled_at": i.scheduled_at} for i in interviews],
            "assignments": [{"id": str(ca.id), "staff_name": sn, "staff_code": sc, "is_active": ca.is_active, "assigned_at": ca.assigned_at, "ended_at": ca.ended_at, "reason": ca.reason} for ca, sn, sc in assignments],
            "subscriptions": [{"id": str(s.id), "plan_name": pn, "status": s.status, "starts_at": s.starts_at, "ends_at": s.ends_at} for s, pn in subs],
            "activity": [{"id": str(l.id), "action": l.action, "actor_role": l.actor_role, "created_at": l.created_at} for l in logs],
        }
    )


class UpdateCustomerStatusRequest(BaseModel):
    status: str = Field(pattern="^(Onboarding|Unassigned|Active|Paused|Suspended|Closed)$")
    reason: str | None = None


@router.patch("/customers/{customer_id}/status", response_model=ApiResponse)
async def update_customer_status(
    customer_id: UUID,
    payload: UpdateCustomerStatusRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = (await db.execute(select(Customer).where(Customer.id == customer_id))).scalar_one_or_none()
    if not cust:
        raise HTTPException(status_code=404, detail="Customer not found.")
    old = cust.status
    cust.status = payload.status
    await log_activity(
        db,
        actor_user_id=current_user.id,
        actor_role="admin",
        action="admin.customer_status_updated",
        target_entity="customers",
        target_id=cust.id,
        metadata={"from": old, "to": payload.status, "reason": payload.reason},
        ip_address=get_client_ip(request),
    )
    return ApiResponse(data={"id": str(cust.id), "status": cust.status})


# --- Assignments ---
@router.get("/assignments/unassigned", response_model=ApiResponse)
async def list_unassigned(
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    rows = (await db.execute(
        select(Customer, User.email)
        .join(User, User.id == Customer.user_id)
        .where(Customer.status == "Unassigned", Customer.deleted_at.is_(None))
        .order_by(Customer.created_at.asc())
    )).all()
    return ApiResponse(data=[{
        "id": str(c.id),
        "customer_code": c.customer_code,
        "full_name": c.full_name,
        "email": e,
        "location": c.location,
        "created_at": c.created_at,
    } for c, e in rows])


class AssignRequest(BaseModel):
    customer_id: UUID
    staff_id: UUID
    reason: str | None = None


@router.post("/assignments", response_model=ApiResponse)
async def assign_customer(
    payload: AssignRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = (await db.execute(select(Customer).where(Customer.id == payload.customer_id))).scalar_one_or_none()
    staff = (await db.execute(select(Staff).where(Staff.id == payload.staff_id, Staff.status == "active"))).scalar_one_or_none()
    if not cust or not staff:
        raise HTTPException(status_code=404, detail="Customer or active staff member not found.")

    now = datetime.now(timezone.utc)
    # Deactivate any prior primary assignment safely in the same transaction
    await db.execute(
        update(CustomerAssignment)
        .where(CustomerAssignment.customer_id == cust.id, CustomerAssignment.is_active.is_(True))
        .values(is_active=False, ended_at=now, reason=payload.reason or "Reassigned")
    )
    assignment = CustomerAssignment(
        id=uuid4(),
        customer_id=cust.id,
        staff_id=staff.id,
        assigned_by=current_user.id,
        is_active=True,
        is_primary=True,
        assigned_at=now,
        reason=payload.reason or "Initial assignment",
        created_at=now,
        updated_at=now,
    )
    db.add(assignment)
    if cust.status == "Unassigned":
        cust.status = "Active"

    await create_notification(
        db,
        recipient_user_id=staff.user_id,
        ntype="assignment",
        title="New Customer Assigned",
        body=f"{cust.full_name} ({cust.customer_code}) has been assigned to you.",
    )
    await create_notification(
        db,
        recipient_user_id=cust.user_id,
        ntype="assignment",
        title="Dedicated Executive Assigned",
        body=f"{staff.full_name} ({staff.staff_code}) is now your dedicated executive.",
    )

    staff_user = (await db.execute(select(User).where(User.id == staff.user_id))).scalar_one_or_none()
    cust_user = (await db.execute(select(User).where(User.id == cust.user_id))).scalar_one_or_none()
    if staff_user:
        await send_email(
            staff_user.email,
            f"New Customer Assigned: {cust.full_name} ({cust.customer_code})",
            f"<p>Hello {staff.full_name},</p><p><strong>{cust.full_name}</strong> ({cust.customer_code}) has been assigned to you on APPLY BRIDGE. Please review their profile and preferences in your Staff Workspace.</p>",
        )
    if cust_user:
        await send_email(
            cust_user.email,
            "Your Dedicated APPLY BRIDGE Executive Has Been Assigned",
            f"<p>Hello {cust.full_name},</p><p><strong>{staff.full_name}</strong> ({staff.staff_code}) is now your dedicated executive on APPLY BRIDGE.</p>",
        )
    await log_activity(
        db,
        actor_user_id=current_user.id,
        actor_role="admin",
        action="admin.customer_assigned",
        target_entity="customer_assignments",
        target_id=assignment.id,
        metadata={"customer_id": str(cust.id), "staff_id": str(staff.id), "reason": payload.reason},
        ip_address=get_client_ip(request),
    )
    return ApiResponse(data={"assignment_id": str(assignment.id), "customer_status": cust.status})


class BulkTransferRequest(BaseModel):
    from_staff_id: UUID
    to_staff_id: UUID
    reason: str = Field(min_length=3)


@router.post("/assignments/bulk-transfer", response_model=ApiResponse)
async def bulk_transfer_customers(
    payload: BulkTransferRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    to_staff = (await db.execute(select(Staff).where(Staff.id == payload.to_staff_id, Staff.status == "active"))).scalar_one_or_none()
    if not to_staff:
        raise HTTPException(status_code=404, detail="Target active staff member not found.")

    active_rows = (await db.execute(
        select(CustomerAssignment).where(
            CustomerAssignment.staff_id == payload.from_staff_id,
            CustomerAssignment.is_active.is_(True),
        )
    )).scalars().all()
    now = datetime.now(timezone.utc)
    count = 0
    for old_assign in active_rows:
        old_assign.is_active = False
        old_assign.ended_at = now
        old_assign.reason = payload.reason
        db.add(CustomerAssignment(
            id=uuid4(),
            customer_id=old_assign.customer_id,
            staff_id=to_staff.id,
            assigned_by=current_user.id,
            is_active=True,
            is_primary=True,
            assigned_at=now,
            reason=payload.reason,
            created_at=now,
            updated_at=now,
        ))
        count += 1

    await log_activity(
        db,
        actor_user_id=current_user.id,
        actor_role="admin",
        action="admin.bulk_transfer",
        target_entity="staff",
        target_id=to_staff.id,
        metadata={"from_staff_id": str(payload.from_staff_id), "transferred_count": count, "reason": payload.reason},
        ip_address=get_client_ip(request),
    )
    return ApiResponse(data={"transferred_count": count})


# --- Staff Management ---
@router.get("/staff", response_model=ApiResponse)
async def list_staff(
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    rows = (await db.execute(
        select(Staff, User.email).join(User, User.id == Staff.user_id).where(Staff.deleted_at.is_(None)).order_by(Staff.created_at.desc())
    )).all()
    out = []
    for s, email in rows:
        workload = (await db.execute(select(func.count(CustomerAssignment.id)).where(CustomerAssignment.staff_id == s.id, CustomerAssignment.is_active.is_(True)))).scalar() or 0
        verified = (await db.execute(
            select(func.count(ApplicationProof.id))
            .join(Application, Application.id == ApplicationProof.application_id)
            .where(Application.staff_id == s.id, ApplicationProof.verification_status == "verified")
        )).scalar() or 0
        out.append({
            "id": str(s.id),
            "staff_code": s.staff_code,
            "full_name": s.full_name,
            "email": email,
            "phone": s.phone,
            "max_capacity": s.max_capacity,
            "current_workload": workload,
            "verified_submissions": verified,
            "status": s.status,
        })
    return ApiResponse(data=out)


class InviteStaffRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    phone: str | None = None
    max_capacity: int = Field(default=15, ge=1, le=100)


@router.post("/staff/invite", response_model=ApiResponse, status_code=status.HTTP_201_CREATED)
async def invite_staff(
    payload: InviteStaffRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    settings = get_settings()
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Staff email invite requires SUPABASE_SERVICE_ROLE_KEY in .env (Not configured).",
        )
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(
            f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/invite",
            headers={
                "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
                "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "email": payload.email,
                "redirect_to": f"{settings.FRONTEND_URL.rstrip('/')}/staff/accept-invite",
            },
        )
    if resp.status_code >= 400:
        err_body = resp.json() if resp.headers.get("content-type", "").startswith("application/json") else {}
        err_msg = err_body.get("msg") or err_body.get("message") or err_body.get("error_description") or resp.text
        raise HTTPException(status_code=400, detail=f"Supabase invite failed: {err_msg}")

    auth_user_id = UUID(resp.json()["id"])
    now = datetime.now(timezone.utc)
    existing_user = (await db.execute(select(User).where(User.auth_user_id == auth_user_id))).scalar_one_or_none()
    if existing_user:
        if existing_user.deleted_at is None:
            raise HTTPException(status_code=409, detail="A user with this email is already active.")
        existing_user.email = payload.email.lower()
        existing_user.role = "staff"
        existing_user.status = "active"
        existing_user.deleted_at = None
        existing_user.updated_at = now
        user = existing_user
    else:
        user = User(id=uuid4(), auth_user_id=auth_user_id, email=payload.email.lower(), role="staff", status="active", created_at=now, updated_at=now)
        db.add(user)
        await db.flush()

    existing_staff = (await db.execute(select(Staff).where(Staff.user_id == user.id))).scalar_one_or_none()
    if existing_staff:
        existing_staff.full_name = payload.full_name
        existing_staff.phone = payload.phone
        existing_staff.max_capacity = payload.max_capacity
        existing_staff.status = "pending"
        existing_staff.deleted_at = None
        existing_staff.updated_at = now
        staff = existing_staff
    else:
        staff = Staff(id=uuid4(), user_id=user.id, full_name=payload.full_name, phone=payload.phone, max_capacity=payload.max_capacity, status="pending", created_at=now, updated_at=now)
        db.add(staff)
        await db.flush()
    await log_activity(db, actor_user_id=current_user.id, actor_role="admin", action="admin.staff_invited", target_entity="staff", target_id=staff.id, ip_address=get_client_ip(request))
    return ApiResponse(data={"staff_id": str(staff.id), "staff_code": staff.staff_code})


class DeactivateStaffRequest(BaseModel):
    transfer_to_staff_id: UUID | None = None
    reason: str = Field(min_length=3)


@router.post("/staff/{staff_id}/deactivate", response_model=ApiResponse)
async def deactivate_staff(
    staff_id: UUID,
    payload: DeactivateStaffRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    staff = (await db.execute(select(Staff).where(Staff.id == staff_id))).scalar_one_or_none()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found.")
    active_assignments = (await db.execute(
        select(CustomerAssignment).where(CustomerAssignment.staff_id == staff_id, CustomerAssignment.is_active.is_(True))
    )).scalars().all()

    if active_assignments and not payload.transfer_to_staff_id:
        raise HTTPException(
            status_code=400,
            detail="Staff has active assigned customers. Provide transfer_to_staff_id for controlled reassignment.",
        )

    now = datetime.now(timezone.utc)
    if active_assignments and payload.transfer_to_staff_id:
        target = (await db.execute(select(Staff).where(Staff.id == payload.transfer_to_staff_id, Staff.status == "active"))).scalar_one_or_none()
        if not target:
            raise HTTPException(status_code=404, detail="Target active staff member not found.")
        for a in active_assignments:
            a.is_active = False
            a.ended_at = now
            a.reason = payload.reason
            db.add(CustomerAssignment(id=uuid4(), customer_id=a.customer_id, staff_id=target.id, assigned_by=current_user.id, is_active=True, is_primary=True, assigned_at=now, reason=payload.reason, created_at=now, updated_at=now))

    staff.status = "inactive"
    await log_activity(db, actor_user_id=current_user.id, actor_role="admin", action="admin.staff_deactivated", target_entity="staff", target_id=staff.id, metadata={"reassigned": len(active_assignments)}, ip_address=get_client_ip(request))
    return ApiResponse(data={"status": staff.status, "reassigned_customers": len(active_assignments)})


@router.delete("/staff/{staff_id}", response_model=ApiResponse)
async def remove_staff(
    staff_id: UUID,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    staff = (await db.execute(select(Staff).where(Staff.id == staff_id, Staff.deleted_at.is_(None)))).scalar_one_or_none()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff member not found.")
    active_assignments = (await db.execute(
        select(CustomerAssignment).where(CustomerAssignment.staff_id == staff_id, CustomerAssignment.is_active.is_(True))
    )).scalars().all()
    if active_assignments:
        raise HTTPException(
            status_code=400,
            detail="Cannot remove staff with active assigned customers. Reassign or transfer them first.",
        )

    now = datetime.now(timezone.utc)
    staff.status = "inactive"
    staff.deleted_at = now
    user = (await db.execute(select(User).where(User.id == staff.user_id))).scalar_one_or_none()
    if user:
        settings = get_settings()
        if settings.SUPABASE_URL and settings.SUPABASE_SERVICE_ROLE_KEY:
            async with httpx.AsyncClient(timeout=10.0) as client:
                await client.delete(
                    f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/admin/users/{user.auth_user_id}",
                    headers={
                        "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
                        "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
                    },
                )
        user.status = "deactivated"
        user.deleted_at = now
        user.email = f"deleted_{user.id}_{user.email}"
    await log_activity(db, actor_user_id=current_user.id, actor_role="admin", action="admin.staff_removed", target_entity="staff", target_id=staff.id, ip_address=get_client_ip(request))
    return ApiResponse(data={"removed": True, "staff_id": str(staff.id)})


# --- Applications & Proof Verification ---
@router.get("/applications", response_model=ApiResponse)
async def list_all_applications(
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
    status_filter: str | None = Query(default=None, alias="status"),
    verification_status: str | None = None,
) -> ApiResponse:
    q = (
        select(Application, Customer.full_name, Staff.full_name, ApplicationProof)
        .join(Customer, Customer.id == Application.customer_id)
        .join(Staff, Staff.id == Application.staff_id)
        .outerjoin(ApplicationProof, ApplicationProof.application_id == Application.id)
        .where(Application.deleted_at.is_(None))
        .order_by(Application.created_at.desc())
    )
    if status_filter:
        q = q.where(Application.status == status_filter)
    if verification_status:
        q = q.where(ApplicationProof.verification_status == verification_status)
    rows = (await db.execute(q.limit(100))).all()
    return ApiResponse(data=[{
        "id": str(a.id),
        "customer_name": cn,
        "staff_name": sn,
        "company_name": a.company_name,
        "role_title": a.role_title,
        "status": a.status,
        "submitted_at": a.submitted_at,
        "proof_id": str(p.id) if p else None,
        "verification_status": p.verification_status if p else None,
        "reference_number": p.reference_number if p else a.reference_number,
    } for a, cn, sn, p in rows])


@router.post("/applications/{application_id}/proof/verify", response_model=ApiResponse)
async def verify_proof(
    application_id: UUID,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    proof = (await db.execute(select(ApplicationProof).where(ApplicationProof.application_id == application_id))).scalar_one_or_none()
    app_row = (await db.execute(select(Application).where(Application.id == application_id))).scalar_one_or_none()
    if not proof or not app_row:
        raise HTTPException(status_code=404, detail="Application proof not found.")
    now = datetime.now(timezone.utc)
    proof.verification_status = "verified"
    proof.verified_by = current_user.id
    proof.verified_at = now
    if app_row.status == "Submitted":
        db.add(ApplicationStatusHistory(id=uuid4(), application_id=app_row.id, from_status=app_row.status, to_status="Verified", changed_by=current_user.id, created_at=now))
        app_row.status = "Verified"
    await log_activity(db, actor_user_id=current_user.id, actor_role="admin", action="admin.proof_verified", target_entity="application_proofs", target_id=proof.id, ip_address=get_client_ip(request))
    return ApiResponse(data={"verification_status": "verified", "application_status": app_row.status})


class RejectProofRequest(BaseModel):
    reason: str = Field(min_length=3)


@router.post("/applications/{application_id}/proof/reject", response_model=ApiResponse)
async def reject_proof(
    application_id: UUID,
    payload: RejectProofRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    proof = (await db.execute(select(ApplicationProof).where(ApplicationProof.application_id == application_id))).scalar_one_or_none()
    app_row = (await db.execute(select(Application).where(Application.id == application_id))).scalar_one_or_none()
    if not proof or not app_row:
        raise HTTPException(status_code=404, detail="Application proof not found.")
    now = datetime.now(timezone.utc)
    proof.verification_status = "rejected"
    proof.rejection_reason = payload.reason
    proof.verified_by = current_user.id
    proof.verified_at = now
    db.add(ApplicationStatusHistory(id=uuid4(), application_id=app_row.id, from_status=app_row.status, to_status="Failed", changed_by=current_user.id, reason=payload.reason, created_at=now))
    app_row.status = "Failed"
    app_row.failure_reason = payload.reason
    await log_activity(db, actor_user_id=current_user.id, actor_role="admin", action="admin.proof_rejected", target_entity="application_proofs", target_id=proof.id, metadata={"reason": payload.reason}, ip_address=get_client_ip(request))
    return ApiResponse(data={"verification_status": "rejected", "application_status": app_row.status})


class BulkVerifyRequest(BaseModel):
    application_ids: list[UUID] = Field(min_length=1)


@router.post("/applications/proofs/bulk-verify", response_model=ApiResponse)
async def bulk_verify_proofs(
    payload: BulkVerifyRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    now = datetime.now(timezone.utc)
    verified_count = 0
    for app_id in payload.application_ids:
        proof = (await db.execute(select(ApplicationProof).where(ApplicationProof.application_id == app_id))).scalar_one_or_none()
        app_row = (await db.execute(select(Application).where(Application.id == app_id))).scalar_one_or_none()
        if proof and app_row and proof.verification_status == "pending":
            proof.verification_status = "verified"
            proof.verified_by = current_user.id
            proof.verified_at = now
            if app_row.status == "Submitted":
                app_row.status = "Verified"
                db.add(ApplicationStatusHistory(id=uuid4(), application_id=app_row.id, from_status="Submitted", to_status="Verified", changed_by=current_user.id, created_at=now))
            verified_count += 1
    await log_activity(db, actor_user_id=current_user.id, actor_role="admin", action="admin.proofs_bulk_verified", target_entity="application_proofs", metadata={"count": verified_count}, ip_address=get_client_ip(request))
    return ApiResponse(data={"verified_count": verified_count})


# --- Interviews, Billing, Job Sources, Audit Logs, Reports ---
@router.get("/interviews", response_model=ApiResponse)
async def list_all_interviews(
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    rows = (await db.execute(select(Interview, Customer.full_name).join(Customer, Customer.id == Interview.customer_id).order_by(Interview.received_at.desc()).limit(100))).all()
    return ApiResponse(data=[{"id": str(i.id), "customer_name": cn, "company_name": i.company_name, "role_title": i.role_title, "status": i.status, "scheduled_at": i.scheduled_at} for i, cn in rows])


@router.get("/plans", response_model=ApiResponse)
async def admin_list_plans(
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    plans = (await db.execute(select(Plan).order_by(Plan.display_order.asc()))).scalars().all()
    return ApiResponse(data=[{"id": str(p.id), "name": p.name, "slug": p.slug, "price_inr": float(p.price_inr), "daily_application_limit": p.daily_application_limit, "ai_enabled": p.ai_enabled, "is_active": p.is_active} for p in plans])


class UpdatePlanRequest(BaseModel):
    price_inr: Decimal | None = Field(default=None, ge=0)
    daily_application_limit: int | None = Field(default=None, ge=1)
    is_active: bool | None = None


@router.patch("/plans/{plan_id}", response_model=ApiResponse)
async def admin_update_plan(
    plan_id: UUID,
    payload: UpdatePlanRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    plan = (await db.execute(select(Plan).where(Plan.id == plan_id))).scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found.")
    if payload.price_inr is not None:
        plan.price_inr = payload.price_inr
    if payload.daily_application_limit is not None:
        plan.daily_application_limit = payload.daily_application_limit
    if payload.is_active is not None:
        plan.is_active = payload.is_active
    await log_activity(db, actor_user_id=current_user.id, actor_role="admin", action="admin.plan_updated", target_entity="plans", target_id=plan.id, ip_address=get_client_ip(request))
    return ApiResponse(data={"id": str(plan.id), "price_inr": float(plan.price_inr), "daily_application_limit": plan.daily_application_limit})


class ManualSubscriptionRequest(BaseModel):
    customer_id: UUID
    plan_id: UUID
    days: int = Field(default=30, ge=1, le=365)


@router.get("/subscriptions", response_model=ApiResponse)
async def list_subscriptions(
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    rows = (await db.execute(
        select(Subscription, Customer.full_name, Customer.customer_code, Plan.name)
        .join(Customer, Customer.id == Subscription.customer_id)
        .join(Plan, Plan.id == Subscription.plan_id)
        .order_by(Subscription.created_at.desc())
    )).all()
    return ApiResponse(data=[{"id": str(s.id), "customer_id": str(s.customer_id), "customer_name": cn, "customer_code": cc, "plan_name": pn, "status": s.status, "starts_at": s.starts_at, "ends_at": s.ends_at} for s, cn, cc, pn in rows])


@router.post("/subscriptions", response_model=ApiResponse, status_code=status.HTTP_201_CREATED)
async def create_manual_subscription(
    payload: ManualSubscriptionRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    now = datetime.now(timezone.utc)
    sub = Subscription(id=uuid4(), customer_id=payload.customer_id, plan_id=payload.plan_id, status="Active", starts_at=now, ends_at=now + timedelta(days=payload.days), activated_by=current_user.id, created_at=now, updated_at=now)
    db.add(sub)
    await log_activity(db, actor_user_id=current_user.id, actor_role="admin", action="admin.subscription_created_manual", target_entity="subscriptions", target_id=sub.id, ip_address=get_client_ip(request))
    return ApiResponse(data={"subscription_id": str(sub.id), "status": sub.status})


@router.post("/subscriptions/{subscription_id}/activate", response_model=ApiResponse)
async def activate_subscription(
    subscription_id: UUID,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    sub = (await db.execute(select(Subscription).where(Subscription.id == subscription_id))).scalar_one_or_none()
    if not sub:
        raise HTTPException(status_code=404, detail="Subscription not found.")
    now = datetime.now(timezone.utc)
    sub.status = "Active"
    sub.starts_at = sub.starts_at or now
    sub.ends_at = sub.ends_at or (now + timedelta(days=30))
    sub.activated_by = current_user.id
    await log_activity(db, actor_user_id=current_user.id, actor_role="admin", action="admin.subscription_activated", target_entity="subscriptions", target_id=sub.id, ip_address=get_client_ip(request))
    return ApiResponse(data={"id": str(sub.id), "status": sub.status})


@router.get("/payments", response_model=ApiResponse)
async def list_payments(
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    rows = (await db.execute(select(Payment, Customer.full_name).join(Customer, Customer.id == Payment.customer_id).order_by(Payment.created_at.desc()).limit(100))).all()
    return ApiResponse(data=[{"id": str(p.id), "customer_name": cn, "amount_inr": float(p.amount_inr), "provider": p.provider, "status": p.status, "refund_status": p.refund_status, "paid_at": p.paid_at} for p, cn in rows])


@router.get("/job-sources", response_model=ApiResponse)
async def list_job_sources(
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    sources = (await db.execute(select(JobSource).order_by(JobSource.name.asc()))).scalars().all()
    return ApiResponse(data=[{"id": str(s.id), "name": s.name, "source_type": s.source_type, "base_url": s.base_url, "is_active": s.is_active, "automation_permitted": s.automation_permitted} for s in sources])


class CreateJobSourceRequest(BaseModel):
    name: str = Field(min_length=2)
    source_type: str = Field(pattern="^(manual|api|csv|permitted_automation)$")
    base_url: str | None = None
    automation_permitted: bool = False


@router.post("/job-sources", response_model=ApiResponse, status_code=status.HTTP_201_CREATED)
async def create_job_source(
    payload: CreateJobSourceRequest,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    now = datetime.now(timezone.utc)
    src = JobSource(id=uuid4(), name=payload.name, source_type=payload.source_type, base_url=payload.base_url, is_active=True, automation_permitted=payload.automation_permitted, created_at=now, updated_at=now)
    db.add(src)
    return ApiResponse(data={"id": str(src.id), "name": src.name})


@router.get("/audit-logs", response_model=ApiResponse)
async def list_audit_logs(
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    logs = (await db.execute(select(ActivityLog).order_by(ActivityLog.created_at.desc()).limit(100))).scalars().all()
    return ApiResponse(data=[{"id": str(l.id), "actor_role": l.actor_role, "action": l.action, "target_entity": l.target_entity, "metadata": l.metadata_json, "created_at": l.created_at} for l in logs])


@router.get("/reports/export")
async def export_applications_csv(
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    rows = (await db.execute(
        select(Application, Customer.customer_code, Staff.staff_code)
        .join(Customer, Customer.id == Application.customer_id)
        .join(Staff, Staff.id == Application.staff_id)
        .order_by(Application.created_at.desc())
    )).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Application ID", "Customer Code", "Staff Code", "Company", "Role", "Status", "Submitted At"])
    for a, cc, sc in rows:
        writer.writerow([str(a.id), cc, sc, a.company_name, a.role_title, a.status, a.submitted_at.isoformat() if a.submitted_at else ""])
    return Response(content=buf.getvalue(), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=applybridge_applications.csv"})


@router.get("/settings", response_model=ApiResponse)
async def get_settings_list(
    current_user: Annotated[CurrentUser, Depends(require_roles("admin"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    rows = (await db.execute(select(Setting))).scalars().all()
    return ApiResponse(data=[{"key": s.key, "value": s.value, "description": s.description} for s in rows])
