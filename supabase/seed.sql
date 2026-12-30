-- ============================================================================
-- APPLY BRIDGE: Base Seed Data (Plans, Default Job Sources, Settings)
-- ============================================================================

-- Default editable plans (INR, monthly)
INSERT INTO public.plans (name, slug, description, price_inr, billing_cycle, daily_application_limit, features, ai_enabled, is_active, display_order)
VALUES
    (
        'Starter',
        'starter',
        'Get up to 10 curated company job links daily in your dashboard so you can apply on your own. Volume depends on suitable vacancies.',
        349.00,
        'monthly',
        10,
        '["Up to 10 curated company job links per day in your dashboard", "Direct official apply links (apply on your own)", "Personal tracking dashboard & interview log"]'::JSONB,
        FALSE,
        TRUE,
        1
    ),
    (
        'Professional',
        'professional',
        'We apply on your behalf once you provide your resume and cover letter, with executive guidance. Volume depends on suitable vacancies and permitted channels.',
        999.00,
        'monthly',
        10,
        '["Dedicated executive applies for you (up to 10/day)", "Upload your resume & cover letter", "Executive guidance & genuine proof for every submission", "AI job matching & recruiter response notifications"]'::JSONB,
        TRUE,
        TRUE,
        2
    ),
    (
        'Premium',
        'premium',
        'Full-service job application management: we prepare your tailored resume and cover letters, apply for everything, and provide priority assistance.',
        1999.00,
        'monthly',
        15,
        '["Full-service managed applications (up to 15/day)", "We set & tailor your resume and cover letters (truthful facts only)", "Priority executive assistance & interview preparation", "Verified submission proof & full response tracking"]'::JSONB,
        TRUE,
        TRUE,
        3
    )
ON CONFLICT (slug) DO UPDATE SET
    description = EXCLUDED.description,
    price_inr = EXCLUDED.price_inr,
    daily_application_limit = EXCLUDED.daily_application_limit,
    features = EXCLUDED.features;

-- Default job sources
INSERT INTO public.job_sources (name, source_type, base_url, is_active, automation_permitted)
VALUES
    ('Manual Entry', 'manual', NULL, TRUE, FALSE),
    ('Company Careers Page', 'manual', NULL, TRUE, FALSE),
    ('CSV Import', 'csv', NULL, TRUE, FALSE)
ON CONFLICT (name) DO NOTHING;

-- Default platform settings
INSERT INTO public.settings (key, value, description)
VALUES
    ('default_daily_target', '{"min": 10, "max": 15}'::JSONB, 'Default daily application target range when not overridden by plan or customer'),
    ('legal_versions', '{"terms": "1.0-draft", "privacy": "1.0-draft", "application_authorization": "1.0-draft"}'::JSONB, 'Current active legal document versions'),
    ('testimonials_enabled', '{"enabled": false}'::JSONB, 'Testimonials remain hidden until admin adds real, consented ones')
ON CONFLICT (key) DO NOTHING;
