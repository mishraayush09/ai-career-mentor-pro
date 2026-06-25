# AI Career Mentor Pro

A Next.js 16 / React 19 / Tailwind v4 career-mentorship dashboard with Supabase
authentication, storage, and AI-powered resume processing.

---

## What's Implemented

- **Authentication** — Sign up, sign in, sign out, forgot/reset password, session
  persistence via `@supabase/ssr`, and protected `/dashboard/*` routes via
  `middleware.ts`.
- **Resume Upload** — Drag-and-drop or click-to-browse upload of PDF, DOCX, or
  TXT resumes (max 10 MB) to a private Supabase Storage bucket, with real
  upload-progress feedback.
- **Resume Processing** — Server-side pipeline: text extraction (`pdf-parse`,
  `mammoth`), text cleaning, and AI-powered structured extraction via the
  Google Gemini API (AI Studio, free tier).
- **Resume Extraction & Enrichment** — Skills, technologies, education,
  experience, certifications, and projects are normalised and persisted to
  `resume_extractions`, then denormalised onto `profiles` via a database
  trigger for fast cross-feature queries.
- **Database** — Full Postgres schema with pgvector embeddings table, RLS
  policies on every table, storage bucket policies, and helper views.

The existing UI, layout, navigation, colors, and themes are **unchanged** from
the original design.

---

## Prerequisites

- Node.js 20+
- pnpm (or npm/yarn)
- A Supabase project (free tier is fine)
- A Google AI Studio API key (free — https://aistudio.google.com/apikey)

---

## 1. Install dependencies

```bash
pnpm install
```

---

## 2. Configure environment variables

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Dashboard → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase Dashboard → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Dashboard → Settings → API (keep secret!) |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` in development |
| `GOOGLE_AI_API_KEY` | aistudio.google.com/apikey (free) |

---

## 3. Apply database migrations

Run the SQL files in `supabase/migrations/` **in order** via the Supabase
Dashboard → SQL Editor, or via the Supabase CLI:

```bash
supabase link --project-ref <your-project-ref>

for f in supabase/migrations/*.sql; do
  echo "Applying $f..."
  psql "$DATABASE_URL" -f "$f"
done
```

| # | File | Purpose |
|---|------|---------|
| 01 | `01_extensions_and_functions.sql` | Extensions (uuid-ossp, vector, pg_trgm), enums, utility functions |
| 02 | `02_core_tables.sql` | `profiles`, `resumes`, `resume_chunks`, `resume_embeddings` |
| 03 | `03_feature_tables.sql` | `conversations`, `messages`, `career_goals`, `learning_progress` |
| 04 | `04_interview_and_jobmatch_tables.sql` | `interview_sessions`, `job_match_analyses` |
| 05 | `05_rls_policies.sql` | Row Level Security — all tables |
| 06 | `06_storage.sql` | Storage buckets (`resumes`, `avatars`) + storage RLS |
| 07 | `07_views.sql` | Dashboard summary views |
| 09 | `09_seed_dev.sql` | ⚠️ **Dev/staging only** — sample user + resume data |
| 10 | `10_resume_extractions.sql` | Normalised `resume_extractions` table + profile sync trigger |
| 11 | `11_resume_enrichment.sql` | Enrichment JSONB, project indexes, extended sync trigger |

> ⚠️ Skip `09_seed_dev.sql` in production — it inserts a hardcoded test user.

---

## 4. Configure Supabase Auth redirect URLs

In Supabase Dashboard → Authentication → URL Configuration, add to
**Redirect URLs**:

```
http://localhost:3000/auth/callback
https://your-production-domain.com/auth/callback
```

---

## 5. Run the development server

```bash
pnpm dev
```

Visit `http://localhost:3000`.

---

## Auth Flow Summary

- **Sign up** → email confirmation → `/auth/callback` → `/dashboard`
- **Sign in** → session cookie set → `/dashboard`
- Any `/dashboard/*` route without a session → redirected to `/login?next=<path>`
- **Forgot password** → email link → `/auth/callback?next=/reset-password` → set new password → `/login`
- **Sign out** → session cleared → `/`

---

## Resume Pipeline Summary

```
User uploads file (drag-and-drop or click)
  → client validates type (PDF/DOCX/TXT) and size (≤10MB)
  → POST /api/resume/upload
      → uploads to Supabase Storage bucket "resumes"
      → inserts `resumes` row (status = "pending")
      → fires POST /api/resume/process (async, not awaited)

POST /api/resume/process
  → downloads file from Storage
  → extracts text (pdf-parse / mammoth / utf-8)
  → cleans text
  → AI-parses structured profile (Gemini 2.0 Flash)
  → writes parsed_profile to `resumes`
  → builds extraction record (skills, education, experience,
    certifications, projects, technologies + enrichment)
  → upserts `resume_extractions`
      → DB trigger syncs `profiles.extracted_*` columns
  → chunks text for `resume_chunks` (RAG-ready)
  → marks `resumes.status = "ready"`

Resume page polls /api/resume/list every 3s until status = "ready"
  → renders full parsed profile
```

---

## Project Structure (key additions)

```
app/
├── (auth)/
│   ├── layout.tsx
│   ├── login/page.tsx
│   ├── signup/page.tsx
│   ├── forgot-password/page.tsx
│   └── reset-password/page.tsx
├── auth/callback/route.ts
├── api/resume/
│   ├── upload/route.ts
│   ├── list/route.ts
│   ├── process/route.ts
│   └── [id]/extraction/route.ts
└── dashboard/
    ├── layout.tsx          (Server Component — fetches real user)
    └── resume/page.tsx     (real upload + polling UI)

lib/
├── supabase/
│   ├── client.ts   (browser client)
│   ├── server.ts   (server client, cookie-based)
│   └── service.ts  (service-role client, bypasses RLS)
├── resume.ts             (shared constants + validation)
├── resume-processor.ts   (text extraction + AI parsing + chunking)
├── extraction.ts         (normalisation + enrichment builders)
└── database.types.ts     (Supabase schema types)

middleware.ts              (session refresh + route protection)

supabase/migrations/       (SQL — run in order)
```

---

## Notes

- The original UI components, layouts, colors, and navigation are unchanged.
- `next.config.mjs` no longer sets `ignoreBuildErrors: true` — fix any
  TypeScript errors surfaced during `pnpm build`.
- Resume processing requires `GOOGLE_AI_API_KEY` to be set; without it,
  uploads will succeed but processing will fail with status = `"failed"`.
