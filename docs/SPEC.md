# APPLY BRIDGE: Build Specification & Requirements

> **Note:** Part A (Build Prompt) takes precedence over Part B (Detailed Requirements PDF) in any conflict. Both are preserved/referenced here.

---

## Part A: Build Prompt & Agent Instructions

### 0. How we must work

1. Read this whole specification before writing code. Save a copy as `docs/SPEC.md` and re-read it at the start of every phase.
2. First produce: architecture, folder structure, database schema (ERD), API list, permission matrix, sitemap and a phase-by-phase task plan. List any open questions. STOP and wait for approval.
3. Build one phase at a time. After each phase: run tests, open the app in the browser, verify the flows on desktop and mobile widths, show screenshots, and wait for approval.
4. No dead buttons, placeholder pages, hardcoded statistics or fake data presented as real. Demo data lives in a seed script and is labelled "Sample".
5. Never claim something works unless you ran it. If a feature needs a key, account or permission, build the interface, say what is missing, and show a clear "Not configured" state.
6. Never commit secrets. Provide `.env.example`, a README with setup and deployment steps, and database migrations.
7. Use free tiers and test modes during development. Tell the user before adding anything paid.

### 1. Product

- **Name:** APPLY BRIDGE
- **Tagline:** Your Career. Our Responsibility.
- **Closing line:** We build the bridge between where you work today and where you want to work tomorrow.
- **What it is:** A managed job application service, NOT a job portal. Busy working professionals (and other job seekers) register, share their resume and preferences, and a dedicated executive finds relevant jobs, prepares applications, submits them through authorized channels, uploads genuine proof and tracks recruiter responses.
- **Market:** India first (INR, default timezone `Asia/Kolkata`, store all times in UTC), ready to expand globally.
- **Core flow:** Register → verify → consent → onboarding → payment → Unassigned queue → admin assigns executive → executive finds jobs → duplicate and exclusion check → prepare → customer approval if required → submit → upload proof → verify → customer notified → recruiter response → interview → outcome → admin analytics.

### 2. Non-negotiable business rules

1. An application counts as submitted only with genuine evidence. Prepared, opened or filled forms never count.
2. Never bypass CAPTCHAs, logins, rate limits, anti-bot systems or any site's terms. Do not automate submissions on a site that prohibits it.
3. Never ask for or store a customer's password for any job site or email account.
4. One active primary executive per customer (enforce with a partial unique index). Keep full assignment history.
5. Staff see only currently assigned customers. Customers see only their own data.
6. Daily target (default 10–15, set per plan and per customer by admin) is something to aim for, never a reason to apply to irrelevant jobs. Staff can record "not enough suitable vacancies".
7. Block duplicate applications using source job ID, normalized URL, and company + role + location.
8. Sensitive declarations, salary commitments and legal attestations need customer approval.
9. Staff cannot change a customer's salary, experience or other declared facts.
10. Paused, expired or suspended customers cannot receive new applications.
11. Never guarantee interviews or jobs anywhere in the product.
12. Every important action is timestamped, attributed and written to the audit log.

### 3. Tech stack

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, lucide icons, React Hook Form + Zod, TanStack Query and Table, Recharts.
- **Backend:** Python FastAPI, Pydantic, SQLAlchemy (async). Versioned REST API under `/api/v1`.
- **Data:** PostgreSQL on Supabase, Supabase Auth, private Supabase Storage with short-lived signed URLs, Row Level Security. **Single migration system:** SQL files in `/supabase/migrations` only (no Alembic).
- **Payments:** Razorpay (test mode first, verified and idempotent webhooks).
- **Email:** Provider adapter (e.g., Resend). **WhatsApp:** Adapter only, disabled until approved.
- **AI:** OpenAI behind a provider interface, plus pgvector embeddings. The app must work fully with AI switched off.
- **Testing:** Pytest and Playwright end-to-end.
- **Hosting:** Recommend options and costs, and check that each free tier allows commercial use before launch.
- **Structure:** `/apps/web`, `/apps/api`, `/supabase/migrations`, `/docs`, `/tests`.

### 4. Design system: minimal, neat, clean

Reference https://overapply.com only for page flow (hero, benefits, audience segments, step-by-step process, pricing cards, time-saved calculator, FAQ, contact). Original design, calmer and less crowded.

