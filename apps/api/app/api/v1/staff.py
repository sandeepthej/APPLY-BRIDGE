import csv
import io
from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.storage import upload_private_file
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
    StaffTask,
)
from app.models.core import Customer, Staff
from app.schemas.core import ApiResponse
from app.services.audit import log_activity
from app.services.workflows import (
    check_application_eligibility,
    check_duplicate_application,
    create_notification,
    normalize_job_url,
)

router = APIRouter(prefix="/staff", tags=["staff"])


async def _get_staff(db: AsyncSession, user_id: UUID) -> Staff:
    staff = (await db.execute(select(Staff).where(Staff.user_id == user_id))).scalar_one_or_none()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff profile not found.")
    return staff


@router.get("/overview", response_model=ApiResponse)
async def staff_overview(
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    staff = await _get_staff(db, current_user.id)
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    assigned_count = (await db.execute(select(func.count(CustomerAssignment.id)).where(CustomerAssignment.staff_id == staff.id, CustomerAssignment.is_active.is_(True)))).scalar() or 0
    verified_today = (await db.execute(
        select(func.count(ApplicationProof.id))
        .join(Application, Application.id == ApplicationProof.application_id)
        .where(Application.staff_id == staff.id, ApplicationProof.verification_status == "verified", ApplicationProof.submitted_at >= today_start)
    )).scalar() or 0
    pending_verif = (await db.execute(
        select(func.count(ApplicationProof.id))
        .join(Application, Application.id == ApplicationProof.application_id)
        .where(Application.staff_id == staff.id, ApplicationProof.verification_status == "pending")
    )).scalar() or 0
    open_tasks = (await db.execute(select(func.count(StaffTask.id)).where(StaffTask.staff_id == staff.id, StaffTask.status != "completed"))).scalar() or 0

    return ApiResponse(data={
        "staff_code": staff.staff_code,
        "assigned_customers": assigned_count,
        "verified_today": verified_today,
        "pending_verification": pending_verif,
        "open_tasks": open_tasks,
        "max_capacity": staff.max_capacity,
    })


@router.get("/customers", response_model=ApiResponse)
async def staff_my_customers(
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    staff = await _get_staff(db, current_user.id)
    rows = (await db.execute(
        select(Customer)
        .join(CustomerAssignment, CustomerAssignment.customer_id == Customer.id)
        .where(CustomerAssignment.staff_id == staff.id, CustomerAssignment.is_active.is_(True))
        .order_by(Customer.full_name.asc())
    )).scalars().all()
    return ApiResponse(data=[{
        "id": str(c.id),
        "customer_code": c.customer_code,
        "full_name": c.full_name,
        "location": c.location,
        "current_title": c.current_title,
        "experience_years": float(c.total_experience_years) if c.total_experience_years is not None else None,
        "status": c.status,
    } for c in rows])


@router.get("/customers/{customer_id}", response_model=ApiResponse)
async def staff_customer_detail(
    customer_id: UUID,
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    staff = await _get_staff(db, current_user.id)
    assigned = (await db.execute(select(CustomerAssignment).where(CustomerAssignment.customer_id == customer_id, CustomerAssignment.staff_id == staff.id, CustomerAssignment.is_active.is_(True)))).scalar_one_or_none()
    if not assigned:
        raise HTTPException(status_code=403, detail="You are not assigned to this customer.")
    cust = (await db.execute(select(Customer).where(Customer.id == customer_id))).scalar_one_or_none()
    prefs = (await db.execute(select(JobPreference).where(JobPreference.customer_id == customer_id, JobPreference.is_current.is_(True)))).scalar_one_or_none()
    resume = (await db.execute(select(Resume).where(Resume.customer_id == customer_id, Resume.is_current.is_(True)))).scalar_one_or_none()
    return ApiResponse(data={
        "declared_facts_read_only": True,
        "customer": {
            "id": str(cust.id),
            "customer_code": cust.customer_code,
            "full_name": cust.full_name,
            "location": cust.location,
            "current_company": cust.current_company,
            "current_title": cust.current_title,
            "total_experience_years": float(cust.total_experience_years) if cust.total_experience_years is not None else None,
            "expected_salary_inr": float(cust.expected_salary_inr) if cust.expected_salary_inr is not None else None,
            "notice_period_days": cust.notice_period_days,
            "skills": cust.skills,
            "status": cust.status,
        },
        "preferences": {
            "preferred_titles": prefs.preferred_titles,
            "preferred_locations": prefs.preferred_locations,
            "excluded_companies": prefs.excluded_companies,
            "instructions": prefs.instructions,
            "approval_mode": prefs.approval_mode,
        } if prefs else None,
        "resume": {"id": str(resume.id), "file_name": resume.file_name, "version": resume.version_number} if resume else None,
    })


class CreateJobRequest(BaseModel):
    company_name: str = Field(min_length=2)
    title: str = Field(min_length=2)
    url: str = Field(min_length=8)
    location: str = ""
    work_mode: str | None = Field(default=None, pattern="^(remote|hybrid|onsite)$")
    source_job_id: str | None = None
    description: str | None = None


@router.get("/jobs", response_model=ApiResponse)
async def list_jobs(
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    jobs = (await db.execute(select(Job).where(Job.is_active.is_(True)).order_by(Job.created_at.desc()).limit(100))).scalars().all()
    return ApiResponse(data=[{"id": str(j.id), "company_name": j.company_name, "title": j.title, "location": j.location, "work_mode": j.work_mode, "url": j.url} for j in jobs])


@router.post("/jobs", response_model=ApiResponse, status_code=status.HTTP_201_CREATED)
async def create_job(
    payload: CreateJobRequest,
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    now = datetime.now(timezone.utc)
    job = Job(
        id=uuid4(),
        source_job_id=payload.source_job_id,
        url=payload.url,
        normalized_url=normalize_job_url(payload.url),
        company_name=payload.company_name,
        title=payload.title,
        location=payload.location,
        work_mode=payload.work_mode,
        description=payload.description,
        is_active=True,
        created_by=current_user.id,
        created_at=now,
        updated_at=now,
    )
    db.add(job)
    return ApiResponse(data={"id": str(job.id), "company_name": job.company_name, "title": job.title})


@router.post("/jobs/import-csv", response_model=ApiResponse)
async def import_jobs_csv(
    file: Annotated[UploadFile, File(...)],
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    raw = (await file.read()).decode("utf-8", errors="ignore")
    reader = csv.DictReader(io.StringIO(raw))
    now = datetime.now(timezone.utc)
    imported = 0
    for row in reader:
        if not row.get("company_name") or not row.get("title") or not row.get("url"):
            continue
        db.add(Job(
            id=uuid4(),
            url=row["url"],
            normalized_url=normalize_job_url(row["url"]),
            company_name=row["company_name"],
            title=row["title"],
            location=row.get("location", ""),
            work_mode=row.get("work_mode") if row.get("work_mode") in ("remote", "hybrid", "onsite") else None,
            description=row.get("description"),
            is_active=True,
            created_by=current_user.id,
            created_at=now,
            updated_at=now,
        ))
        imported += 1
    return ApiResponse(data={"imported_count": imported})


class CustomerJobActionRequest(BaseModel):
    customer_id: UUID
    rejection_reason: str | None = None
    match_score: float | None = None


@router.post("/jobs/{job_id}/shortlist", response_model=ApiResponse)
async def shortlist_job_for_customer(
    job_id: UUID,
    payload: CustomerJobActionRequest,
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    staff = await _get_staff(db, current_user.id)
    now = datetime.now(timezone.utc)
    cj = CustomerJob(id=uuid4(), customer_id=payload.customer_id, job_id=job_id, staff_id=staff.id, status="shortlisted", match_score=payload.match_score, created_at=now, updated_at=now)
    db.add(cj)
    return ApiResponse(data={"customer_job_id": str(cj.id), "status": "shortlisted"})


@router.post("/jobs/{job_id}/reject", response_model=ApiResponse)
async def reject_job_for_customer(
    job_id: UUID,
    payload: CustomerJobActionRequest,
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    if not payload.rejection_reason:
        raise HTTPException(status_code=400, detail="Rejection reason is required.")
    staff = await _get_staff(db, current_user.id)
    now = datetime.now(timezone.utc)
    cj = CustomerJob(id=uuid4(), customer_id=payload.customer_id, job_id=job_id, staff_id=staff.id, status="rejected", rejection_reason=payload.rejection_reason, created_at=now, updated_at=now)
    db.add(cj)
    return ApiResponse(data={"customer_job_id": str(cj.id), "status": "rejected"})


class CreateApplicationRequest(BaseModel):
    customer_id: UUID
    job_id: UUID | None = None
    company_name: str
    role_title: str
    location: str = ""
    job_url: str
    source_job_id: str | None = None
    requires_customer_approval: bool = False
    declaration_summary: str | None = None


@router.get("/applications", response_model=ApiResponse)
async def staff_list_applications(
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    staff = await _get_staff(db, current_user.id)
    rows = (await db.execute(
        select(Application, Customer.full_name, ApplicationProof)
        .join(Customer, Customer.id == Application.customer_id)
        .outerjoin(ApplicationProof, ApplicationProof.application_id == Application.id)
        .where(Application.staff_id == staff.id, Application.deleted_at.is_(None))
        .order_by(Application.created_at.desc())
    )).all()
    return ApiResponse(data=[{
        "id": str(a.id),
        "customer_id": str(a.customer_id),
        "customer_name": cn,
        "company_name": a.company_name,
        "role_title": a.role_title,
        "status": a.status,
        "verification_status": p.verification_status if p else None,
        "submitted_at": a.submitted_at,
    } for a, cn, p in rows])


@router.post("/applications", response_model=ApiResponse, status_code=status.HTTP_201_CREATED)
async def create_application(
    payload: CreateApplicationRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    staff = await _get_staff(db, current_user.id)
    cust = await check_application_eligibility(db, customer_id=payload.customer_id, staff_id=staff.id)

    norm_url = normalize_job_url(payload.job_url)
    dup = await check_duplicate_application(
        db,
        customer_id=cust.id,
        source_job_id=payload.source_job_id,
        normalized_url=norm_url,
        company_name=payload.company_name,
        role_title=payload.role_title,
        location=payload.location,
    )
    if dup:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Duplicate application blocked for this customer and job.")

    now = datetime.now(timezone.utc)
    initial_status = "Awaiting approval" if payload.requires_customer_approval else "Prepared"
    app_row = Application(
        id=uuid4(),
        customer_id=cust.id,
        job_id=payload.job_id,
        staff_id=staff.id,
        company_name=payload.company_name,
        role_title=payload.role_title,
        location=payload.location,
        job_url=payload.job_url,
        normalized_url=norm_url,
        source_job_id=payload.source_job_id,
        status=initial_status,
        created_at=now,
        updated_at=now,
    )
    db.add(app_row)
    db.add(ApplicationStatusHistory(id=uuid4(), application_id=app_row.id, from_status=None, to_status=initial_status, changed_by=current_user.id, created_at=now))

    if payload.requires_customer_approval:
        db.add(Approval(id=uuid4(), application_id=app_row.id, customer_id=cust.id, approval_type="sensitive_declaration", declaration_summary=payload.declaration_summary or f"Approval required for {payload.role_title} at {payload.company_name}", status="pending", created_at=now, updated_at=now))
        await create_notification(db, recipient_user_id=cust.user_id, ntype="approval_needed", title="Application Approval Needed", body=f"Please review {payload.role_title} at {payload.company_name}.")

    await log_activity(db, actor_user_id=current_user.id, actor_role="staff", action="staff.application_created", target_entity="applications", target_id=app_row.id, ip_address=get_client_ip(request))
    return ApiResponse(data={"id": str(app_row.id), "status": app_row.status})


@router.post("/applications/{application_id}/submit", response_model=ApiResponse)
async def submit_application_with_proof(
    application_id: UUID,
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
    submission_method: str = Form(...),
    reference_number: str | None = Form(default=None),
    confirmation_text: str | None = Form(default=None),
    notes: str | None = Form(default=None),
    file: UploadFile | None = File(default=None),
) -> ApiResponse:
    """
    An application CANNOT become 'Submitted' without genuine proof (file or reference/confirmation).
    """
    if not file and not reference_number and not confirmation_text:
        raise HTTPException(status_code=400, detail="Proof file, reference number, or confirmation text is required to mark Submitted.")

    staff = await _get_staff(db, current_user.id)
    app_row = (await db.execute(select(Application).where(Application.id == application_id, Application.staff_id == staff.id))).scalar_one_or_none()
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found.")
    if app_row.status == "Awaiting approval":
        raise HTTPException(status_code=400, detail="Customer approval is required before submission.")

    file_path = None
    file_type = None
    if file:
        content = await file.read()
        ext = (file.filename or "proof.png").split(".")[-1].lower()
        file_type = file.content_type or ext
        file_path = f"{app_row.id}/{uuid4().hex}.{ext}"
        settings = get_settings()
        await upload_private_file(settings.SUPABASE_STORAGE_PROOFS_BUCKET, file_path, content, file.content_type or "application/octet-stream", credentials.credentials if credentials else None)

    now = datetime.now(timezone.utc)
    proof = ApplicationProof(
        id=uuid4(),
        application_id=app_row.id,
        file_path=file_path,
        file_type=file_type,
        submission_method=submission_method,
        reference_number=reference_number,
        confirmation_text=confirmation_text,
        submitted_at=now,
        uploaded_by=current_user.id,
        verification_status="pending",
        notes=notes,
        created_at=now,
        updated_at=now,
    )
    db.add(proof)
    db.add(ApplicationStatusHistory(id=uuid4(), application_id=app_row.id, from_status=app_row.status, to_status="Submitted", changed_by=current_user.id, created_at=now))
    app_row.status = "Submitted"
    app_row.submitted_at = now
    app_row.submission_channel = submission_method
    app_row.reference_number = reference_number

    cust = (await db.execute(select(Customer).where(Customer.id == app_row.customer_id))).scalar_one()
    await create_notification(db, recipient_user_id=cust.user_id, ntype="application_submitted", title="Application Submitted (Awaiting Verification)", body=f"Your application for {app_row.role_title} at {app_row.company_name} has been submitted with proof.")
    await log_activity(db, actor_user_id=current_user.id, actor_role="staff", action="staff.application_submitted", target_entity="applications", target_id=app_row.id, ip_address=get_client_ip(request))
    return ApiResponse(data={"application_id": str(app_row.id), "status": "Submitted", "verification_status": "pending"})


# --- Staff Tasks, Insufficient Vacancies, Messages ---
class CreateTaskRequest(BaseModel):
    customer_id: UUID | None = None
    title: str = Field(min_length=2)
    description: str | None = None
    priority: str = Field(default="medium", pattern="^(low|medium|high)$")


@router.get("/tasks", response_model=ApiResponse)
async def list_staff_tasks(
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    staff = await _get_staff(db, current_user.id)
    tasks = (await db.execute(select(StaffTask).where(StaffTask.staff_id == staff.id).order_by(StaffTask.created_at.desc()))).scalars().all()
    return ApiResponse(data=[{"id": str(t.id), "title": t.title, "priority": t.priority, "status": t.status, "created_at": t.created_at} for t in tasks])


@router.post("/tasks", response_model=ApiResponse, status_code=status.HTTP_201_CREATED)
async def create_staff_task(
    payload: CreateTaskRequest,
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    staff = await _get_staff(db, current_user.id)
    now = datetime.now(timezone.utc)
    task = StaffTask(id=uuid4(), staff_id=staff.id, customer_id=payload.customer_id, title=payload.title, description=payload.description, priority=payload.priority, status="pending", created_at=now, updated_at=now)
    db.add(task)
    return ApiResponse(data={"id": str(task.id), "status": task.status})


class InsufficientVacanciesRequest(BaseModel):
    customer_id: UUID
    reason: str = Field(min_length=5)


@router.post("/vacancies/insufficient", response_model=ApiResponse)
async def record_insufficient_vacancies(
    payload: InsufficientVacanciesRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    await log_activity(db, actor_user_id=current_user.id, actor_role="staff", action="staff.insufficient_vacancies_recorded", target_entity="customers", target_id=payload.customer_id, metadata={"reason": payload.reason}, ip_address=get_client_ip(request))
    return ApiResponse(data={"recorded": True})


class MessageBody(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


@router.get("/customers/{customer_id}/messages", response_model=ApiResponse)
async def staff_list_customer_messages(
    customer_id: UUID,
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    msgs = (await db.execute(select(Message).where(Message.customer_id == customer_id, Message.ticket_id.is_(None)).order_by(Message.created_at.asc()))).scalars().all()
    return ApiResponse(data=[{"id": str(m.id), "sender_user_id": str(m.sender_user_id), "body": m.body, "created_at": m.created_at} for m in msgs])


@router.post("/customers/{customer_id}/messages", response_model=ApiResponse, status_code=status.HTTP_201_CREATED)
async def staff_send_customer_message(
    customer_id: UUID,
    payload: MessageBody,
    current_user: Annotated[CurrentUser, Depends(require_roles("staff"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    now = datetime.now(timezone.utc)
    msg = Message(id=uuid4(), customer_id=customer_id, sender_user_id=current_user.id, body=payload.body, created_at=now)
    db.add(msg)
    return ApiResponse(data={"id": str(msg.id), "created_at": now})
