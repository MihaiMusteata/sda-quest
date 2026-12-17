# CI.md — CI/CD and scheduled workflows

## Purpose

GitHub Actions keep `main` green and deploy everything that is not Cloudflare Pages.

## Folder structure

```
workflows/
  ci.yml          every PR and push to main:
                  job check   — mascot check, format, lint, typecheck, tests+coverage, content validation, build
                  job backend — vendor engine/content, Deno check+test of `submit`, local Postgres + pgTAP RLS tests
                  job e2e     — Playwright (desktop + phone) against the production build, incl. axe a11y
  deploy-supabase.yml  after CI succeeds on main (or manual): link, `db push --remote`, deploy `submit`
  keep-alive.yml       Mon + Thu 06:17 UTC: heartbeat via the `keep_alive` RPC so the Free project is not paused
  backup.yml           Sun 02:41 UTC (or manual): roles/schema/data dump, gpg-encrypted, artifact kept 90 days
dependabot.yml    weekly npm updates (minor/patch grouped), monthly action updates
```

## Key concepts

- pnpm version comes from `packageManager` in the root `package.json`; Node from `.nvmrc`.
- `pnpm coverage` runs all Vitest projects and enforces the engine coverage threshold (85 %).
- Content validation is a separate step so a broken level is obvious in the log.

## How to make typical changes

- **Add a check:** add a step to `ci.yml` after `pnpm install`; keep it fast (< 15 min total).
- **Add a secret:** GitHub → repo → Settings → Secrets and variables → Actions; document it in the table below and in `docs/DEPLOY.md`.

## Secrets

| Name                    | Used by                        |
| ----------------------- | ------------------------------ |
| `SUPABASE_ACCESS_TOKEN` | deploy-supabase (scoped token) |
| `SUPABASE_PROJECT_REF`  | deploy-supabase                |
| `SUPABASE_DB_PASSWORD`  | deploy-supabase                |
| `SUPABASE_URL`          | keep-alive                     |
| `SUPABASE_SECRET_KEY`   | keep-alive                     |
| `SUPABASE_DB_URL`       | backup (session pooler URL)    |
| `BACKUP_PASSPHRASE`     | backup (gpg symmetric)         |

Workflows that need secrets skip themselves with a notice when they are missing.

## Known pitfalls

- `--frozen-lockfile`: commit `pnpm-lock.yaml` with every dependency change.
- The Supabase CLI is pinned (`version: 3.6.0` in every `setup-cli` step, same as the local devDependency). CLI 3 targets the **local** stack by default: hosted commands need `--remote` (`db push --remote`, `db dump --remote=<url>`, `functions deploy --remote=<ref>`) and `--yes` in CI. Bump all pins together and re-run Deploy Supabase + Backup manually.

## Relevant tests

The workflow _is_ the test; run the same commands locally (see `CLAUDE.md` § Commands).
