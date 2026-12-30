from fastapi import APIRouter

from app.api.v1 import admin, auth, customer, health, onboarding, public, shared, staff

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(health.router)
api_router.include_router(public.router)
api_router.include_router(auth.router)
api_router.include_router(onboarding.router)
api_router.include_router(admin.router)
api_router.include_router(staff.router)
api_router.include_router(customer.router)
api_router.include_router(shared.router)
