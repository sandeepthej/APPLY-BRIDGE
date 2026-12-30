# APPLY BRIDGE — Deployment, Hosting & Production Readiness Guide

## 1. Lowest-Cost Commercial-Friendly Hosting Options

> **Note:** Always re-verify current pricing and free-tier terms on each provider's website before commercial launch. No paid plan should be provisioned without explicit owner approval.

| Layer | Option A (Lowest Cost / Commercial-Friendly Free Tier) | Option B (Recommended Production Baseline) | Key Notes |
| :--- | :--- | :--- | :--- |
| **Frontend (`apps/web`, Next.js 15)** | **Cloudflare Pages** (Free tier allows commercial use) or **Render Web Service** | **Vercel Pro** (\$20/mo) — *Note: Vercel Hobby free tier is non-commercial only* | Next.js App Router + Middleware supported on Vercel and Render Node.js runtime. |
| **Backend (`apps/api`, FastAPI)** | **Render Free Web Service** (\$0, spins down on idle) | **Render Starter** (\$7/mo) or **Railway** (~\$5/mo) | Run with multiple workers: `uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4`. |
| **Database, Auth, Storage, Realtime** | **Supabase Free** (\$0, commercial use allowed, 500 MB DB, 1 GB storage, 50k MAU) | **Supabase Pro** (\$25/mo) | **Warning:** Supabase Free pauses after 7 days of inactivity and has no automated daily backups. Upgrade to Pro before real customer data. |
| **Transactional Email & Auth SMTP** | **Resend Free** (\$0, 3,000 emails/mo, 100/day, commercial use allowed) | **Resend Pro** (\$20/mo, 50,000 emails/mo) | Must be configured as Custom SMTP in Supabase Auth to lift the 2-emails/hour built-in limit. |

---

## 2. Production Checklist (Before Real Customer Data)
1. **Admin MFA:** Enforce TOTP MFA for all `admin` accounts via `/admin/settings`.
2. **Custom SMTP:** Connect Resend (or SES) in Supabase Dashboard → Authentication → SMTP Settings.
3. **Database Backups:** Enable automated daily backups (Supabase Pro) and test restore quarterly.
4. **Environment Secrets:** Never commit `.env` or `.env.local`. Set all secrets in the host's encrypted environment store.
5. **High Concurrency (2,000+ Logins):**
   - Use Supabase **Supavisor Session/Transaction Pooler** (`DATABASE_URL` with `NullPool`).
   - Run `uvicorn` with `--workers 4` (or auto-scaled instances).
   - Enable rate limiting on `/api/v1/auth/*` and `/api/v1/public/contact`.
6. **Legal Review:** Have legal counsel review `/legal/terms`, `/legal/privacy`, `/legal/refund-policy`, `/legal/authorization`, and `docs/RETENTION_POLICY.md` and remove the `"Draft: requires legal review before launch"` notice once approved.
