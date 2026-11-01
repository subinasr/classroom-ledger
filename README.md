# Classroom Ledger

The Next.js + Supabase app (`app/`, `lib/`, `components/`, `supabase/`) is the
authoritative store for students, assignments, grades, attendance, and participation.

[`submission-inbox/`](./submission-inbox) is a separate **local operator tool** that
pulls assignment submissions from the teacher's Gmail and grades them per
(student, assignment). It is not part of the Next.js build or the Vercel deploy. Its
grades are destined for this app's `grade_entries` — see
[`submission-inbox/INTEGRATION.md`](./submission-inbox/INTEGRATION.md).

## Setup

1. Create a Supabase project at supabase.com.
2. In the SQL editor, run `supabase/migrations/0001_init_schema.sql`.
3. Under Authentication → Users, add one user — this is the teacher login.
4. Copy `.env.local.example` to `.env.local` and fill in the project's URL
   and anon key from Project Settings → API.
5. Run `npm install && npm run dev` to develop locally.

## Deployment

**Where:** Production at https://classroom-ledger.vercel.app (root = public dashboard,
`/teacher/login` = teacher console). GitHub: `subinasr/classroom-ledger` (private). Vercel
project: `subina/classroom-ledger`.

**How:** GitHub Actions (`.github/workflows/deploy.yml`) deploys to Vercel production on every
push to the `deploy` branch. Manual fallback: `npx vercel --prod`.

**Keys:**

| Key | Lives in |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Vercel project env vars (Production/Preview/Development) + local `.env.local` |
| `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | GitHub Actions repo secrets |
