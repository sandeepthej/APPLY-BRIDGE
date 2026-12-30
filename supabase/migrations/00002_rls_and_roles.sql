-- ============================================================================
-- APPLY BRIDGE: Non-Privileged Role & Strict Row Level Security (RLS)
--
-- Rules:
-- 1. FastAPI connects as `applybridge_api` (NOBYPASSRLS) and sets
--    `request.jwt.claims` per transaction.
-- 2. Role is ALWAYS resolved from `public.users` via `auth_user_id`, NEVER
--    from user-editable `user_metadata`.
-- 3. Staff see only currently assigned customers (`is_active = TRUE`).
-- 4. Customers see only their own records.
-- 5. Admins see all records.
-- ============================================================================

-- Create non-privileged role for FastAPI (idempotent)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'applybridge_api') THEN
        CREATE ROLE applybridge_api LOGIN PASSWORD 'applybridge_dev_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
    END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO applybridge_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO applybridge_api;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO applybridge_api;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO applybridge_api;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO applybridge_api;

-- Helper: extract auth_user_id (sub) from current transaction's JWT claims
CREATE OR REPLACE FUNCTION public.current_auth_uid()
RETURNS UUID
LANGUAGE sql
STABLE
AS $$
    SELECT NULLIF(
        COALESCE(
            current_setting('request.jwt.claim.sub', true),
            (current_setting('request.jwt.claims', true)::jsonb ->> 'sub')
        ),
        ''
    )::UUID;
$$;

-- Helper: resolve internal users.id from auth_user_id
CREATE OR REPLACE FUNCTION public.current_app_user_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT id FROM public.users WHERE auth_user_id = public.current_auth_uid() AND deleted_at IS NULL LIMIT 1;
$$;

-- Helper: resolve role strictly from public.users (NEVER user_metadata)
CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role FROM public.users WHERE auth_user_id = public.current_auth_uid() AND status = 'active' AND deleted_at IS NULL LIMIT 1;
$$;

-- Helper: resolve current customer.id
CREATE OR REPLACE FUNCTION public.current_customer_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT c.id
    FROM public.customers c
    JOIN public.users u ON u.id = c.user_id
    WHERE u.auth_user_id = public.current_auth_uid()
      AND u.deleted_at IS NULL
      AND c.deleted_at IS NULL
    LIMIT 1;
$$;

-- Helper: resolve current staff.id
CREATE OR REPLACE FUNCTION public.current_staff_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT s.id
    FROM public.staff s
    JOIN public.users u ON u.id = s.user_id
    WHERE u.auth_user_id = public.current_auth_uid()
      AND u.deleted_at IS NULL
      AND s.deleted_at IS NULL
    LIMIT 1;
$$;

-- Helper: check if current staff is actively assigned to a customer
CREATE OR REPLACE FUNCTION public.is_staff_assigned_to(target_customer_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.customer_assignments ca
        WHERE ca.customer_id = target_customer_id
          AND ca.staff_id = public.current_staff_id()
          AND ca.is_active = TRUE
    );
$$;

-- ============================================================================
-- Enable & Force RLS on ALL 25 tables
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- Force RLS even for table owners when using non-superuser/non-bypass roles
ALTER TABLE public.users FORCE ROW LEVEL SECURITY;
ALTER TABLE public.customers FORCE ROW LEVEL SECURITY;
ALTER TABLE public.staff FORCE ROW LEVEL SECURITY;
ALTER TABLE public.customer_assignments FORCE ROW LEVEL SECURITY;
ALTER TABLE public.resumes FORCE ROW LEVEL SECURITY;
ALTER TABLE public.job_preferences FORCE ROW LEVEL SECURITY;
ALTER TABLE public.job_sources FORCE ROW LEVEL SECURITY;
ALTER TABLE public.jobs FORCE ROW LEVEL SECURITY;
ALTER TABLE public.customer_jobs FORCE ROW LEVEL SECURITY;
ALTER TABLE public.applications FORCE ROW LEVEL SECURITY;
ALTER TABLE public.application_status_history FORCE ROW LEVEL SECURITY;
ALTER TABLE public.application_proofs FORCE ROW LEVEL SECURITY;
ALTER TABLE public.approvals FORCE ROW LEVEL SECURITY;
ALTER TABLE public.interviews FORCE ROW LEVEL SECURITY;
ALTER TABLE public.plans FORCE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.payments FORCE ROW LEVEL SECURITY;
ALTER TABLE public.notifications FORCE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE public.staff_tasks FORCE ROW LEVEL SECURITY;
ALTER TABLE public.notes FORCE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets FORCE ROW LEVEL SECURITY;
ALTER TABLE public.messages FORCE ROW LEVEL SECURITY;
ALTER TABLE public.consents FORCE ROW LEVEL SECURITY;
ALTER TABLE public.settings FORCE ROW LEVEL SECURITY;

