-- ============================================================================
-- APPLY BRIDGE: Allow self-registration INSERT under strict RLS
-- A newly registered user can ONLY insert their own `users` row with
-- `role = 'customer'` (never 'admin' or 'staff') and their own `customers` row.
-- ============================================================================

CREATE POLICY users_self_insert ON public.users
    FOR INSERT
    WITH CHECK (
        auth_user_id = public.current_auth_uid()
        AND role = 'customer'
    );

CREATE POLICY customers_self_insert ON public.customers
    FOR INSERT
    WITH CHECK (
        user_id = public.current_app_user_id()
    );
