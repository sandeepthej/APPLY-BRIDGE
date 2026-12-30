-- ============================================================================
-- APPLY BRIDGE: Initial Schema (25 Tables)
-- Single migration system: supabase/migrations/
-- All timestamps stored in UTC (TIMESTAMPTZ).
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

-- Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. users
CREATE TABLE public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_user_id UUID UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'staff', 'customer')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deactivated')),
    mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX idx_users_auth_user_id ON public.users(auth_user_id);
CREATE INDEX idx_users_role ON public.users(role);
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. customers
CREATE SEQUENCE IF NOT EXISTS public.customer_code_seq START 1;
CREATE TABLE public.customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    customer_code TEXT UNIQUE NOT NULL DEFAULT ('AB-C-' || LPAD(nextval('public.customer_code_seq')::TEXT, 4, '0')),
    full_name TEXT NOT NULL DEFAULT '',
    phone TEXT,
    location TEXT,
    current_company TEXT,
    current_title TEXT,
    total_experience_years NUMERIC(4,1),
    current_salary_inr NUMERIC(12,2),
    expected_salary_inr NUMERIC(12,2),
    notice_period_days INTEGER,
    skills JSONB NOT NULL DEFAULT '[]'::JSONB,
    education JSONB NOT NULL DEFAULT '[]'::JSONB,
    work_history JSONB NOT NULL DEFAULT '[]'::JSONB,
    status TEXT NOT NULL DEFAULT 'Onboarding' CHECK (status IN ('Onboarding', 'Unassigned', 'Active', 'Paused', 'Suspended', 'Closed')),
    onboarding_step INTEGER NOT NULL DEFAULT 1,
    daily_target_override INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX idx_customers_status ON public.customers(status);
CREATE INDEX idx_customers_user_id ON public.customers(user_id);
CREATE TRIGGER trg_customers_updated_at BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. staff
CREATE SEQUENCE IF NOT EXISTS public.staff_code_seq START 1;
CREATE TABLE public.staff (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    staff_code TEXT UNIQUE NOT NULL DEFAULT ('AB-S-' || LPAD(nextval('public.staff_code_seq')::TEXT, 4, '0')),
    full_name TEXT NOT NULL,
    phone TEXT,
    avatar_url TEXT,
    max_capacity INTEGER NOT NULL DEFAULT 15 CHECK (max_capacity >= 0),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX idx_staff_status ON public.staff(status);
CREATE TRIGGER trg_staff_updated_at BEFORE UPDATE ON public.staff FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. customer_assignments (1 active primary executive per customer)
CREATE TABLE public.customer_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
    assigned_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_primary BOOLEAN NOT NULL DEFAULT TRUE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uq_active_primary_assignment
    ON public.customer_assignments(customer_id)
    WHERE is_active = TRUE AND is_primary = TRUE;
CREATE INDEX idx_assignments_staff_active ON public.customer_assignments(staff_id, is_active);
CREATE INDEX idx_assignments_customer ON public.customer_assignments(customer_id);
CREATE TRIGGER trg_assignments_updated_at BEFORE UPDATE ON public.customer_assignments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. resumes
CREATE TABLE public.resumes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL DEFAULT 1,
    file_path TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_type TEXT NOT NULL CHECK (file_type IN ('pdf', 'docx')),
    file_size_bytes INTEGER NOT NULL,
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    parse_status TEXT NOT NULL DEFAULT 'not_started' CHECK (parse_status IN ('not_started', 'pending', 'completed', 'failed')),
    parsed_data JSONB,
    customer_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX idx_resumes_customer ON public.resumes(customer_id, is_current);
CREATE TRIGGER trg_resumes_updated_at BEFORE UPDATE ON public.resumes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. job_preferences
CREATE TABLE public.job_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    preferred_titles TEXT[] NOT NULL DEFAULT '{}',
    preferred_industries TEXT[] NOT NULL DEFAULT '{}',
    preferred_companies TEXT[] NOT NULL DEFAULT '{}',
    preferred_locations TEXT[] NOT NULL DEFAULT '{}',
    salary_min_inr NUMERIC(12,2),
    salary_max_inr NUMERIC(12,2),
    work_modes TEXT[] NOT NULL DEFAULT '{}',
    employment_types TEXT[] NOT NULL DEFAULT '{}',
    excluded_companies TEXT[] NOT NULL DEFAULT '{}',
    instructions TEXT,
    approval_mode TEXT NOT NULL DEFAULT 'sensitive_only' CHECK (approval_mode IN ('all', 'sensitive_only')),
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_job_preferences_customer ON public.job_preferences(customer_id, is_current);
CREATE TRIGGER trg_job_preferences_updated_at BEFORE UPDATE ON public.job_preferences FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. job_sources
CREATE TABLE public.job_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT UNIQUE NOT NULL,
    source_type TEXT NOT NULL CHECK (source_type IN ('manual', 'api', 'csv', 'permitted_automation')),
    base_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    automation_permitted BOOLEAN NOT NULL DEFAULT FALSE,
    config JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_job_sources_updated_at BEFORE UPDATE ON public.job_sources FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. jobs
CREATE TABLE public.jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id UUID REFERENCES public.job_sources(id) ON DELETE SET NULL,
    source_job_id TEXT,
    url TEXT NOT NULL,
    normalized_url TEXT NOT NULL,
    company_name TEXT NOT NULL,
    title TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    work_mode TEXT CHECK (work_mode IN ('remote', 'hybrid', 'onsite')),
    employment_type TEXT,
    salary_range TEXT,
    description TEXT,
    requirements JSONB NOT NULL DEFAULT '[]'::JSONB,
    embedding vector(1536),
    posted_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_jobs_normalized_url ON public.jobs(normalized_url);
CREATE INDEX idx_jobs_source_job_id ON public.jobs(source_id, source_job_id);
CREATE INDEX idx_jobs_company_title_loc ON public.jobs(LOWER(company_name), LOWER(title), LOWER(location));
CREATE TRIGGER trg_jobs_updated_at BEFORE UPDATE ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. customer_jobs (shortlist, rejection reason, match score per customer)
CREATE TABLE public.customer_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
    staff_id UUID REFERENCES public.staff(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'shortlisted' CHECK (status IN ('shortlisted', 'rejected', 'applied')),
    rejection_reason TEXT,
    match_score NUMERIC(5,2),
    match_explanation JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(customer_id, job_id)
);
CREATE INDEX idx_customer_jobs_customer_status ON public.customer_jobs(customer_id, status);
CREATE TRIGGER trg_customer_jobs_updated_at BEFORE UPDATE ON public.customer_jobs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 10. applications
CREATE TABLE public.applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
    job_id UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
    staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
    resume_id UUID REFERENCES public.resumes(id) ON DELETE SET NULL,
    company_name TEXT NOT NULL,
    role_title TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    work_mode TEXT,
    source_name TEXT,
    job_url TEXT NOT NULL,
    normalized_url TEXT NOT NULL,
    source_job_id TEXT,
    status TEXT NOT NULL DEFAULT 'Prepared' CHECK (status IN (
        'Prepared', 'Awaiting approval', 'Approved', 'Declined',
        'Submitted', 'Verified', 'Failed', 'Withdrawn',
        'Rejected by employer', 'Response received', 'Interview scheduled'
    )),
    submission_channel TEXT,
    submitted_at TIMESTAMPTZ,
    reference_number TEXT,
    failure_reason TEXT,
    admin_override_duplicate BOOLEAN NOT NULL DEFAULT FALSE,
    admin_override_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);