-- ============================================================================
-- Policies
-- ============================================================================

-- 1. users
CREATE POLICY users_admin_all ON public.users FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY users_self_select ON public.users FOR SELECT USING (auth_user_id = public.current_auth_uid());
CREATE POLICY users_self_update ON public.users FOR UPDATE USING (auth_user_id = public.current_auth_uid())
    WITH CHECK (auth_user_id = public.current_auth_uid() AND role = (SELECT u.role FROM public.users u WHERE u.id = users.id));

-- 2. customers
CREATE POLICY customers_admin_all ON public.customers FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY customers_self_select ON public.customers FOR SELECT USING (id = public.current_customer_id());
CREATE POLICY customers_self_update ON public.customers FOR UPDATE USING (id = public.current_customer_id());
CREATE POLICY customers_staff_assigned_select ON public.customers FOR SELECT
    USING (public.current_app_role() = 'staff' AND public.is_staff_assigned_to(id));

-- 3. staff
CREATE POLICY staff_admin_all ON public.staff FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY staff_self_select ON public.staff FOR SELECT USING (id = public.current_staff_id());
CREATE POLICY staff_customer_assigned_select ON public.staff FOR SELECT
    USING (
        public.current_app_role() = 'customer'
        AND EXISTS (
            SELECT 1 FROM public.customer_assignments ca
            WHERE ca.staff_id = staff.id
              AND ca.customer_id = public.current_customer_id()
              AND ca.is_active = TRUE
        )
    );

-- 4. customer_assignments
CREATE POLICY assignments_admin_all ON public.customer_assignments FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY assignments_staff_select ON public.customer_assignments FOR SELECT
    USING (public.current_app_role() = 'staff' AND staff_id = public.current_staff_id() AND is_active = TRUE);
CREATE POLICY assignments_customer_select ON public.customer_assignments FOR SELECT
    USING (public.current_app_role() = 'customer' AND customer_id = public.current_customer_id() AND is_active = TRUE);

-- 5. resumes
CREATE POLICY resumes_admin_all ON public.resumes FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY resumes_customer_own ON public.resumes FOR ALL USING (customer_id = public.current_customer_id());
CREATE POLICY resumes_staff_assigned_select ON public.resumes FOR SELECT
    USING (public.current_app_role() = 'staff' AND public.is_staff_assigned_to(customer_id));

-- 6. job_preferences
CREATE POLICY prefs_admin_all ON public.job_preferences FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY prefs_customer_own ON public.job_preferences FOR ALL USING (customer_id = public.current_customer_id());
CREATE POLICY prefs_staff_assigned_select ON public.job_preferences FOR SELECT
    USING (public.current_app_role() = 'staff' AND public.is_staff_assigned_to(customer_id));

-- 7. job_sources
CREATE POLICY job_sources_admin_all ON public.job_sources FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY job_sources_staff_select ON public.job_sources FOR SELECT USING (public.current_app_role() = 'staff' AND is_active = TRUE);

-- 8. jobs
CREATE POLICY jobs_admin_all ON public.jobs FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY jobs_staff_all ON public.jobs FOR ALL USING (public.current_app_role() = 'staff');
CREATE POLICY jobs_customer_select ON public.jobs FOR SELECT
    USING (
        public.current_app_role() = 'customer'
        AND EXISTS (
            SELECT 1 FROM public.applications a
            WHERE a.job_id = jobs.id AND a.customer_id = public.current_customer_id()
        )
    );

-- 9. customer_jobs
CREATE POLICY customer_jobs_admin_all ON public.customer_jobs FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY customer_jobs_staff_assigned ON public.customer_jobs FOR ALL
    USING (public.current_app_role() = 'staff' AND public.is_staff_assigned_to(customer_id));
CREATE POLICY customer_jobs_customer_select ON public.customer_jobs FOR SELECT
    USING (customer_id = public.current_customer_id());

-- 10. applications
CREATE POLICY applications_admin_all ON public.applications FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY applications_customer_select ON public.applications FOR SELECT USING (customer_id = public.current_customer_id());
CREATE POLICY applications_staff_assigned ON public.applications FOR ALL
    USING (public.current_app_role() = 'staff' AND public.is_staff_assigned_to(customer_id));

