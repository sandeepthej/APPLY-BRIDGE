from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_client_ip
from app.db.session import get_public_db
from app.models.core import Plan
from app.schemas.core import ApiResponse, PlanOut
from app.services.audit import log_activity

router = APIRouter(prefix="/public", tags=["public"])


class ContactRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    subject: str = Field(min_length=3, max_length=150)
    message: str = Field(min_length=10, max_length=2000)
    website: str | None = Field(default=None, description="Honeypot field")


@router.get("/plans", response_model=ApiResponse)
async def list_public_plans(
    db: Annotated[AsyncSession, Depends(get_public_db)],
) -> ApiResponse:
    result = await db.execute(
        select(Plan).where(Plan.is_active.is_(True)).order_by(Plan.display_order.asc())
    )
    plans = [PlanOut.model_validate(p) for p in result.scalars().all()]
    return ApiResponse(data=plans, meta={"currency": "INR"})


@router.post("/contact", response_model=ApiResponse, status_code=status.HTTP_201_CREATED)
async def submit_contact_form(
    payload: ContactRequest,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_public_db)],
) -> ApiResponse:
    # Honeypot spam protection
    if payload.website:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Spam detected.",
        )

    await log_activity(
        db,
        actor_user_id=None,
        actor_role="public",
        action="public.contact_submitted",
        target_entity="public_contact",
        metadata={"name": payload.name, "email": payload.email, "subject": payload.subject},
        ip_address=get_client_ip(request),
    )
    return ApiResponse(data={"received": True})