CREATE INDEX idx_applications_customer_status ON public.applications(customer_id, status);
CREATE INDEX idx_applications_staff_created ON public.applications(staff_id, created_at);
CREATE INDEX idx_applications_dup_url ON public.applications(customer_id, normalized_url)
    WHERE status NOT IN ('Failed', 'Declined', 'Withdrawn') AND deleted_at IS NULL;
CREATE INDEX idx_applications_dup_company_role_loc ON public.applications(customer_id, LOWER(company_name), LOWER(role_title), LOWER(location))
    WHERE status NOT IN ('Failed', 'Declined', 'Withdrawn') AND deleted_at IS NULL;
CREATE TRIGGER trg_applications_updated_at BEFORE UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 11. application_status_history
CREATE TABLE public.application_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
    from_status TEXT,
    to_status TEXT NOT NULL,
    changed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    reason TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_app_status_history_app ON public.application_status_history(application_id, created_at);

-- 12. application_proofs
CREATE TABLE public.application_proofs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
    file_path TEXT,
    file_type TEXT,
    submission_method TEXT NOT NULL,
    reference_number TEXT,
    confirmation_text TEXT,
    submitted_at TIMESTAMPTZ NOT NULL,
    uploaded_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
    verified_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    rejection_reason TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_proof_evidence_present CHECK (file_path IS NOT NULL OR reference_number IS NOT NULL OR confirmation_text IS NOT NULL)
);
CREATE INDEX idx_proofs_application ON public.application_proofs(application_id);
CREATE INDEX idx_proofs_verification_status ON public.application_proofs(verification_status);
CREATE TRIGGER trg_proofs_updated_at BEFORE UPDATE ON public.application_proofs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 13. approvals
CREATE TABLE public.approvals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    approval_type TEXT NOT NULL CHECK (approval_type IN ('standard', 'sensitive_declaration', 'salary_commitment', 'legal_attestation')),
    declaration_summary TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
    customer_comment TEXT,
    responded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_approvals_customer_status ON public.approvals(customer_id, status);
