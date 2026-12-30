from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.storage import upload_private_file
from app.core.config import get_settings
from app.core.security import (
    CurrentUser,
    bearer_scheme,
    get_client_ip,
    get_db,
    require_roles,
)
from app.models.all_models import Consent, JobPreference, Resume, Subscription
from app.models.core import Customer, Plan
from app.schemas.core import ApiResponse
from app.services.audit import log_activity

router = APIRouter(prefix="/onboarding", tags=["onboarding"])

ALLOWED_RESUME_TYPES = {
    "application/pdf": "pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
}
MAX_RESUME_BYTES = 5 * 1024 * 1024


class ConsentRequest(BaseModel):
    terms_accepted: bool
    privacy_accepted: bool
    authorization_accepted: bool
    version: str = "1.0-draft"


class PersonalStepRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=6, max_length=20)
    location: str = Field(min_length=2, max_length=120)


class ProfessionalStepRequest(BaseModel):
    current_company: str | None = Field(default=None, max_length=120)
    current_title: str | None = Field(default=None, max_length=120)
    total_experience_years: Decimal = Field(ge=0, le=60)
    current_salary_inr: Decimal | None = Field(default=None, ge=0)
    expected_salary_inr: Decimal = Field(ge=0)
    notice_period_days: int = Field(ge=0, le=365)
    skills: list[str] = Field(default_factory=list)
    education: list[dict] = Field(default_factory=list)
    work_history: list[dict] = Field(default_factory=list)


class PreferencesStepRequest(BaseModel):
    preferred_titles: list[str] = Field(min_length=1)
    preferred_industries: list[str] = Field(default_factory=list)
    preferred_companies: list[str] = Field(default_factory=list)
    preferred_locations: list[str] = Field(min_length=1)
    salary_min_inr: Decimal | None = Field(default=None, ge=0)
    salary_max_inr: Decimal | None = Field(default=None, ge=0)
    work_modes: list[str] = Field(default_factory=list)
    employment_types: list[str] = Field(default_factory=list)
    excluded_companies: list[str] = Field(default_factory=list)
    instructions: str | None = None
    approval_mode: str = Field(default="sensitive_only", pattern="^(all|sensitive_only)$")


class CompleteOnboardingRequest(BaseModel):
    plan_id: UUID


async def _get_customer(db: AsyncSession, user_id: UUID) -> Customer:
    res = await db.execute(select(Customer).where(Customer.user_id == user_id))
    cust = res.scalar_one_or_none()
    if not cust:
        raise HTTPException(status_code=404, detail="Customer profile not found.")
    return cust


