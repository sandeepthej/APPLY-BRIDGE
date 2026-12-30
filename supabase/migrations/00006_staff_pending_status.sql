-- ============================================================================
-- APPLY BRIDGE: Allow 'pending' status on staff until invite is accepted
-- ============================================================================

ALTER TABLE public.staff DROP CONSTRAINT IF EXISTS staff_status_check;
ALTER TABLE public.staff
    ADD CONSTRAINT staff_status_check
    CHECK (status IN ('pending', 'active', 'inactive', 'suspended'));
