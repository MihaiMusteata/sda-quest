# CI.md — CI/CD and scheduled workflows

> Status: phase 1 (CI only). Deploy, keep-alive and backup workflows are added in phases 6 and 9.

## Purpose

GitHub Actions keep `main` green and deploy everything that is not Cloudflare Pages.

## Folder structure

```
workflows/
  ci.yml          every PR and push to main:
                  job check   — mascot check, format, lint, typecheck, tests+coverage, content validation, build
                  job backend — vendor engine/content, Deno check+test of `submit`, local Postgres + pgTAP RLS tests
                  job e2e     — Playwright (desktop + phone) against the production build, incl. axe a11y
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

| Name       | Used by | Added in |
| ---------- | ------- | -------- |
| _none yet_ |         |          |

## Known pitfalls

- `--frozen-lockfile`: commit `pnpm-lock.yaml` with every dependency change.

## Relevant tests

The workflow _is_ the test; run the same commands locally (see `CLAUDE.md` § Commands).