- **Colors:** Navy `#0B1F3A` (brand), white, light grey `#F6F8FB`, border `#E5E9F0`, text `#111827` and `#6B7280`. Status: green = verified, orange = pending, red = failed, blue = in progress. Purple only for AI features.
- **Type:** Inter or Geist, clear hierarchy, large but restrained headings.
- **Layout:** 8px spacing grid, max width 1200px, plenty of white space, 10–12px radius, thin borders, very light shadows.
- **Motion:** Subtle fades and hover states only; respect reduced motion.
- **Dashboards:** Collapsible left sidebar; top bar with search, notifications and profile; stat cards; clean sortable, paginated tables; side drawers for detail; status badges with text, not color alone.
- **States:** Skeletons, helpful empty states, errors with retry, success toasts, confirm dialogs for risky actions.
- **Responsive & accessible:** Mobile first, tables become cards on phones, keyboard navigation, labelled forms, WCAG AA contrast.

### 5. Public website

Pages: Home, About, How It Works, Services, Pricing, Contact, FAQ, Login, Register, Forgot/Reset Password, Terms, Privacy, Refund Policy, Authorization and Consent.

Home, in order:
1. Simple header: logo, links, Login, "Get Started".
2. Hero: tagline, one-sentence explanation, two buttons ("Get Started", "See How It Works"), and a clean product preview labelled as sample.
3. The problem: no time to job-hunt alongside a 9-to-5.
4. Benefits: dedicated executive, relevant applications, proof for every submission, interview tracking.
5. How it works: 4 steps (Share profile → Get an executive → We apply → Track proof and interviews).
6. Who it is for: employed switchers, job seekers, experienced professionals.
7. Pricing cards (loaded from the database).
8. Time-saved calculator: applications per week × minutes each, shown as an estimate.
9. Transparency: what counts as proof, and what we never do.
10. FAQ accordion, contact form (spam protected), footer.

Do not show invented numbers, testimonials, reviews, company logos or success rates. Testimonials stay hidden until an admin adds real, consented ones.

### 6. Onboarding

Email verification → accept Terms, Privacy and written authorization to apply on the customer's behalf (store version and timestamp) → multi-step form with save-and-resume:
- **Personal:** name, phone, location.
- **Professional:** current company and title, total experience, current salary (optional), expected salary, notice period, skills, education, work history.
- **Preferences:** job titles, industries, companies, locations, salary range, remote/hybrid/onsite, employment type, excluded companies (suggest excluding the current employer), instructions, approval setting (approve every application, or only sensitive ones).
- **Resume:** PDF or DOCX, type and size validated.
- **Plan selection and payment.**

The customer then enters the Unassigned queue.

### 7. Admin dashboard

- **Overview:** total, active, paused and suspended customers; new today; unassigned; total and active staff; applications total, today, this month, pending, failed; recruiter responses; interviews; active and expired subscriptions; monthly and total revenue.
- **Charts:** registrations, daily and monthly submissions, status distribution, interview conversion, staff performance, revenue.
- **Date filters:** Today, Yesterday, 7 days, 30 days, This month, Last month, Custom. Define each metric in a tooltip and count only verified submissions as successful.
- **Customers:** searchable, filterable table (name, ID, email, phone, experience, preferred role, registered date, executive, applications, status). Rows are clickable.
- **Customer profile tabs:** Personal, Professional, Preferences, Resume versions, Applications with proof, Interviews, Assignment (current, history, workload), Subscription and payments, Activity timeline.
- **Assignment:** unassigned queue; Assign drawer showing each executive's workload and capacity; confirm; reassign with reason; bulk transfer; deactivating staff forces a controlled reassignment. Notify staff and customer.
- **Staff:** invite by email, edit, activate, deactivate, set capacity; assigned customers, submissions, pending, failed, interviews, performance comparison. Never show passwords.
- **Applications:** all applications with filters (customer, staff, company, title, date, status, source, verification); proof viewer; verify or reject proof; audited corrections.
- **Interviews:** all responses with filters.
- **Billing:** plans (price, limits, cycle, features), subscriptions (activate, suspend, cancel), payments, failed payments, refunds, revenue analytics.
- **Other:** CSV/PDF reports, daily targets, job sources, notification templates, support tickets, audit logs, settings.

### 8. Customer dashboard

