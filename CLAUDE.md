# SDA Quest

## 1. What this is

SDA Quest is a gamified web platform for university students taking **Data Structures and Algorithms** (Romanian: _Structuri de Date și Algoritmi_, SDA). Students write a C/C++ function, run it, and watch an animation of what _their_ code does to the data structure; mistakes are marked in red on top of the expected result (style inspired by _Learn Git Branching_). Levels, stars, XP, day streaks and a programmer-rabbit mascot keep it motivating; teachers get classes and error statistics.
Audience: students aged 18–25 and their teachers; all UI text is Romanian.
Repository: https://github.com/MihaiMusteata/sda-quest (public).
Hard constraint: **deploy and maintenance cost is 0** — static SPA on Cloudflare Pages, Supabase Free, GitHub Actions. No servers of our own.

## 2. Context map

**Read only the files relevant to your task; do not load all of them.**

| File                            | What you find in it                                                                                        | Read it when…                                                   |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `packages/engine/ENGINE.md`     | AST, supported C/C++ subset, memory model, Snapshot format, error list, evaluation, how to add a construct | you change the interpreter, add an error type or a struct field |
| `packages/content/CONTENT.md`   | level/module schema (zod), module list, the ref/starter test, visualizer kinds                             | you add or edit levels or modules                               |
| `web/WEB.md`                    | frontend structure, routes, state, worker, stage/visualizer registry, editor, progress store               | you touch anything in `web/`                                    |
| `supabase/BACKEND.md`           | DB schema, RLS policies, Edge Function `submit`, auth providers, rate limiting                             | you change tables, policies, the submit flow or auth            |
| `scripts/SCRIPTS.md`            | utility scripts (mascot extraction, engine vendoring for Deno)                                             | you run or add a script                                         |
| `.github/CI.md`                 | CI pipeline, deploy, keep-alive and backup cron workflows, required secrets                                | you change CI/CD or a workflow fails                            |
| `docs/DESIGN.md`                | design tokens, components, stage visual rules, mascot, motion                                              | you change how something looks                                  |
| `docs/DEPLOY.md`                | setup from scratch, verified free-tier limits (dated), what to do when exceeded                            | you deploy, add a service or hit a limit                        |
| `docs/DECISIONS.md`             | ADRs: why things are the way they are                                                                      | you are about to make (or undo) an important choice             |
| `docs/PLAN.md`                  | phased build plan with checkboxes and owner blockers                                                       | you want to know what is done / next                            |
| `docs/HOW-TO-ADD-LEVEL.md`      | step-by-step guide for teachers to add a level                                                             | you add a level (follow it literally)                           |
| `docs/reference/prototype.html` | the original single-file prototype: source of truth for UI and behaviour                                   | you need to check how something should look/behave              |

## 3. Architecture in brief

```
 Student types code (CodeMirror)
        │ Run (Ctrl+Enter)
        ▼
 web/src/worker/engine.worker.ts ──► packages/engine  run(code, level)
        │                               lexer → parser(AST) → interpreter → trace[Snapshot] → evaluate
        ▼
 RunResult { steps[], error?, result }
        │
        ▼
 Stage (visualizer registry: "linked-list" | "stack" | "queue")  ◄── Timeline / Explanation / VarChips
        │ end of animation: finale overlap + result card
        ▼
 submit(levelId, code, hintsUsed, solutionShown)
        │ HTTPS (Supabase JWT)
        ▼
 Edge Function supabase/functions/submit ──► same packages/engine + packages/content
        │ verdict, stars, XP, streak (service role)
        ▼
 Postgres: attempts, progress, user_stats  (RLS: clients can only read)
```

Guests keep progress in `localStorage`; on sign-in it is re-verified by the server and imported.

## 4. Commands

```bash
pnpm install                 # install everything (Node ≥ 22.12, pnpm 10)
pnpm dev                     # web dev server (http://localhost:5173)
pnpm test                    # all Vitest projects (engine, content, web)
pnpm test:engine             # engine only
pnpm test:content            # content: schema + every level's ref passes / starter fails
pnpm coverage                # engine coverage (threshold 85 %)
pnpm lint && pnpm typecheck  # ESLint + tsc in every package
pnpm build                   # production build → web/dist
pnpm e2e                     # Playwright against the built app
pnpm mascot                  # re-extract mascot images from the prototype
supabase start               # local Supabase (Docker) — see supabase/BACKEND.md
supabase db reset            # re-apply all migrations + seed locally
supabase functions serve     # run Edge Functions locally
```

Deploy is automatic: push to `main` → Cloudflare Pages build; GitHub Actions apply migrations and deploy functions (see `.github/CI.md`).

## 5. Conventions

