-- ============================================================================
-- APPLY BRIDGE: Private Storage Buckets
-- Resumes and application proofs are NEVER publicly accessible.
-- Accessed only via short-lived signed URLs after backend ownership checks.
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    (
        'resumes',
        'resumes',
        FALSE,
        5242880, -- 5 MiB
        ARRAY[
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ]
    ),
    (
        'application-proofs',
        'application-proofs',
        FALSE,
        10485760, -- 10 MiB
        ARRAY[
            'image/png',
            'image/jpeg',
            'image/webp',
            'application/pdf'
        ]
    )
ON CONFLICT (id) DO NOTHING;
