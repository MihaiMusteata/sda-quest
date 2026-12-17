# SDA Quest — build plan

Status legend: `[x]` done · `[ ]` todo · `[~]` partially done / blocked (see Blockers).

## Phase 1 — Foundation

- [x] git repo, prototype moved to `docs/reference/prototype.html`
- [x] pnpm workspace (`web`, `packages/engine`, `packages/content`), strict TypeScript base config
- [x] ESLint (flat config, typescript-eslint, react-hooks) + Prettier + EditorConfig
- [x] Vitest projects (engine, content, web) + coverage threshold on the engine
- [x] `scripts/extract-mascot.mjs` → `web/public/mascot/*.webp`
- [x] Design tokens → `web/src/styles/tokens.css` (self-hosted Nunito + JetBrains Mono)
- [x] Skeleton `CLAUDE.md` + all per-folder context files
- [x] `docs/DECISIONS.md`, `docs/DEPLOY.md` (free-tier limits verified 2026-12-17), `docs/DESIGN.md`
- [x] Basic CI workflow + Dependabot

## Phase 2 — Engine

- [x] lexer, typed AST parser, static checker, memory model, interpreter, trace, evaluate, errors
- [x] extensions: `return expr;`, int/bool/Node* return values, `Node**`, by-value head, helper functions + recursion, do-while/break/continue/ternary, multiple root pointers (stack/queue), extensible struct fields
- [x] all prototype error kinds with Romanian messages + line (+ stack overflow, memory limit, div by zero)
- [x] 98 Vitest tests, coverage 93 % lines / 90 % statements
- [x] `ENGINE.md` complete

## Phase 3 — Content

- [x] zod schema for modules/levels (+ compile-time check that schema and TS types agree)
- [x] Module 1: 10 levels (5 from the prototype + 5 new)
- [x] Module 2: stacks & queues, 5 levels
- [x] Locked modules 3–7 ("în curând")
- [x] Automated ref-passes / starter-fails test; hidden extra cases against constant-answer cheats
- [x] `CONTENT.md`, `HOW-TO-ADD-LEVEL.md` (guide is test-driven in phase 10)

## Phase 4 — Level UI

- [x] App shell, routing, theme toggle
- [x] Top bar (logo, level path, streak, stars, XP shield)
- [x] Task card + mascot + hints + show-solution
- [x] CodeMirror editor (dark theme, pointer colours, line highlight, status strip, controls)
- [x] Stage (Visualizer interface + registry: linked-list, stack, queue; animations, finale, callout)
- [x] Timeline + explanation + variable chips
- [x] Demo mode, result card, confetti
- [x] Web Worker execution
- [x] Visual comparison against the prototype (Playwright screenshots: initial, run/finale, dark, segfault, stack, phone)

## Phase 5 — Gamification & local progress

- [x] stars/XP rules, streak, account level (shared in `@sda/content/rules.ts`)
- [x] level map page
- [x] drafts per level, guest mode in localStorage

## Phase 6 — Backend

- [x] migrations (profiles, classes, class_members, progress, attempts, user_stats) + RLS + pgTAP tests
- [x] Auth (GitHub, Google, magic link) — magic link verified locally; OAuth needs dashboard setup (phase 9)
- [x] Edge Function `submit` (engine + content, stars/XP/streak, rate limit) + Deno tests
- [x] client sync, "nesincronizat" retry queue, guest progress import (verified end-to-end in the browser)
- [x] `BACKEND.md`

## Phase 7 — Teacher dashboard

- [x] classes + join codes (generate / regenerate / delete), join from `/profile`
- [x] students × levels table, most frequent errors (class + per level), CSV export (Excel-friendly), remove student

## Phase 8 — Quality

- [x] responsive (phones), accessibility (axe AA, light+dark, desktop+phone), performance (Lighthouse 98/99 perf, 100 a11y)
- [x] Playwright e2e (35 tests, CI job), network error handling (sync queue, worker timeout, route error screen), 404

## Phase 9 — Deploy

- [x] Cloudflare Pages (https://sda-quest.pages.dev), Supabase cloud (`eu-central-1`, Free), 7 GitHub secrets, `ALLOWED_ORIGINS` (2026-12-17)
- [x] deploy-supabase (after green CI), keep-alive (writes a heartbeat, Mon+Thu) + encrypted weekly backup workflows; CSP/caching `_headers`
- [x] `DEPLOY.md` complete (step by step) + production verified (DEPLOY.md › Current production setup)
- [ ] later: Google OAuth, custom SMTP (owner)

## Phase 10 — Finish

- [x] HOW-TO-ADD-LEVEL tested (level `numara-x` added following only the guide)
- [x] Definition-of-done checklist walked (all items done except production deploy)
- [x] context files reviewed

## Blockers (need the owner)

1. ~~GitHub repository~~ — done (2026-12-17).
2. ~~Supabase cloud project + secrets~~ — done (2026-12-17).
3. ~~Cloudflare Pages~~ — done (2026-12-17).
4. ~~GitHub OAuth + URL configuration~~ — done (2026-12-17). Open: **Google OAuth** and **custom SMTP** (docs/DEPLOY.md › Later).