- **Overview:** total, today, this month, pending, failed, responses, interviews, upcoming interviews, activity chart, recent updates, executive card.
- **My Applications:** company, logo or neutral initial, title, location, work mode, source, job link, date and time, status, executive, proof. Search, sort and filters.
- **Proof view:** company, title, URL, timestamp, reference number, confirmation text, screenshot or document, method, executive, verification state, and a "Report a problem" button.
- **Approvals:** approve or decline prepared applications with comments.
- **Interviews and Responses:** recruiter details, channel, date, time, timezone, mode, meeting link, message, attachment, status, feedback; add one manually.
- **My Executive:** name, avatar, staff ID, email, assigned date, applications handled, last activity, message/support, request reassignment.
- **Profile:** resume upload and versions, career details, preferences. Notify the executive on important changes.
- **Controls:** pause/resume, download report, notification preferences, subscription and payment history, support, account settings, data export, account and data deletion request.

### 9. Staff dashboard

- **Overview:** assigned and active customers, applications today and this month, verified, pending, failed, target progress, customer updates, follow-ups, priority tasks.
- **My Customers:** name, ID, experience, preferred role, location, total, today, last applied, status, priority.
- **Customer profile:** everything needed to apply, instructions, exclusions, history, failures. Declared facts are read-only.
- **Job Discovery:** add a job manually by URL or details; import from permitted APIs or CSV; search and filter by company, title, experience, location, salary, type and work mode; shortlist; reject with reason; match score with explanation; duplicate and exclusion warnings.
- **Application Workspace:** step-by-step checklist: review → prepare → pick or tailor resume → approval → submit on the official site → record outcome.
- **Proof Upload:** company, title, URL, submission time, reference, screenshot or document, method, notes. Success status is impossible without evidence.
- **Target tracker:** target, verified, remaining, percentage, failed, pending, weekly trend.
- **Interviews:** record responses and interviews.
- **Tasks:** daily list, notes, follow-up reminders, failure retries, customer requests, priorities, job search history.
- **Performance:** own numbers only.

### 10. Status lifecycles (enforce on the server, keep history)

- **Application:** `Prepared` → `Awaiting approval` → `Approved` → `Submitted (awaiting verification)` → `Verified`. Side states: `Declined`, `Failed` (reason required), `Withdrawn`, `Rejected by employer`, `Response received`, `Interview scheduled`. Approval steps are skipped when not required.
- **Response/interview:** `New` → `Scheduled` → `Completed` → `Waiting for feedback` → `Selected`, `Rejected` or `Withdrawn`.
- **Customer:** `Onboarding`, `Unassigned`, `Active`, `Paused`, `Suspended`, `Closed`.
- **Subscription:** `Pending`, `Active`, `Past due`, `Expired`, `Cancelled`, `Suspended`.

### 11. Database

Tables: `users`, `customers`, `staff`, `customer_assignments`, `resumes`, `job_preferences`, `jobs`, `job_sources`, `applications`, `application_status_history`, `application_proofs`, `approvals`, `interviews`, `plans`, `subscriptions`, `payments`, `notifications`, `activity_logs`, `staff_tasks`, `notes`, `support_tickets`, `messages`, `consents`, `settings`.

Use UUID keys, human-readable customer and staff codes, foreign keys, unique constraints, indexes on common filters, transactions for assignment, submission and payment, and soft delete where history matters.

### 12. Security and permissions

- Roles: `admin`, `staff`, `customer`. Public registration creates customers only; seed the first admin; admins invite staff.
- Check role AND record ownership in every API handler, and again with Row Level Security. Changing an ID in a URL must never expose data.
- Private files, signed expiring URLs, file validation, rate limiting, input validation, secure headers, CSRF protection where relevant, admin MFA, audit logs, backups.
- Follow India's Digital Personal Data Protection (DPDP) requirements: clear consent, data minimization, export, correction, deletion, documented retention. Flag anything needing legal review.
- Do not put salary or other sensitive details in emails or notifications.

### 13. Notifications and live updates

In-app (read/unread, Supabase Realtime) and email for: assignment, profile or resume change, approval needed, application submitted, verified or failed, response or interview, interview reminder, task due, payment success or failure, expiry reminder, unassigned customer alert.

### 14. AI features

Resume parsing and skill extraction (user confirms results), job description analysis, explainable match score with missing requirements, resume tailoring using only true facts (never invent employers, skills or degrees; human review required), duplicate detection, recommendations, interview preparation, performance analytics.

### 15. Plans (editable by admin, not hardcoded)

- **Starter ₹499/month:** up to 5 applications per day, tracking and proof.
- **Professional ₹999/month:** up to 10 per day, AI matching, resume tailoring.
- **Premium ₹1,999/month:** up to 15 per day, priority help, interview preparation.

