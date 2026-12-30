from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=("../../.env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_ENV: str = "development"
    APP_TIMEZONE: str = "Asia/Kolkata"
    FRONTEND_URL: str = "http://localhost:3000"
    API_URL: str = "http://localhost:8000"

    # Database (MUST be non-privileged NOBYPASSRLS role)
    DATABASE_URL: str = (
        "postgresql+asyncpg://applybridge_api:applybridge_dev_password@127.0.0.1:54322/postgres"
    )

    # Supabase
    SUPABASE_URL: str = "http://127.0.0.1:54321"
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_JWT_SECRET: str = ""

    # Storage
    SUPABASE_STORAGE_RESUMES_BUCKET: str = "resumes"
    SUPABASE_STORAGE_PROOFS_BUCKET: str = "application-proofs"

    # Adapters (feature-flagged, safe when unconfigured)
    EMAIL_PROVIDER: str = "console"
    RESEND_API_KEY: str = ""
    EMAIL_FROM: str = "noreply@applybridge.local"

    WHATSAPP_ENABLED: bool = False
    WHATSAPP_API_KEY: str = ""

    AI_ENABLED: bool = False
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"

    RAZORPAY_ENABLED: bool = False
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()
