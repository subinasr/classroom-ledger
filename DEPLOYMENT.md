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

## CI/CD

`.github/workflows/deploy.yml` deploys to Vercel production automatically on every push to the
`deploy` branch (not `main` — pushing to `main` alone does not trigger a deploy). It runs
`vercel pull` → `vercel build --prod` → `vercel deploy --prebuilt --prod`.

Required GitHub Actions secrets (repo Settings → Secrets and variables → Actions):

- `VERCEL_TOKEN` — a personal token from vercel.com/account/tokens. Not set via the CLI here
  because `vercel tokens create` refused ("Cannot create tokens for this app") — create it in
  the dashboard and add it with `gh secret set VERCEL_TOKEN` (or the GitHub UI) so the value
  never passes through chat.
- `VERCEL_ORG_ID` — already set to the team ID from `.vercel/project.json`.
- `VERCEL_PROJECT_ID` — already set to the project ID from `.vercel/project.json`.

**Gotcha:** pushing a new or changed file under `.github/workflows/` requires the `workflow`
OAuth scope on whatever token does the push — plain `repo` scope isn't enough, even with full
write access otherwise. GitHub enforces this server-side since workflow files can run arbitrary
CI code with access to repo secrets. If a push is rejected with
`refusing to allow an OAuth App to create or update workflow ... without workflow scope`, run:

```bash
gh auth refresh -h github.com -s workflow
```

which re-authorizes the `gh` token with that scope via a browser approval, then retry the push.

To trigger a deploy once secrets are set: push to `deploy`, e.g. `git push origin main:deploy`
or merge `main` into a persistent local `deploy` branch and push that.

## Cost

Runs on Vercel Hobby (free) and Supabase Free tier — both comfortably cover a single class's
traffic and data volume. Vercel Hobby is licensed for personal/non-commercial use; upgrade to
Pro if this is ever offered commercially. A custom domain is optional and not required.