-- 11. application_status_history
CREATE POLICY app_history_admin_all ON public.application_status_history FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY app_history_customer_select ON public.application_status_history FOR SELECT
    USING (EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND a.customer_id = public.current_customer_id()));
CREATE POLICY app_history_staff_assigned ON public.application_status_history FOR ALL
    USING (
        public.current_app_role() = 'staff'
        AND EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND public.is_staff_assigned_to(a.customer_id))
    );

-- 12. application_proofs
CREATE POLICY proofs_admin_all ON public.application_proofs FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY proofs_customer_select ON public.application_proofs FOR SELECT
    USING (EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND a.customer_id = public.current_customer_id()));
CREATE POLICY proofs_staff_assigned ON public.application_proofs FOR ALL
    USING (
        public.current_app_role() = 'staff'
        AND EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND public.is_staff_assigned_to(a.customer_id))
    );

-- 13. approvals
CREATE POLICY approvals_admin_all ON public.approvals FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY approvals_customer_own ON public.approvals FOR ALL USING (customer_id = public.current_customer_id());
CREATE POLICY approvals_staff_assigned ON public.approvals FOR ALL
    USING (public.current_app_role() = 'staff' AND public.is_staff_assigned_to(customer_id));

-- 14. interviews
CREATE POLICY interviews_admin_all ON public.interviews FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY interviews_customer_own ON public.interviews FOR ALL USING (customer_id = public.current_customer_id());
CREATE POLICY interviews_staff_assigned ON public.interviews FOR ALL
    USING (public.current_app_role() = 'staff' AND public.is_staff_assigned_to(customer_id));

-- 15. plans (publicly readable active plans)
CREATE POLICY plans_admin_all ON public.plans FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY plans_public_select ON public.plans FOR SELECT USING (is_active = TRUE);

-- 16. subscriptions
CREATE POLICY subscriptions_admin_all ON public.subscriptions FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY subscriptions_customer_select ON public.subscriptions FOR SELECT USING (customer_id = public.current_customer_id());
CREATE POLICY subscriptions_staff_assigned_select ON public.subscriptions FOR SELECT
    USING (public.current_app_role() = 'staff' AND public.is_staff_assigned_to(customer_id));

-- 17. payments
CREATE POLICY payments_admin_all ON public.payments FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY payments_customer_select ON public.payments FOR SELECT USING (customer_id = public.current_customer_id());

-- 18. notifications
CREATE POLICY notifications_admin_all ON public.notifications FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY notifications_self ON public.notifications FOR ALL USING (recipient_user_id = public.current_app_user_id());

-- 19. activity_logs
CREATE POLICY activity_logs_admin_select ON public.activity_logs FOR SELECT USING (public.current_app_role() = 'admin');
CREATE POLICY activity_logs_insert_authenticated ON public.activity_logs FOR INSERT WITH CHECK (public.current_app_user_id() IS NOT NULL);
CREATE POLICY activity_logs_self_select ON public.activity_logs FOR SELECT USING (actor_user_id = public.current_app_user_id());

-- 20. staff_tasks
CREATE POLICY staff_tasks_admin_all ON public.staff_tasks FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY staff_tasks_own ON public.staff_tasks FOR ALL
    USING (public.current_app_role() = 'staff' AND staff_id = public.current_staff_id());

-- 21. notes
CREATE POLICY notes_admin_all ON public.notes FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY notes_staff_assigned ON public.notes FOR ALL
    USING (public.current_app_role() = 'staff' AND visibility = 'staff_admin' AND public.is_staff_assigned_to(customer_id));

-- 22. support_tickets
CREATE POLICY tickets_admin_all ON public.support_tickets FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY tickets_customer_own ON public.support_tickets FOR ALL USING (customer_id = public.current_customer_id());

-- 23. messages
CREATE POLICY messages_admin_all ON public.messages FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY messages_customer_own ON public.messages FOR ALL USING (customer_id = public.current_customer_id());
CREATE POLICY messages_staff_assigned ON public.messages FOR ALL
    USING (public.current_app_role() = 'staff' AND public.is_staff_assigned_to(customer_id));

-- 24. consents
CREATE POLICY consents_admin_all ON public.consents FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY consents_customer_own ON public.consents FOR ALL USING (customer_id = public.current_customer_id());

-- 25. settings
CREATE POLICY settings_admin_all ON public.settings FOR ALL USING (public.current_app_role() = 'admin');
CREATE POLICY settings_authenticated_select ON public.settings FOR SELECT USING (public.current_app_user_id() IS NOT NULL);
