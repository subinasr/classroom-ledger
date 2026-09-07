# Classroom Ledger

## Setup

1. Create a Supabase project at supabase.com.
2. In the SQL editor, run `supabase/migrations/0001_init_schema.sql`.
3. Under Authentication → Users, add one user — this is the teacher login.
4. Copy `.env.local.example` to `.env.local` and fill in the project's URL
   and anon key from Project Settings → API.
5. Run `npm install && npm run dev` to develop locally.

## Deploy

1. Push this repository to GitHub.
2. Import it into Vercel.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as
   environment variables in the Vercel project settings (same values as
   `.env.local`).
4. Deploy. The public dashboard is the root URL; the teacher console is
   `/teacher/login`.
