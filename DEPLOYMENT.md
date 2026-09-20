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

## Keys

| Key | Lives in | Purpose | To reset/rotate |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel project env vars (Production, Preview, Development) at vercel.com/subina/classroom-ledger/settings/environment-variables. Also copied into local `.env.local` (gitignored, not in git). | Supabase project URL. Public by design (`NEXT_PUBLIC_` is exposed to the browser). | Value doesn't change unless the Supabase project is recreated. If it does: copy new URL from Supabase dashboard → Project Settings → API → Project URL, then `vercel env rm NEXT_PUBLIC_SUPABASE_URL <env>` + `vercel env add NEXT_PUBLIC_SUPABASE_URL <env>` for each of `production`/`preview`/`development`, update local `.env.local`, redeploy. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same as above — Vercel project env vars + local `.env.local`. | Supabase anon/publishable key. Public by design; safe to expose client-side (Supabase Row Level Security is what actually restricts access). | If it's ever compromised or you want to rotate it: Supabase dashboard → Project Settings → API → regenerate anon key, then same `vercel env rm`/`add` steps per environment as above, update local `.env.local`, redeploy. |
| `VERCEL_TOKEN` | GitHub Actions secret at github.com/subinasr/classroom-ledger/settings/secrets/actions. Not stored anywhere else — not in `.env.local`, not in Vercel. | Lets the CI workflow (`.github/workflows/deploy.yml`) run `vercel pull`/`build`/`deploy` on your behalf. | Revoke the old one at vercel.com/account/tokens, create a new one there, then `gh secret set VERCEL_TOKEN --repo subinasr/classroom-ledger` and paste the new value when prompted (never pass it as a command argument or into chat). |
| `VERCEL_ORG_ID` | GitHub Actions secret, same location as `VERCEL_TOKEN`. Also visible locally in `.vercel/project.json` → `orgId` (gitignored). | Tells the Vercel CLI which team/org to target in CI. | Only changes if the project moves to a different Vercel team. New value: `orgId` field after re-running `vercel link` locally, or `vercel teams ls`. Update with `gh secret set VERCEL_ORG_ID --repo subinasr/classroom-ledger`. |
| `VERCEL_PROJECT_ID` | GitHub Actions secret, same location. Also in `.vercel/project.json` → `projectId`. | Tells the Vercel CLI which project to target in CI. | Only changes if the Vercel project is deleted and recreated. New value: `projectId` field after re-running `vercel link`. Update with `gh secret set VERCEL_PROJECT_ID --repo subinasr/classroom-ledger`. |

Manage the two `NEXT_PUBLIC_*` vars via `vercel env ls` / `vercel env add` / `vercel env rm`, or the
dashboard above. Manage the three GitHub Actions secrets via `gh secret list` / `gh secret set` /
`gh secret remove` (repo: `subinasr/classroom-ledger`), or the GitHub Settings page above.

## Deploying

There are two separate deploy paths — don't confuse them:

1. **Automatic, via GitHub Actions CI (live)**: `.github/workflows/deploy.yml` deploys to Vercel
   production automatically on every push to the `deploy` branch (not `main` — pushing to `main`
   alone does not trigger anything). It runs `vercel pull` → `vercel build --prod` →
   `vercel deploy --prebuilt --prod`, authenticated with the `VERCEL_TOKEN` /`VERCEL_ORG_ID` /
   `VERCEL_PROJECT_ID` GitHub secrets (see Keys table above). To trigger a deploy:
   `git push origin main:deploy`, or merge `main` into a persistent local `deploy` branch and
   push that.

2. **Manual, via local CLI (fallback)**: `npx vercel --prod` from this directory, any time.

Vercel's own native Git integration (which would auto-deploy on push to `main` independently of
the CI workflow above) is **not** connected — `vercel link` couldn't link the GitHub repo because
the Vercel account has no GitHub login connection. This is optional and separate from the CI
workflow, which already covers automatic deploys. To connect it anyway:

1. On vercel.com, go to Account Settings → Login Connections → add GitHub.
2. Then run `vercel git connect` from this directory (or connect the repo from the project's
   Git settings tab in the dashboard).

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