- **Language:** UI text in Romanian with correct diacritics (ș ț with comma below). Code, identifiers, comments, commits and context files in English.
- **Style:** Prettier (single quotes, width 100), ESLint flat config, strict TS (`noUncheckedIndexedAccess`). Relative imports carry the `.ts`/`.tsx` extension (needed by Deno).
- **Commits:** Conventional Commits (`feat(engine): …`, `fix(web): …`, `docs: …`, `chore(ci): …`).
- **Mascot texts:** only in `web/src/mascot/messages.ts`.
- **File naming:** React components `PascalCase.tsx` with a sibling `PascalCase.module.css`; everything else `camelCase.ts`; tests `*.test.ts(x)` in each package's `test/` folder.
- **No heavy dependencies** without an ADR.

## 6. Rules for agents

- Never write `progress` or `user_stats` from the client; only the `submit` Edge Function (service role) does.
- Every new level must pass `pnpm test:content` (ref → ok, starter → not ok).
- The engine stays pure: no DOM, no network, no `eval`, no `Date.now()`/`Math.random()` in the trace — the server re-runs it and must get the same result.
- **Any change that makes a context file untrue updates that file in the same commit.**
- New important decisions go into `docs/DECISIONS.md`.
- Tick boxes in `docs/PLAN.md` as phases progress; record owner-only blockers there.
- Never add `Co-Authored-By`, `Generated with Claude Code`, `Claude-Session` or any similar AI-attribution trailer or line to commit messages, PR descriptions or code. Commits are authored by the repository owner only.

## 7. Current status

- Phase 1 (foundation) done: workspace, tooling, tokens, mascot assets, docs skeletons, CI.
- Phase 2 (engine) done: `packages/engine`, ~100 tests, 93 % line coverage.
- Phase 3 (content) done: 10 + 5 levels, modules 3–7 "în curând", ref/starter CI gate, hidden cases.
- Phases 4–5 done: level screen matching the prototype, stack visualizer, map, guest progress/streak/drafts.
- Phase 6 (backend) done: migrations + RLS + explicit table grants (pgTAP), `submit` Edge Function, auth pages, sync queue, guest import.
- Phase 7 (teacher dashboard) done: `/teacher`, `/teacher/class/:id`, CSV export.
- Phase 8 (quality) done: 35 Playwright e2e incl. axe, Lighthouse ≥ 98 perf / 100 a11y.
- Phase 9 (deploy) done 2026-12-17: live at https://sda-quest.pages.dev (Cloudflare Pages) + Supabase `jgzhcndhytnklpcsuwpy` (eu-central-1, Free). Deploy Supabase runs after green CI on `main`; keep-alive and backup verified; production checks recorded in `docs/DEPLOY.md` › Current production setup. Auth: Email + GitHub; owner account promoted to teacher.
- Later (owner): Google OAuth, custom SMTP (see `docs/DEPLOY.md` › Later).
- Phase 10: HOW-TO-ADD-LEVEL verified by adding `numara-x`; checklist walked.
- Known limitations: the C subset has no arrays, no `int*`, no floats, no local references (see `ENGINE.md`); `hintsUsed`/`solutionShown` are client-reported (solution correctness is always server-verified); built-in Supabase mailer is rate-limited (use GitHub sign-in until custom SMTP is set up).

## 8. History

- The idea comes from a university teacher of the SDA course. The platform must allow **adding modules gradually**, following the course topics.
- The first module is **Singly linked lists** (_Liste simplu înlănțuite_). Example task: "You have the list 3 → 5 → 8, add a new node at the beginning". The text comes with a visualization. When the student runs the code, the animation shows what _their_ code does. If they actually wrote an insert-at-end, the node travels to the end; when the result overlaps the desired one, the mistake is marked in red on the graphic.
- Decision: **code runs in the browser** (a custom interpreter for a C/C++ subset, written in TypeScript), not a server-side compiler. Reasons: zero cost, instant response and access to every execution step, which the animation needs. To prevent cheating on XP, the same engine also runs **on the server** when a solution is submitted.
- Hosting alternatives were discussed: Vercel Hobby, which is non-commercial only, and Oracle Cloud Always Free, which cut its ARM limits in 2026 to 2 OCPU / 12 GB. They are not needed, because the chosen architecture has no servers of its own.
- The design went through several iterations. Final direction:
  - clean, product-like UI with visible but mature gamification, for students aged 18–25;
  - no "AI slop" look: no gradients, no excessive glow, no emoji icons;
  - rounded font **Nunito** for the UI and **JetBrains Mono** for code;
  - light and dark themes with a toggle;
  - the mascot is a **programmer rabbit** (dark hoodie with "{ }", headphones, glasses) with 6 poses that react to what the student does.
