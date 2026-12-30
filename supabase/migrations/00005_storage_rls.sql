-- ============================================================================
-- APPLY BRIDGE: Storage RLS Policies for Private Buckets
-- ============================================================================

CREATE POLICY resumes_customer_upload ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'resumes'
        AND (storage.foldername(name))[1] = (SELECT id::text FROM public.customers WHERE user_id = (SELECT id FROM public.users WHERE auth_user_id = auth.uid()))
    );

CREATE POLICY resumes_authorized_select ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'resumes'
        AND (
            public.current_app_role() = 'admin'
            OR (storage.foldername(name))[1] = public.current_customer_id()::text
            OR (
                public.current_app_role() = 'staff'
                AND public.is_staff_assigned_to(((storage.foldername(name))[1])::uuid)
            )
        )
    );

CREATE POLICY proofs_staff_admin_upload ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'application-proofs'
        AND public.current_app_role() IN ('admin', 'staff')
    );

CREATE POLICY proofs_authorized_select ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'application-proofs'
        AND public.current_app_role() IN ('admin', 'staff', 'customer')
    );