CREATE TRIGGER trg_approvals_updated_at BEFORE UPDATE ON public.approvals FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 14. interviews
CREATE TABLE public.interviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID REFERENCES public.applications(id) ON DELETE SET NULL,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL,
    role_title TEXT NOT NULL,
    recruiter_name TEXT,
    recruiter_contact TEXT,
    channel TEXT,
    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    scheduled_at TIMESTAMPTZ,
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    interview_mode TEXT CHECK (interview_mode IN ('video', 'phone', 'in_person', 'assignment')),
    meeting_link TEXT,
    message TEXT,
    attachment_path TEXT,
    status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Scheduled', 'Completed', 'Waiting for feedback', 'Selected', 'Rejected', 'Withdrawn')),
    feedback TEXT,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_interviews_customer_status ON public.interviews(customer_id, status);
CREATE TRIGGER trg_interviews_updated_at BEFORE UPDATE ON public.interviews FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 15. plans
CREATE TABLE public.plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description TEXT,
    price_inr NUMERIC(10,2) NOT NULL CHECK (price_inr >= 0),
    billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'quarterly', 'annual')),
    daily_application_limit INTEGER NOT NULL CHECK (daily_application_limit > 0),
    features JSONB NOT NULL DEFAULT '[]'::JSONB,
    ai_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_plans_updated_at BEFORE UPDATE ON public.plans FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 16. subscriptions
CREATE TABLE public.subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
    plan_id UUID NOT NULL REFERENCES public.plans(id) ON DELETE RESTRICT,
    status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Active', 'Past due', 'Expired', 'Cancelled', 'Suspended')),
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    provider_subscription_id TEXT,
    activated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_subscriptions_customer_status ON public.subscriptions(customer_id, status);
CREATE TRIGGER trg_subscriptions_updated_at BEFORE UPDATE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 17. payments
CREATE TABLE public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
    subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE SET NULL,
    amount_inr NUMERIC(10,2) NOT NULL,
    currency TEXT NOT NULL DEFAULT 'INR',
    provider TEXT NOT NULL CHECK (provider IN ('razorpay', 'manual')),
    provider_order_id TEXT,
    provider_payment_id TEXT UNIQUE,
    idempotency_key TEXT UNIQUE NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'captured', 'failed', 'refunded')),
    refund_status TEXT CHECK (refund_status IN ('none', 'requested', 'processed', 'failed')),
    refund_amount_inr NUMERIC(10,2),
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_payments_customer ON public.payments(customer_id);
CREATE TRIGGER trg_payments_updated_at BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 18. notifications
CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    channel TEXT NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'email', 'whatsapp')),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notifications_recipient_unread ON public.notifications(recipient_user_id, is_read, created_at DESC);

-- 19. activity_logs (append-only audit log)
CREATE TABLE public.activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    actor_role TEXT,
    action TEXT NOT NULL,
    target_entity TEXT NOT NULL,
    target_id UUID,
    metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
    ip_address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_activity_logs_entity ON public.activity_logs(target_entity, target_id, created_at DESC);
CREATE INDEX idx_activity_logs_actor ON public.activity_logs(actor_user_id, created_at DESC);

-- 20. staff_tasks
CREATE TABLE public.staff_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
    customer_id UUID REFERENCES public.customers(id) ON DELETE CASCADE,
    task_type TEXT NOT NULL DEFAULT 'general',
    title TEXT NOT NULL,
    description TEXT,
    due_at TIMESTAMPTZ,
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_staff_tasks_staff_status ON public.staff_tasks(staff_id, status);
CREATE TRIGGER trg_staff_tasks_updated_at BEFORE UPDATE ON public.staff_tasks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 21. notes
CREATE TABLE public.notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    author_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    visibility TEXT NOT NULL DEFAULT 'staff_admin' CHECK (visibility IN ('staff_admin', 'admin_only')),
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notes_customer ON public.notes(customer_id);
CREATE TRIGGER trg_notes_updated_at BEFORE UPDATE ON public.notes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 22. support_tickets
CREATE TABLE public.support_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    subject TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    assigned_to UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_support_tickets_customer ON public.support_tickets(customer_id, status);
CREATE TRIGGER trg_support_tickets_updated_at BEFORE UPDATE ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 23. messages (support tickets & customer-to-executive)
CREATE TABLE public.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID REFERENCES public.support_tickets(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    sender_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    body TEXT NOT NULL,
    attachment_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_messages_customer ON public.messages(customer_id, created_at);
CREATE INDEX idx_messages_ticket ON public.messages(ticket_id, created_at);

-- 24. consents
CREATE TABLE public.consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    consent_type TEXT NOT NULL CHECK (consent_type IN ('terms', 'privacy', 'application_authorization', 'marketing')),
    version TEXT NOT NULL,
    accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ip_address TEXT,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_consents_customer ON public.consents(customer_id, consent_type);

-- 25. settings
CREATE TABLE public.settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT UNIQUE NOT NULL,
    value JSONB NOT NULL DEFAULT '{}'::JSONB,
    description TEXT,
    updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_settings_updated_at BEFORE UPDATE ON public.settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
