# Deploy & operations

> Everything runs on free tiers: Cloudflare Pages (web), Supabase Free (auth, Postgres, one Edge Function), GitHub Actions (CI, deploy, keep-alive, backups). Monthly cost: 0.

## Free-tier limits (verified 2026-12-17)

Re-check these before relying on them; free tiers change.

| Service                 | Limit that matters to us                                                                                                                                                                                                                                  | Source                                                                                                                                                                        |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase Free           | 2 active projects per org; 500 MB database per project; 5 GB egress; 1 GB file storage; 50,000 MAU; 500,000 Edge Function invocations / month; 25 functions                                                                                               | [pricing](https://supabase.com/pricing), [billing docs](https://supabase.com/docs/guides/platform/billing-on-supabase)                                                        |
| Supabase Free — pausing | Projects are **paused after 1 week without database activity**; the owner gets an email before pausing; a paused project can be restored from the dashboard for 90 days. Read-only pings are reported not to always count, so our keep-alive writes a row | [pricing](https://supabase.com/pricing), [changelog](https://supabase.com/changelog?types=policy), [discussion #51126](https://github.com/orgs/supabase/discussions/51126)    |
| Supabase Free — backups | No point-in-time recovery on Free                                                                                                                                                                                                                         | [pricing](https://supabase.com/pricing)                                                                                                                                       |
| Cloudflare Pages Free   | 500 builds / month, 1 concurrent build, 20 min build timeout, 20,000 files per site, 25 MiB per file, unlimited bandwidth and static requests, commercial use allowed                                                                                     | [Pages limits](https://developers.cloudflare.com/pages/platform/limits/)                                                                                                      |
| GitHub Actions          | Public repo: standard runners free, artifact retention max 90 days. Private repo (Free plan): 2,000 min / month, 500 MB artifact storage                                                                                                                  | [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [artifacts](https://docs.github.com/en/actions/tutorials/store-and-share-data) |

### Our expected usage

- Database: a student generates ~1 attempt row per run submitted (~1–2 KB incl. code). 300 students × 15 levels × 5 attempts ≈ 22,500 rows ≈ 45 MB. Well under 500 MB.
- Edge Function: one invocation per _submitted_ run (not per animation). 300 students × 100 submissions ≈ 30,000 / month.
- Pages builds: one per push to `main` plus PR previews. Far under 500.

### If a limit is exceeded

- Database > 400 MB: run `supabase/sql/prune_attempts.sql` (added in phase 6) to drop old attempt code.
- Edge Function invocations: the client already submits only once per finished run; raise the per-user rate limit floor.
- Cloudflare Pages unavailable: Netlify Free accepts the same `web/dist` + `_redirects` file (see ADR-002).

## Setup from scratch

Order matters: GitHub → Supabase → secrets → Cloudflare → auth providers → verify. Allow ~45 minutes.

### 1. GitHub repository

1. Repository: **https://github.com/MihaiMusteata/sda-quest** (public: unlimited free Actions minutes; backups are encrypted anyway — ADR-007).
2. Push `main`. CI runs immediately (`.github/workflows/ci.yml`); the deploy/keep-alive/backup workflows skip with a notice until their secrets exist.
3. Settings → Actions → General → Artifact and log retention: **90 days** (max for public repos).

### 2. Supabase project

1. https://supabase.com/dashboard → **New project**. Organization: Free. Name: `sda-quest`. Region: closest to the students (e.g. _Central EU (Frankfurt)_). Generate a strong **database password** and keep it (password manager).
2. When the project is ready, collect (Project Settings):
   - **Project ref**: the `xxxx` in `https://xxxx.supabase.co` (Settings → General).
   - **Publishable key** `sb_publishable_…` and **Secret key** `sb_secret_…` (Settings → API Keys).
   - **Session pooler connection string** (Connect button → _Session pooler_), with the password filled in **URL-encoded**: `postgresql://postgres.xxxx:PASSWORD@aws-0-REGION.pooler.supabase.com:5432/postgres`. Whenever you reset the database password, update both `SUPABASE_DB_PASSWORD` and this URL.
3. **Access token** for the CLI: https://supabase.com/dashboard/account/tokens → _Generate new token_. We use a **scoped token** named `sda-quest-ci`, limited to this one project, with no organization or billing access, no expiry. Migrations and dumps authenticate with the database password; the token must allow the rest (a `403`/`unauthorized` from `api.supabase.com` in a workflow means a permission is missing):
   - read the project and its database/pooler configuration (`supabase link`, `db push --remote`);
   - deploy Edge Functions (`functions deploy`);
   - read/write Edge Function secrets (`secrets set`, step 2.4).
4. Edge Function secret (restricts CORS to the site; set after step 4 when you know the URL):
   ```bash
   SUPABASE_ACCESS_TOKEN=… pnpm exec supabase secrets set --remote=xxxx --yes \
     ALLOWED_ORIGINS="https://sda-quest.pages.dev,https://*.sda-quest.pages.dev"
   ```
   Supabase CLI 3 targets the **local** stack by default: every hosted command needs `--remote` (and `--yes` when it changes something). CI pins the CLI to the same version as the local devDependency (see `.github/CI.md`).

### 3. GitHub secrets

Settings → Secrets and variables → Actions → _New repository secret_ (or `gh secret set NAME` in a terminal — it prompts for the value, so it never lands in shell history).

If you keep the values in a git-ignored `.secrets/deploy.env` (`.secrets/` is in `.gitignore`), set them without printing anything. Use **bash** (zsh has no `${!n}`):

```bash
bash -c 'set -euo pipefail; set -a; . .secrets/deploy.env; set +a
for n in SUPABASE_ACCESS_TOKEN SUPABASE_PROJECT_REF SUPABASE_DB_PASSWORD SUPABASE_URL \
         SUPABASE_SECRET_KEY SUPABASE_DB_URL BACKUP_PASSPHRASE; do
  [ -n "${!n}" ]; printf %s "${!n}" | gh secret set "$n"; done'
```

| Secret                  | Value                                                      | Used by         |
| ----------------------- | ---------------------------------------------------------- | --------------- |
| `SUPABASE_ACCESS_TOKEN` | token from 2.3                                             | deploy-supabase |
| `SUPABASE_PROJECT_REF`  | project ref                                                | deploy-supabase |
| `SUPABASE_DB_PASSWORD`  | database password                                          | deploy-supabase |
| `SUPABASE_URL`          | `https://xxxx.supabase.co`                                 | keep-alive      |
| `SUPABASE_SECRET_KEY`   | `sb_secret_…`                                              | keep-alive      |
| `SUPABASE_DB_URL`       | session pooler string                                      | backup          |
| `BACKUP_PASSPHRASE`     | a long random passphrase (store it in a password manager!) | backup          |

Then Actions → **Deploy Supabase** → _Run workflow_: it links the project, runs `supabase db push --remote` (all migrations) and deploys `submit`. Check the log ends green. `password authentication failed for user "postgres"` means `SUPABASE_DB_PASSWORD` is not the current database password.

### 4. Cloudflare Pages

1. https://dash.cloudflare.com → Workers & Pages → **Create** → Pages → _Connect to Git_ → choose the repository.
2. Build settings:
   - Framework preset: **None**
   - Build command: `pnpm --filter web build`
   - Build output directory: `web/dist`
   - Root directory: _(leave empty — repository root, the build needs the workspace)_
3. Environment variables (Production **and** Preview):
   - `NODE_VERSION` = `24`
   - `PNPM_VERSION` = `10.33.0`
   - `VITE_SUPABASE_URL` = `https://xxxx.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = `sb_publishable_…`
4. _Save and deploy_. The site is at `https://<project>.pages.dev`; every PR gets a preview URL. There is no `404.html`, so Pages serves `index.html` for unknown paths (SPA mode); `web/dist/_headers` adds the CSP and caching headers.

### 5. Auth providers

Supabase → Authentication → **URL Configuration**:

- Site URL: `https://<project>.pages.dev`
- Redirect URLs: `https://<project>.pages.dev/**`, `https://*.<project>.pages.dev/**` (previews), `http://localhost:5173/**`

**Email (magic link)** works out of the box. The built-in mailer is heavily rate limited (a few emails per hour) — for a whole class, configure custom SMTP (Authentication → Emails → SMTP; e.g. a free Brevo or Resend plan) or rely on GitHub/Google.

**GitHub OAuth**

1. https://github.com/settings/developers → _OAuth Apps_ → **New OAuth App**.
2. Application name `SDA Quest`; Homepage URL `https://<project>.pages.dev`; Authorization callback URL `https://xxxx.supabase.co/auth/v1/callback`.
3. _Register application_ → copy **Client ID** → _Generate a new client secret_ → copy it.
4. Supabase → Authentication → Sign In / Providers → **GitHub** → enable, paste Client ID + Secret → Save.

**Google OAuth**

1. https://console.cloud.google.com → create project `sda-quest`.
2. APIs & Services → **OAuth consent screen**: External; app name `SDA Quest`; support email; authorized domain `supabase.co` (and your Pages domain); scopes: `openid`, `email`, `profile`. Publish the app (status _In production_) so any student can sign in.
3. APIs & Services → Credentials → **Create credentials → OAuth client ID** → Web application. Authorized JavaScript origins: `https://<project>.pages.dev`. Authorized redirect URIs: `https://xxxx.supabase.co/auth/v1/callback`.
4. Copy Client ID + Client secret → Supabase → Providers → **Google** → enable, paste → Save.

### 6. Make yourself a teacher

Supabase → SQL Editor (runs as `postgres`) after you signed in once on the site:

```sql
select public.promote_teacher('your.email@university.ro');
```

### 7. Verify production

Smoke checks without a browser are possible with a temporary user created through the Auth admin API (secret key) and deleted afterwards; never leave test users in production.

- Open the site as a guest, solve level 1 → "Salvat local".
- Sign in (each provider) → import banner → "Sincronizat" after a solve; check `progress` / `user_stats` rows in the Table Editor.
- In the browser console try a forged write — it must fail with 403/401:
  ```js
  await fetch('https://xxxx.supabase.co/rest/v1/progress', {
    method: 'POST',
    headers: { apikey: 'sb_publishable_…', 'content-type': 'application/json' },
    body: '{"level_id":"liste-simple/inverseaza","stars":3}',
  });
  ```
- Teacher: create a class, join from a second account with the code, check the dashboard + CSV.
- Actions → run **Keep Supabase awake** and **Weekly database backup** manually once.

## Current production setup (2026-12-17)

No secret values here; they live in GitHub Secrets, the Cloudflare/Supabase dashboards and the owner's git-ignored `.secrets/deploy.env`.

| What                       | Value                                                                                                                                              |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Site                       | https://sda-quest.pages.dev (Cloudflare Pages, Git integration on `main`; PR previews on `*.sda-quest.pages.dev`)                                  |
| Repository                 | https://github.com/MihaiMusteata/sda-quest (public)                                                                                                |
| Supabase project           | `sda-quest`, ref `jgzhcndhytnklpcsuwpy`, region `eu-central-1` (Frankfurt), Free plan                                                              |
| Pages env (Prod + Preview) | `NODE_VERSION`, `PNPM_VERSION`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`                                                               |
| GitHub Actions secrets     | the 7 from §3                                                                                                                                      |
| CLI token                  | `sda-quest-ci` — scoped to this project, no org/billing access, never expires (§2.3)                                                               |
| Edge Function secrets      | `ALLOWED_ORIGINS` = `https://sda-quest.pages.dev,https://*.sda-quest.pages.dev`                                                                    |
| Auth URLs                  | Site URL `https://sda-quest.pages.dev`; redirects `https://sda-quest.pages.dev/**`, `https://*.sda-quest.pages.dev/**`, `http://localhost:5173/**` |
| Auth providers             | Email (magic link, built-in mailer) + GitHub                                                                                                       |

### Verified in production (2026-12-17)

- Deploy Supabase green (3 migrations, `submit` deployed); it also runs automatically after green CI on `main`.
- Guest solve on the live site → 3★, "Salvat local"; the full desktop e2e suite (23 tests incl. axe) passes against the live URL; no console/CSP errors.
- GitHub sign-in redirects through Supabase to github.com with the right callback.
- Server-verified submit with a temporary user (deleted afterwards): wrong code → `wrong_list`, 0★; reference → `ok`, 2★ on 2nd attempt, +27 XP; the user reads their own `progress`/`user_stats`/`attempts`.
- Forged writes refused: anon/user `INSERT progress` (401/403), user `PATCH user_stats` (403), `award`/`log_attempt`/`promote_teacher` RPCs not callable, unknown level → 404, no token → 401; XP unchanged afterwards.
- CORS: the site and preview origins allowed, other origins get `null`.
- Keep-alive run wrote a heartbeat; backup run produced `db-backup-2026-12-17` (roles/schema/data, decrypts with `BACKUP_PASSPHRASE`, kept 90 days).

### Later (not set up yet)

- **Google OAuth** (§5): the login page shows only the providers enabled in Supabase (read at runtime), so the Google button appears by itself once the provider is enabled — no redeploy.
- **Custom SMTP** (§5): until then magic-link email is limited to a few messages per hour — fine for the owner, not for a whole class. Students should use GitHub (or Google once enabled).

## Operations

### Restoring a backup

1. Actions → _Weekly database backup_ → a run → download `db-backup-YYYY-MM-DD`.
2. `gpg -d sdaquest-YYYY-MM-DD.tar.gz.gpg | tar xz` (asks for `BACKUP_PASSPHRASE`).
3. Into a fresh project: `psql "$NEW_DB_URL" -f backup/roles.sql -f backup/schema.sql -c 'SET session_replication_role = replica' -f backup/data.sql` (see Supabase "Backup and restore using the CLI").

### If the project got paused

Supabase dashboard → the project → **Restore**. Then check why keep-alive failed (Actions log). Paused projects are kept for 90 days.

### If a limit is exceeded

See the table above ("If a limit is exceeded"). The usual first fix for database size is deleting old attempt code: `update public.attempts set code = '' where created_at < now() - interval '180 days';` (statistics keep working, only the code text is dropped).

## Owner checklist (what only you can do)

- [ ] Create/choose the GitHub repository and push.
- [ ] Create the Supabase project; collect ref, keys, DB password, pooler URL, access token.
- [ ] Add the 7 GitHub secrets; run _Deploy Supabase_.
- [ ] Create the Cloudflare Pages project with the build settings and env vars.
- [ ] Set Supabase Site URL / Redirect URLs and `ALLOWED_ORIGINS`.
- [ ] Create the GitHub and Google OAuth apps; paste credentials into Supabase.
- [ ] (Recommended) Custom SMTP for magic links.
- [ ] Promote your account to teacher.
