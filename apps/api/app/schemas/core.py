from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class HealthResponse(BaseModel):
    status: str
    database: str
    integrations: dict[str, str]
    timezone: str


class PlanOut(BaseModel):
    id: UUID
    name: str
    slug: str
    description: str | None
    price_inr: Decimal
    billing_cycle: str
    daily_application_limit: int
    features: list[str]
    ai_enabled: bool

    model_config = {"from_attributes": True}


class RegisterCustomerRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=20)


class UserProfileSummary(BaseModel):
    id: UUID
    email: str
    role: str
    status: str
    mfa_enabled: bool
    customer_code: str | None = None
    customer_status: str | None = None
    onboarding_step: int | None = None
    staff_code: str | None = None
    staff_status: str | None = None
    full_name: str | None = None


class AcceptStaffInviteRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=20)


class ApiResponse(BaseModel):
    data: Any
    meta: dict[str, Any] = Field(default_factory=dict)
