from datetime import datetime, timedelta, timezone
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.adapters.ai import generate_interview_prep, match_job_with_ai, tailor_resume_truthfully
from app.adapters.razorpay_adapter import create_razorpay_order, verify_razorpay_webhook_signature
from app.core.security import CurrentUser, get_client_ip, get_current_user, get_db, require_roles
from app.db.session import AsyncSessionLocal, set_rls_claims
from app.models.all_models import Notification, Payment, Subscription, SupportTicket
from app.models.core import Customer, Plan
from app.schemas.core import ApiResponse
from app.services.audit import log_activity

router = APIRouter(tags=["shared"])


# --- Notifications ---
@router.get("/notifications", response_model=ApiResponse)
async def list_notifications(
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    rows = (await db.execute(
        select(Notification).where(Notification.recipient_user_id == current_user.id).order_by(Notification.created_at.desc()).limit(50)
    )).scalars().all()
    return ApiResponse(data=[{"id": str(n.id), "type": n.type, "title": n.title, "body": n.body, "is_read": n.is_read, "created_at": n.created_at} for n in rows])


@router.patch("/notifications/{notification_id}/read", response_model=ApiResponse)
async def mark_notification_read(
    notification_id: UUID,
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    n = (await db.execute(select(Notification).where(Notification.id == notification_id, Notification.recipient_user_id == current_user.id))).scalar_one_or_none()
    if n:
        n.is_read = True
        n.read_at = datetime.now(timezone.utc)
    return ApiResponse(data={"is_read": True})


@router.patch("/notifications/read-all", response_model=ApiResponse)
async def mark_all_notifications_read(
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    await db.execute(
        update(Notification)
        .where(Notification.recipient_user_id == current_user.id, Notification.is_read.is_(False))
        .values(is_read=True, read_at=datetime.now(timezone.utc))
    )
    return ApiResponse(data={"all_read": True})


# --- Support Tickets ---
class CreateTicketRequest(BaseModel):
    category: str = Field(min_length=2)
    subject: str = Field(min_length=3)


@router.get("/support/tickets", response_model=ApiResponse)
async def list_support_tickets(
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    tickets = (await db.execute(select(SupportTicket).order_by(SupportTicket.created_at.desc()).limit(50))).scalars().all()
    return ApiResponse(data=[{"id": str(t.id), "category": t.category, "subject": t.subject, "status": t.status, "created_at": t.created_at} for t in tickets])


@router.post("/support/tickets", response_model=ApiResponse, status_code=status.HTTP_201_CREATED)
async def create_support_ticket(
    payload: CreateTicketRequest,
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = (await db.execute(select(Customer).where(Customer.user_id == current_user.id))).scalar_one()
    now = datetime.now(timezone.utc)
    t = SupportTicket(id=uuid4(), customer_id=cust.id, category=payload.category, subject=payload.subject, status="open", priority="medium", created_at=now, updated_at=now)
    db.add(t)
    return ApiResponse(data={"id": str(t.id), "status": t.status})


# --- AI Endpoints (Phase 7 — works with AI_ENABLED=false) ---
class MatchJobRequest(BaseModel):
    skills: list[str] = Field(default_factory=list)
    experience_years: float | None = None
    job_title: str
    job_description: str | None = None


@router.post("/ai/match-job", response_model=ApiResponse)
async def ai_match_job(
    payload: MatchJobRequest,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin", "staff"))],
) -> ApiResponse:
    result = await match_job_with_ai(payload.skills, payload.experience_years, payload.job_title, payload.job_description)
    return ApiResponse(data=result)


class TailorResumeRequest(BaseModel):
    skills: list[str]
    work_history: list[dict] = Field(default_factory=list)
    job_title: str
    job_description: str | None = None


@router.post("/ai/tailor-resume", response_model=ApiResponse)
async def ai_tailor_resume(
    payload: TailorResumeRequest,
    current_user: Annotated[CurrentUser, Depends(require_roles("admin", "staff"))],
) -> ApiResponse:
    result = await tailor_resume_truthfully(payload.skills, payload.work_history, payload.job_title, payload.job_description)
    return ApiResponse(data=result)


class InterviewPrepRequest(BaseModel):
    job_title: str
    company_name: str


@router.post("/ai/interview-prep", response_model=ApiResponse)
async def ai_interview_prep(
    payload: InterviewPrepRequest,
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
) -> ApiResponse:
    result = await generate_interview_prep(payload.job_title, payload.company_name)
    return ApiResponse(data=result)


# --- Billing & Razorpay (Phase 9) ---
class CheckoutRequest(BaseModel):
    plan_id: UUID


@router.post("/billing/checkout", response_model=ApiResponse)
async def create_checkout(
    payload: CheckoutRequest,
    current_user: Annotated[CurrentUser, Depends(require_roles("customer"))],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ApiResponse:
    cust = (await db.execute(select(Customer).where(Customer.user_id == current_user.id))).scalar_one()
    plan = (await db.execute(select(Plan).where(Plan.id == payload.plan_id, Plan.is_active.is_(True)))).scalar_one_or_none()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found.")
    existing_sub = (await db.execute(
        select(Subscription).where(Subscription.customer_id == cust.id, Subscription.plan_id == plan.id, Subscription.status.in_(["Pending", "Active"]))
    )).scalar_one_or_none()
    if not existing_sub:
        now = datetime.now(timezone.utc)
        existing_sub = Subscription(id=uuid4(), customer_id=cust.id, plan_id=plan.id, status="Pending", created_at=now, updated_at=now)
        db.add(existing_sub)
    order = await create_razorpay_order(
        float(plan.price_inr),
        f"sub_{cust.customer_code}",
        notes={"subscription_id": str(existing_sub.id)},
    )
    return ApiResponse(data={"plan": plan.name, "amount_inr": float(plan.price_inr), "subscription_id": str(existing_sub.id), "razorpay": order})


@router.post("/webhooks/razorpay", response_model=ApiResponse)
async def razorpay_webhook(request: Request) -> ApiResponse:
    """
    Verified & idempotent Razorpay webhook.
    Activates subscription ONLY after verified HMAC signature.
    """
    raw_body = await request.body()
    sig = request.headers.get("X-Razorpay-Signature")
    if not verify_razorpay_webhook_signature(raw_body, sig):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Razorpay webhook signature.")

    payload = await request.json()
    event = payload.get("event")
    if event != "payment.captured":
        return ApiResponse(data={"ignored": True, "event": event})

    payment_entity = payload.get("payload", {}).get("payment", {}).get("entity", {})
    provider_payment_id = payment_entity.get("id")
    subscription_id_str = (payment_entity.get("notes") or {}).get("subscription_id")
    if not provider_payment_id or not subscription_id_str:
        raise HTTPException(status_code=400, detail="Missing payment id or subscription_id note.")

    async with AsyncSessionLocal() as session:
        async with session.begin():
            await set_rls_claims(session, None)
            existing = (await session.execute(select(Payment).where(Payment.provider_payment_id == provider_payment_id))).scalar_one_or_none()
            if existing:
                return ApiResponse(data={"idempotent": True, "payment_id": str(existing.id)})

            sub = (await session.execute(select(Subscription).where(Subscription.id == UUID(subscription_id_str)))).scalar_one_or_none()
            if not sub:
                raise HTTPException(status_code=404, detail="Subscription not found.")

            now = datetime.now(timezone.utc)
            sub.status = "Active"
            sub.starts_at = sub.starts_at or now
            sub.ends_at = sub.ends_at or (now + timedelta(days=30))

            pay = Payment(
                id=uuid4(),
                customer_id=sub.customer_id,
                subscription_id=sub.id,
                amount_inr=float(payment_entity.get("amount", 0)) / 100.0,
                currency="INR",
                provider="razorpay",
                provider_payment_id=provider_payment_id,
                idempotency_key=f"rzp_{provider_payment_id}",
                status="captured",
                paid_at=now,
                created_at=now,
                updated_at=now,
            )
            session.add(pay)
            await log_activity(session, actor_user_id=None, actor_role="system", action="billing.razorpay_payment_captured", target_entity="subscriptions", target_id=sub.id, ip_address=get_client_ip(request))

    return ApiResponse(data={"activated": True, "subscription_id": subscription_id_str})
