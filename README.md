# APPLY BRIDGE

**Your Career. Our Responsibility.**  
*We build the bridge between where you work today and where you want to work tomorrow.*

APPLY BRIDGE is a managed job application service (not a job portal). Customers share their career profile, resume, and preferences; a dedicated executive discovers relevant vacancies, prepares applications, submits them through authorized channels, uploads genuine proof, and tracks recruiter responses and interviews.

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind CSS v4, Lucide Icons, React Hook Form + Zod, TanStack Query
- **Backend:** Python 3.11+, FastAPI, Pydantic, SQLAlchemy (async), `uv`
- **Database & Auth:** Supabase (PostgreSQL + pgvector + Supabase Auth + Private Storage + Row Level Security)
- **Migrations:** Single migration system in `supabase/migrations/`
- **Testing:** Pytest (`tests/api`) and Playwright (`tests/e2e`)

---

## Local Development Setup

### 1. Environment Variables
Copy `.env.example` to `.env` (and `apps/web/.env.local` if needed):
```bash
cp .env.example .env
```

### 2. Local Supabase (Docker)
Ensure **Docker Desktop** is running, then start local Supabase:
```bash
npx supabase start
npx supabase db reset   # Applies supabase/migrations/* and supabase/seed.sql
```
Copy the printed `API URL`, `anon key`, `service_role key`, and `JWT secret` into `.env`.

### 3. Backend (`apps/api`)
```bash
cd apps/api
uv sync --extra dev
uv run uvicorn app.main:app --reload --port 8000
```
Optional sample users seed:
```bash
cd apps/api
uv run python seed.py
```

### 4. Frontend (`apps/web`)
```bash
cd apps/web
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Running Tests

### Backend (Pytest)
```bash
cd apps/api
uv run pytest -v
```

### Frontend Production Build Check
```bash
cd apps/web
npm run build
```

---

## Security & RLS Architecture
- FastAPI connects to PostgreSQL using the non-privileged `applybridge_api` role (`NOBYPASSRLS`) and sets `request.jwt.claims` per transaction.
- User roles are resolved strictly from `public.users` in PostgreSQL, never from user-editable JWT `user_metadata`.
- Resumes and application proofs are stored in private buckets and served only via short-lived signed URLs.
