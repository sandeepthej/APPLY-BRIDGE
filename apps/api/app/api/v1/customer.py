from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.storage import create_signed_url
from app.core.config import get_settings
from app.core.security import CurrentUser, bearer_scheme, get_client_ip, get_db, require_roles
from app.models.all_models import (
    Application,
    ApplicationProof,
    ApplicationStatusHistory,
    Approval,
    CustomerAssignment,
    CustomerJob,
    Interview,
    Job,
    JobPreference,
    Message,
    Resume,
    Subscription,
)
from app.models.core import Customer, Plan, Staff
from app.schemas.core import ApiResponse
from app.services.audit import log_activity
from app.services.workflows import create_notification

router = APIRouter(prefix="/customer", tags=["customer"])


async def _get_customer(db: AsyncSession, user_id: UUID) -> Customer:
    cust = (await db.execute(select(Customer).where(Customer.user_id == user_id))).scalar_one_or_none()
    if not cust:
        raise HTTPException(status_code=404, detail="Customer profile not found.")
    return cust


@router.get("/overview", response_model=ApiResponse)
async def customer_overview(
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = today_start.replace(day=1)

    verified_total = (await db.execute(
        select(func.count(ApplicationProof.id))
        .join(Application, Application.id == ApplicationProof.application_id)
        .where(Application.customer_id == cust.id, ApplicationProof.verification_status == "verified")
    )).scalar() or 0
    awaiting_verif = (await db.execute(
        select(func.count(ApplicationProof.id))
        .join(Application, Application.id == ApplicationProof.application_id)
        .where(Application.customer_id == cust.id, ApplicationProof.verification_status == "pending")
    )).scalar() or 0
    verified_today = (await db.execute(
        select(func.count(ApplicationProof.id))
        .join(Application, Application.id == ApplicationProof.application_id)
        .where(Application.customer_id == cust.id, ApplicationProof.verification_status == "verified", ApplicationProof.submitted_at >= today_start)
    )).scalar() or 0
    verified_month = (await db.execute(
        select(func.count(ApplicationProof.id))
        .join(Application, Application.id == ApplicationProof.application_id)
        .where(Application.customer_id == cust.id, ApplicationProof.verification_status == "verified", ApplicationProof.submitted_at >= month_start)
    )).scalar() or 0
    failed = (await db.execute(select(func.count(Application.id)).where(Application.customer_id == cust.id, Application.status == "Failed"))).scalar() or 0
    interviews_count = (await db.execute(select(func.count(Interview.id)).where(Interview.customer_id == cust.id))).scalar() or 0

    exec_row = (await db.execute(
        select(Staff.full_name, Staff.staff_code, CustomerAssignment.assigned_at)
        .join(CustomerAssignment, CustomerAssignment.staff_id == Staff.id)
        .where(CustomerAssignment.customer_id == cust.id, CustomerAssignment.is_active.is_(True))
    )).first()

    sub_row = (await db.execute(
        select(Subscription, Plan)
        .join(Plan, Plan.id == Subscription.plan_id)
        .where(Subscription.customer_id == cust.id)
        .order_by(Subscription.created_at.desc())
        .limit(1)
    )).first()

    curated_jobs = (await db.execute(
        select(CustomerJob, Job)
        .join(Job, Job.id == CustomerJob.job_id)
        .where(CustomerJob.customer_id == cust.id, CustomerJob.status == "shortlisted")
        .order_by(CustomerJob.created_at.desc())
        .limit(10)
    )).all()

    return ApiResponse(data={
        "customer_code": cust.customer_code,
        "full_name": cust.full_name,
        "status": cust.status,
        "verified_total": verified_total,
        "verified_today": verified_today,
        "verified_this_month": verified_month,
        "awaiting_verification": awaiting_verif,
        "failed": failed,
        "interviews": interviews_count,
        "executive": {"name": exec_row[0], "staff_code": exec_row[1], "assigned_at": exec_row[2]} if exec_row else None,
        "subscription": {
            "id": str(sub_row[0].id),
            "status": sub_row[0].status,
            "plan_slug": sub_row[1].slug,
            "plan_name": sub_row[1].name,
            "price_inr": float(sub_row[1].price_inr),
            "daily_limit": sub_row[1].daily_application_limit,
        } if sub_row else None,
        "curated_jobs": [
            {
                "id": str(j.id),
                "company_name": j.company_name,
                "title": j.title,
                "location": j.location,
                "work_mode": j.work_mode,
                "url": j.url,
            }
            for _, j in curated_jobs
        ],
    })


@router.get("/applications", response_model=ApiResponse)
async def customer_applications(
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    rows = (await db.execute(
        select(Application, Staff.full_name, ApplicationProof)
        .join(Staff, Staff.id == Application.staff_id)
        .outerjoin(ApplicationProof, ApplicationProof.application_id == Application.id)
        .where(Application.customer_id == cust.id, Application.deleted_at.is_(None))
        .order_by(Application.created_at.desc())
    )).all()

    items = []
    for a, staff_name, p in rows:
        # Customer sees Submitted as "Awaiting verification" until admin verifies proof
        display_status = "Awaiting verification" if (a.status == "Submitted" and (not p or p.verification_status == "pending")) else a.status
        items.append({
            "id": str(a.id),
            "company_name": a.company_name,
            "role_title": a.role_title,
            "location": a.location,
            "work_mode": a.work_mode,
            "job_url": a.job_url,
            "status": display_status,
            "raw_status": a.status,
            "executive_name": staff_name,
            "submitted_at": a.submitted_at,
            "has_proof": p is not None,
            "verification_status": p.verification_status if p else None,
        })
    return ApiResponse(data=items)


@router.get("/applications/{application_id}/proof", response_model=ApiResponse)
async def customer_view_proof(
    application_id: UUID,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    row = (await db.execute(
        select(Application, ApplicationProof, Staff.full_name)
        .join(ApplicationProof, ApplicationProof.application_id == Application.id)
        .join(Staff, Staff.id == Application.staff_id)
        .where(Application.id == application_id, Application.customer_id == cust.id)
    )).first()
    if not row:
        raise HTTPException(status_code=404, detail="Application proof not found.")
    app_row, proof, staff_name = row

    signed_url = None
    if proof.file_path:
        settings = get_settings()
        signed_url = await create_signed_url(settings.SUPABASE_STORAGE_PROOFS_BUCKET, proof.file_path, 300, credentials.credentials if credentials else None)

    return ApiResponse(data={
        "company_name": app_row.company_name,
        "role_title": app_row.role_title,
        "job_url": app_row.job_url,
        "submitted_at": proof.submitted_at,
        "reference_number": proof.reference_number,
        "confirmation_text": proof.confirmation_text,
        "submission_method": proof.submission_method,
        "executive_name": staff_name,
        "verification_status": proof.verification_status,
        "signed_file_url": signed_url,
    })


@router.get("/approvals", response_model=ApiResponse)
async def customer_approvals(
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    rows = (await db.execute(
        select(Approval, Application.company_name, Application.role_title)
        .join(Application, Application.id == Approval.application_id)
        .where(Approval.customer_id == cust.id)
        .order_by(Approval.created_at.desc())
    )).all()
    return ApiResponse(data=[{"id": str(ap.id), "application_id": str(ap.application_id), "company_name": cn, "role_title": rt, "approval_type": ap.approval_type, "declaration_summary": ap.declaration_summary, "status": ap.status, "customer_comment": ap.customer_comment} for ap, cn, rt in rows])


class ApprovalRespondRequest(BaseModel):
    decision: str = Field(pattern="^(approved|declined)$")
    comment: str | None = None


@router.post("/approvals/{approval_id}/respond", response_model=ApiResponse)
async def respond_to_approval(
    approval_id: UUID,
    payload: ApprovalRespondRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    ap = (await db.execute(select(Approval).where(Approval.id == approval_id, Approval.customer_id == cust.id))).scalar_one_or_none()
    if not ap:
        raise HTTPException(status_code=404, detail="Approval request not found.")
    now = datetime.now(timezone.utc)
    ap.status = payload.decision
    ap.customer_comment = payload.comment
    ap.responded_at = now
    app_row = (await db.execute(select(Application).where(Application.id == ap.application_id))).scalar_one()
    new_status = "Approved" if payload.decision == "approved" else "Declined"
    db.add(ApplicationStatusHistory(id=uuid4(), application_id=app_row.id, from_status=app_row.status, to_status=new_status, changed_by=current_user.id, reason=payload.comment, created_at=now))
    app_row.status = new_status
    await log_activity(db, actor_user_id=current_user.id, actor_role="customer", action=f"customer.approval_{payload.decision}", target_entity="approvals", target_id=ap.id, ip_address=get_client_ip(request))
    return ApiResponse(data={"status": ap.status, "application_status": new_status})


@router.get("/interviews", response_model=ApiResponse)
async def customer_interviews(
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    rows = (await db.execute(select(Interview).where(Interview.customer_id == cust.id).order_by(Interview.received_at.desc()))).scalars().all()
    return ApiResponse(data=[{"id": str(i.id), "company_name": i.company_name, "role_title": i.role_title, "recruiter_name": i.recruiter_name, "status": i.status, "scheduled_at": i.scheduled_at, "interview_mode": i.interview_mode, "meeting_link": i.meeting_link} for i in rows])


class CreateInterviewRequest(BaseModel):
    company_name: str
    role_title: str
    recruiter_name: str | None = None
    channel: str = "email"
    scheduled_at: datetime | None = None
    interview_mode: str | None = Field(default=None, pattern="^(video|phone|in_person|assignment)$")
    meeting_link: str | None = None


@router.post("/interviews", response_model=ApiResponse, status_code=status.HTTP_201_CREATED)
async def customer_add_interview(
    payload: CreateInterviewRequest,
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    now = datetime.now(timezone.utc)
    iv = Interview(id=uuid4(), customer_id=cust.id, company_name=payload.company_name, role_title=payload.role_title, recruiter_name=payload.recruiter_name, channel=payload.channel, received_at=now, scheduled_at=payload.scheduled_at, interview_mode=payload.interview_mode, meeting_link=payload.meeting_link, status="Scheduled" if payload.scheduled_at else "New", created_by=current_user.id, created_at=now, updated_at=now)
    db.add(iv)
    return ApiResponse(data={"id": str(iv.id), "status": iv.status})


@router.get("/executive", response_model=ApiResponse)
async def customer_executive(
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    row = (await db.execute(
        select(Staff, CustomerAssignment.assigned_at)
        .join(CustomerAssignment, CustomerAssignment.staff_id == Staff.id)
        .where(CustomerAssignment.customer_id == cust.id, CustomerAssignment.is_active.is_(True))
    )).first()
    if not row:
        return ApiResponse(data=None)
    staff, assigned_at = row
    return ApiResponse(data={"staff_id": str(staff.id), "staff_code": staff.staff_code, "full_name": staff.full_name, "assigned_at": assigned_at})


class MessageBody(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


@router.get("/executive/messages", response_model=ApiResponse)
async def customer_list_executive_messages(
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    msgs = (await db.execute(select(Message).where(Message.customer_id == cust.id, Message.ticket_id.is_(None)).order_by(Message.created_at.asc()))).scalars().all()
    return ApiResponse(data=[{"id": str(m.id), "sender_user_id": str(m.sender_user_id), "body": m.body, "created_at": m.created_at} for m in msgs])


@router.post("/executive/messages", response_model=ApiResponse, status_code=status.HTTP_201_CREATED)
async def customer_send_executive_message(
    payload: MessageBody,
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    now = datetime.now(timezone.utc)
    msg = Message(id=uuid4(), customer_id=cust.id, sender_user_id=current_user.id, body=payload.body, created_at=now)
    db.add(msg)
    return ApiResponse(data={"id": str(msg.id), "created_at": now})


@router.post("/pause", response_model=ApiResponse)
async def pause_service(
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    cust.status = "Paused"
    await log_activity(db, actor_user_id=current_user.id, actor_role="customer", action="customer.service_paused", target_entity="customers", target_id=cust.id, ip_address=get_client_ip(request))
    return ApiResponse(data={"status": cust.status})


@router.post("/resume", response_model=ApiResponse)
async def resume_service(
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    assign = (await db.execute(select(CustomerAssignment).where(CustomerAssignment.customer_id == cust.id, CustomerAssignment.is_active.is_(True)))).scalar_one_or_none()
    cust.status = "Active" if assign else "Unassigned"
    await log_activity(db, actor_user_id=current_user.id, actor_role="customer", action="customer.service_resumed", target_entity="customers", target_id=cust.id, ip_address=get_client_ip(request))
    return ApiResponse(data={"status": cust.status})


@router.get("/subscription", response_model=ApiResponse)
async def customer_subscription(
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    rows = (await db.execute(select(Subscription, Plan).join(Plan, Plan.id == Subscription.plan_id).where(Subscription.customer_id == cust.id).order_by(Subscription.created_at.desc()))).all()
    return ApiResponse(data=[{"id": str(s.id), "plan_id": str(p.id), "plan_name": p.name, "price_inr": float(p.price_inr), "daily_limit": p.daily_application_limit, "status": s.status, "starts_at": s.starts_at, "ends_at": s.ends_at} for s, p in rows])


@router.get("/export", response_model=ApiResponse)
async def dpdp_data_export(
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    prefs = (await db.execute(select(JobPreference).where(JobPreference.customer_id == cust.id, JobPreference.is_current.is_(True)))).scalar_one_or_none()
    apps = (await db.execute(select(Application).where(Application.customer_id == cust.id))).scalars().all()
    return ApiResponse(data={
        "dpdp_export": True,
        "customer_code": cust.customer_code,
        "full_name": cust.full_name,
        "phone": cust.phone,
        "location": cust.location,
        "skills": cust.skills,
        "preferences": {"preferred_titles": prefs.preferred_titles, "preferred_locations": prefs.preferred_locations} if prefs else None,
        "applications": [{"company_name": a.company_name, "role_title": a.role_title, "status": a.status, "submitted_at": a.submitted_at} for a in apps],
    })


@router.post("/delete-request", response_model=ApiResponse)
async def dpdp_delete_request(
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    await log_activity(db, actor_user_id=current_user.id, actor_role="customer", action="customer.dpdp_deletion_requested", target_entity="customers", target_id=cust.id, ip_address=get_client_ip(request))
    return ApiResponse(data={"requested": True, "message": "Account and data deletion request logged subject to legal record-retention requirements."})