@router.get("/state", response_model=ApiResponse)
async def get_onboarding_state(
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    consents_res = await db.execute(
        select(Consent).where(Consent.customer_id == cust.id)
    )
    consents = [
        {"type": c.consent_type, "version": c.version, "accepted_at": c.accepted_at}
        for c in consents_res.scalars().all()
    ]
    prefs_res = await db.execute(
        select(JobPreference).where(
            JobPreference.customer_id == cust.id, JobPreference.is_current.is_(True)
        )
    )
    prefs = prefs_res.scalar_one_or_none()
    resume_res = await db.execute(
        select(Resume).where(Resume.customer_id == cust.id, Resume.is_current.is_(True))
    )
    resume = resume_res.scalar_one_or_none()

    return ApiResponse(
        data={
            "customer_id": str(cust.id),
            "customer_code": cust.customer_code,
            "status": cust.status,
            "onboarding_step": cust.onboarding_step,
            "consents": consents,
            "personal": {
                "full_name": cust.full_name,
                "phone": cust.phone,
                "location": cust.location,
            },
            "professional": {
                "current_company": cust.current_company,
                "current_title": cust.current_title,
                "total_experience_years": float(cust.total_experience_years)
                if cust.total_experience_years is not None
                else None,
                "current_salary_inr": float(cust.current_salary_inr)
                if cust.current_salary_inr is not None
                else None,
                "expected_salary_inr": float(cust.expected_salary_inr)
                if cust.expected_salary_inr is not None
                else None,
                "notice_period_days": cust.notice_period_days,
                "skills": cust.skills,
                "education": cust.education,
                "work_history": cust.work_history,
            },
            "preferences": {
                "preferred_titles": prefs.preferred_titles,
                "preferred_industries": prefs.preferred_industries,
                "preferred_companies": prefs.preferred_companies,
                "preferred_locations": prefs.preferred_locations,
                "salary_min_inr": float(prefs.salary_min_inr)
                if prefs and prefs.salary_min_inr is not None
                else None,
                "salary_max_inr": float(prefs.salary_max_inr)
                if prefs and prefs.salary_max_inr is not None
                else None,
                "work_modes": prefs.work_modes,
                "employment_types": prefs.employment_types,
                "excluded_companies": prefs.excluded_companies,
                "instructions": prefs.instructions,
                "approval_mode": prefs.approval_mode,
            }
            if prefs
            else None,
            "resume": {
                "id": str(resume.id),
                "file_name": resume.file_name,
                "file_type": resume.file_type,
                "version_number": resume.version_number,
            }
            if resume
            else None,
        }
    )


@router.post("/consent", response_model=ApiResponse)
async def accept_consents(
    payload: ConsentRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    if not (
        payload.terms_accepted
        and payload.privacy_accepted
        and payload.authorization_accepted
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must accept Terms, Privacy Policy, and Application Authorization.",
        )

    cust = await _get_customer(db, current_user.id)
    now = datetime.now(timezone.utc)
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")

    for ctype in ("terms", "privacy", "application_authorization"):
        db.add(
            Consent(
                id=uuid4(),
                customer_id=cust.id,
                consent_type=ctype,
                version=payload.version,
                accepted_at=now,
                ip_address=ip,
                user_agent=ua,
                created_at=now,
            )
        )

    cust.onboarding_step = max(cust.onboarding_step, 2)
    await log_activity(
        db,
        actor_user_id=current_user.id,
        actor_role="customer",
        action="customer.consents_accepted",
        target_entity="customers",
        target_id=cust.id,
        metadata={"version": payload.version},
        ip_address=ip,
    )
    return ApiResponse(data={"onboarding_step": cust.onboarding_step})


@router.patch("/personal", response_model=ApiResponse)
async def save_personal(
    payload: PersonalStepRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    cust.full_name = payload.full_name
    cust.phone = payload.phone
    cust.location = payload.location
    cust.onboarding_step = max(cust.onboarding_step, 3)

    await log_activity(
        db,
        actor_user_id=current_user.id,
        actor_role="customer",
        action="customer.onboarding_personal_saved",
        target_entity="customers",
        target_id=cust.id,
        ip_address=get_client_ip(request),
    )
    return ApiResponse(data={"onboarding_step": cust.onboarding_step})


@router.patch("/professional", response_model=ApiResponse)
async def save_professional(
    payload: ProfessionalStepRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    cust.current_company = payload.current_company
    cust.current_title = payload.current_title
    cust.total_experience_years = payload.total_experience_years
    cust.current_salary_inr = payload.current_salary_inr
    cust.expected_salary_inr = payload.expected_salary_inr
    cust.notice_period_days = payload.notice_period_days
    cust.skills = payload.skills
    cust.education = payload.education
    cust.work_history = payload.work_history
    cust.onboarding_step = max(cust.onboarding_step, 4)

    await log_activity(
        db,
        actor_user_id=current_user.id,
        actor_role="customer",
        action="customer.onboarding_professional_saved",
        target_entity="customers",
        target_id=cust.id,
        ip_address=get_client_ip(request),
    )
    return ApiResponse(data={"onboarding_step": cust.onboarding_step})


@router.patch("/preferences", response_model=ApiResponse)
async def save_preferences(
    payload: PreferencesStepRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    now = datetime.now(timezone.utc)
    await db.execute(
        update(JobPreference)
        .where(JobPreference.customer_id == cust.id, JobPreference.is_current.is_(True))
        .values(is_current=False)
    )
    pref = JobPreference(
        id=uuid4(),
        customer_id=cust.id,
        preferred_titles=payload.preferred_titles,
        preferred_industries=payload.preferred_industries,
        preferred_companies=payload.preferred_companies,
        preferred_locations=payload.preferred_locations,
        salary_min_inr=payload.salary_min_inr,
        salary_max_inr=payload.salary_max_inr,
        work_modes=payload.work_modes,
        employment_types=payload.employment_types,
        excluded_companies=payload.excluded_companies,
        instructions=payload.instructions,
        approval_mode=payload.approval_mode,
        is_current=True,
        created_at=now,
        updated_at=now,
    )
    db.add(pref)
    cust.onboarding_step = max(cust.onboarding_step, 5)

    await log_activity(
        db,
        actor_user_id=current_user.id,
        actor_role="customer",
        action="customer.onboarding_preferences_saved",
        target_entity="customers",
        target_id=cust.id,
        ip_address=get_client_ip(request),
    )
    return ApiResponse(data={"onboarding_step": cust.onboarding_step})


@router.post("/resume", response_model=ApiResponse)
async def upload_onboarding_resume(
    request: Request,
    file: Annotated[UploadFile, File(...)],
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    if file.content_type not in ALLOWED_RESUME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF and DOCX files are allowed.",
        )
    content = await file.read()
    if len(content) == 0 or len(content) > MAX_RESUME_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Resume file must be between 1 byte and 5 MB.",
        )

    cust = await _get_customer(db, current_user.id)
    ext = ALLOWED_RESUME_TYPES[file.content_type]
    res_count = await db.execute(
        select(Resume).where(Resume.customer_id == cust.id)
    )
    next_version = len(res_count.scalars().all()) + 1
    object_path = f"{cust.id}/v{next_version}_{uuid4().hex}.{ext}"

    settings = get_settings()
    await upload_private_file(
        bucket=settings.SUPABASE_STORAGE_RESUMES_BUCKET,
        object_path=object_path,
        content=content,
        content_type=file.content_type,
        user_jwt=credentials.credentials if credentials else None,
    )

    now = datetime.now(timezone.utc)
    await db.execute(
        update(Resume)
        .where(Resume.customer_id == cust.id, Resume.is_current.is_(True))
        .values(is_current=False)
    )
    resume = Resume(
        id=uuid4(),
        customer_id=cust.id,
        version_number=next_version,
        file_path=object_path,
        file_name=file.filename or f"resume_v{next_version}.{ext}",
        file_type=ext,
        file_size_bytes=len(content),
        is_current=True,
        parse_status="not_started",
        customer_confirmed=False,
        created_at=now,
        updated_at=now,
    )
    db.add(resume)
    cust.onboarding_step = max(cust.onboarding_step, 6)

    await log_activity(
        db,
        actor_user_id=current_user.id,
        actor_role="customer",
        action="customer.resume_uploaded",
        target_entity="resumes",
        target_id=resume.id,
        metadata={"version": next_version, "file_type": ext},
        ip_address=get_client_ip(request),
    )
    return ApiResponse(
        data={
            "resume_id": str(resume.id),
            "version_number": next_version,
            "file_name": resume.file_name,
            "onboarding_step": cust.onboarding_step,
        }
    )


@router.post("/complete", response_model=ApiResponse)
async def complete_onboarding(
    payload: CompleteOnboardingRequest,
    request: Request,
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = await _get_customer(db, current_user.id)
    plan_res = await db.execute(
        select(Plan).where(Plan.id == payload.plan_id, Plan.is_active.is_(True))
    )
    plan = plan_res.scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=404, detail="Selected plan not found.")

    now = datetime.now(timezone.utc)
    sub = Subscription(
        id=uuid4(),
        customer_id=cust.id,
        plan_id=plan.id,
        status="Pending",
        created_at=now,
        updated_at=now,
    )
    db.add(sub)
    cust.status = "Unassigned"

    await log_activity(
        db,
        actor_user_id=current_user.id,
        actor_role="customer",
        action="customer.onboarding_completed",
        target_entity="customers",
        target_id=cust.id,
        metadata={"plan_slug": plan.slug, "subscription_status": "Pending"},
        ip_address=get_client_ip(request),
    )
    return ApiResponse(
        data={
            "customer_status": cust.status,
            "subscription_id": str(sub.id),
            "subscription_status": sub.status,
        }
    )