Always state that volume depends on suitable vacancies and permitted channels.

### 16. Build phases

1. Setup, design system, database, authentication, role routing.
2. Public website, registration, onboarding, consent, resume upload.
3. Admin core: customers, staff, assignment.
4. Staff workflow: jobs, applications, proof, tasks.
5. Customer workflow: applications, proof, approvals, executive, interviews.
6. Notifications, realtime, audit logs, reports, analytics. **This completes the MVP.**
7. AI features.
8. Permitted job-source integrations and assisted workflows (Playwright only where the site allows it).
9. Razorpay, subscriptions, refunds.
10. Security review, tests, backups, monitoring, deployment.

Until phase 9, the admin activates subscriptions manually.

### 17. Acceptance tests (automate these)

1. Register, verify, onboard, upload resume → customer appears in Unassigned.
2. Admin assigns → that staff member sees the customer; other staff cannot, even by direct URL or API.
3. Customer sees the correct executive.
4. A prepared or failed application never counts as submitted.
5. Proof upload → visible to that customer, the assigned staff member and admin only.
6. Duplicate application is blocked.
7. Interview recorded → correct people notified and admin analytics update.
8. Reassignment keeps all history and removes old staff access.
9. Paused customer cannot receive new applications.
10. Every dashboard number matches a database query.
11. Payment activates a subscription only after a verified webhook.
12. All main screens work at 375px and 1440px widths.

---

## Conflicts & Notes from Part B (Detailed Requirements PDF)

- **Phasing:** Part A defines 10 phases (adding a dedicated Phase 2 for Public website & Onboarding, and splitting Notification/Analytics into Phase 6 as MVP completion). Part B Section 18 defines 9 phases. **Part A wins** — we follow the 10-phase roadmap.
- **Tables:** Part A specifies 24 tables; Part B specifies 15 core tables plus `job_sources` and `application_events` as extensions. **Part A wins** + approved amendment adds `customer_jobs` (25 tables total).
- **Acceptance Criteria:** Part A lists 12 automated acceptance tests; Part B lists 20 detailed criteria (including deactivating staff triggering controlled reassignment, and private file access checks). All 12 from Part A are mandatory automated tests, and Part B's additional checks are covered across the test suite.

---

## Approved Plan Amendments (Phase 0 Approval)

1. **Development Database:** Use local Supabase with Docker (fallback to free cloud Supabase if Docker is unavailable).
2. **Admin MFA:** Enforce Admin MFA in Phase 6 (before any real customer data is stored).
3. **Legal Pages & Retention Policy:** Draft all legal pages and `docs/RETENTION_POLICY.md`, each marked `"Draft: requires legal review before launch"`.
4. **Hosting:** Lowest-cost option allowing commercial use; no paid plan without explicit approval; verify current prices, Next.js support, free-tier pausing, and backups before deployment.
5. **Strict RLS Enforcement:** FastAPI must connect with a non-privileged database role (`NOBYPASSRLS`) and set user claims per transaction. Never read user role from user-editable `user_metadata`. Add tests in every phase proving one customer or staff member cannot read another's rows.
6. **Single Migration System:** SQL files in `supabase/migrations/` only. No Alembic.
7. **Verified Application Counting:** Count verified applications from `application_proofs.verification_status = 'verified'`, not `applications.status`, so applications that move to `Response received` or `Interview scheduled` still count as verified.
8. **Proof Required for Submitted:** An application cannot transition to `Submitted` without a proof file or reference evidence. Customers see it as `Awaiting verification` until an admin verifies it. Support bulk verify and reject with reason.
9. **Duplicate Rule:** One application per customer per job (source job ID, normalized URL, or company + title + location), ignoring `Failed`, `Declined`, and `Withdrawn` applications. Allow admin override with a logged reason.
10. **Application Eligibility:** Applications are allowed only when the customer is `Active`, has an `Active` subscription, and has an active assigned executive. Before Razorpay (Phase 9), onboarding creates a `Pending` subscription and the admin activates it.
11. **`customer_jobs` Table:** Added to store per-customer shortlist status, rejection reason, and match score.
12. **Additional Endpoints:** Admin manual subscription creation, job source management, proof rejection + bulk verify, accepting a staff invite, and customer-to-executive messages.
13. **Tests in Every Phase:** Automated tests (Pytest / Playwright) are written and run in every phase, not only Phase 10.

