# Deployment

## Live

- Production: https://classroom-ledger.vercel.app
- Public dashboard: `/` (root)
- Teacher console: `/teacher/login`

## Where things live

- **GitHub**: https://github.com/subinasr/classroom-ledger (private repo, `main` branch)
- **Vercel**: project `subina/classroom-ledger`
  - Framework: Next.js (auto-detected — build command `next build`, default output)
  - Uses serverless functions + edge middleware (auth-gates `/teacher/*` via Supabase session), so it's deployed as a full Next.js app, not a static export.

## Environment variables

Set on Vercel for Production, Preview, and Development (values match `.env.local`, which is gitignored):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Manage via `vercel env ls` / `vercel env add` / `vercel env rm`, or the dashboard at
`https://vercel.com/subina/classroom-ledger/settings/environment-variables`.

## Redeploying

Auto-deploy on push is **not** wired up yet — Vercel couldn't link the GitHub repo automatically
because the Vercel account has no GitHub login connection. Until that's fixed, deploy manually:

```bash
npx vercel --prod
```

To enable auto-deploy on push:

1. On vercel.com, go to Account Settings → Login Connections → add GitHub.
2. Then run `vercel git connect` from this directory (or connect the repo from the project's
   Git settings tab in the dashboard).

## Cost

Runs on Vercel Hobby (free) and Supabase Free tier — both comfortably cover a single class's
traffic and data volume. Vercel Hobby is licensed for personal/non-commercial use; upgrade to
Pro if this is ever offered commercially. A custom domain is optional and not required.
