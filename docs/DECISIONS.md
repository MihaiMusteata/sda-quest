# Architecture decisions

Short ADRs. Newest at the bottom. Format: context · decision · alternatives · consequences.

## ADR-001 — Code runs in a custom interpreter, in the browser and on the server

- **Context:** students need an instant, step-by-step animation of what their C/C++ does to a list; cost must be 0.
- **Decision:** a TypeScript interpreter for a C/C++ subset (`packages/engine`), no DOM, deterministic. It runs in a Web Worker in the browser and again in the Supabase Edge Function `submit` to award XP.
- **Alternatives:** a server-side compiler (Judge0, Piston) — costs money, slow, no per-statement trace; WebAssembly clang — huge download, still no trace.
- **Consequences:** only a subset of C/C++ is supported; the subset is documented in `ENGINE.md`. The engine must stay pure and deterministic so both runs agree.

## ADR-002 — Static SPA on Cloudflare Pages + Supabase Free

- **Context:** zero cost, no servers to administer, commercial use must be allowed.
- **Decision:** Vite SPA on Cloudflare Pages (Free); Supabase Free for Auth, Postgres (RLS) and one Edge Function.
- **Alternatives:** Vercel Hobby (non-commercial only), Netlify Free (fine, kept as fallback), Oracle Cloud Always Free (a VM to administer).
- **Consequences:** Supabase Free pauses after 7 days of inactivity → keep-alive workflow. No PITR backups → encrypted weekly `pg_dump` as GitHub artifact.

## ADR-003 — React 19 instead of React 18

- **Context:** the brief lists React 18. In December 2026 React 19 is the maintained major and React Router 7 / Testing Library target it.
- **Decision:** use React 19. No React-19-only API is required by the design, so a downgrade stays possible.
- **Alternatives:** pin React 18 — older, fewer security fixes.
- **Consequences:** none for the design; noted here because it deviates from the brief.

## ADR-004 — TypeScript 6.0, not 7

- **Context:** TypeScript 7 (native port) is out, but `typescript-eslint` supports `<6.1`.
- **Decision:** pin `typescript ~6.0`. Revisit when typescript-eslint supports 7 (Dependabot will propose it).
- **Consequences:** none for runtime.

## ADR-005 — Engine/content source shared as TypeScript, no build step

- **Context:** the same engine must run under Vite (browser), Vitest (Node) and Deno (Edge Function).
- **Decision:** packages export `src/index.ts` directly; all relative imports use explicit `.ts` extensions so Deno can load them. No Node-only APIs.
- **Consequences:** the Edge Function bundles the packages via relative imports (see `BACKEND.md`).

## ADR-006 — Self-hosted fonts

- **Context:** the prototype loads Nunito and JetBrains Mono from Google Fonts.
- **Decision:** use `@fontsource-variable/*` packages bundled by Vite.
- **Alternatives:** Google Fonts CDN — extra origin, privacy (GDPR) concerns for an EU university.
- **Consequences:** ~80 KB of woff2 served from our own origin, cached by Cloudflare.

## ADR-007 — Encrypted database backups

- **Context:** the weekly `pg_dump` is stored as a GitHub Actions artifact. On a public repository any signed-in GitHub user can download artifacts, and the dump contains student emails.
- **Decision:** encrypt the dump with `gpg --symmetric` (AES256) using the `BACKUP_PASSPHRASE` secret before upload. Retention 90 days (the public-repo maximum).
- **Alternatives:** keep the repo private (2,000 free Actions minutes/month, 500 MB artifact storage — enough, but the encryption is still good hygiene).
- **Consequences:** restoring needs the passphrase; documented in `DEPLOY.md`.

## ADR-008 — Hidden extra test cases per level

- **Context:** a level has one animated case. "Find x → true" can be passed with `return true;`, and many solutions crash only on the empty list.
- **Decision:** levels may declare `cases` (extra inputs + expected results). `runLevel` (content package) runs them after the main case passes; the server uses the same function. The animation still shows only the main case; a failed hidden case is explained in the result card.
- **Alternatives:** several animated cases (confusing UI); no extra cases (easy cheating).
- **Consequences:** level authors should add cases for edge conditions; the content test checks that `ref` passes all of them.

## ADR-009 — Content is TypeScript, validated by zod only in CI

- **Context:** levels must be typed, reviewable, and shared by the browser and the Deno Edge Function.
- **Decision:** level files call `defineLevel()` (typed identity); the zod schema lives in `schema.ts` and is used by tests. A type-level assertion keeps the TS types and the schema in sync.
- **Consequences:** no zod in the browser bundle or the function; invalid content is caught by `pnpm test:content` in CI.

## ADR-010 — Vendoring the engine into the Edge Function

- **Context:** the Supabase Edge runtime (local and deploy bundler) only includes files under `supabase/`; the engine and content live in `packages/`.
- **Decision:** `scripts/vendor-functions.mjs` copies both packages into `supabase/functions/_shared/vendor/` (gitignored) before serve/deploy; bare `@sda/engine` imports are rewritten to relative paths.
- **Alternatives:** publish packages to npm/JSR (release overhead); symlinks (not followed by the bundler); duplicating code (drift).
- **Consequences:** one source of truth; CI must run the vendor step before `supabase functions deploy`.

## ADR-011 — Atomic awarding in SQL, rules in TypeScript

- **Context:** concurrent submissions must not double-count XP; stars depend on the attempt number.
- **Decision:** `log_attempt` (advisory lock) returns the attempt number; stars are computed in TS (`starsFor`); `award()` applies XP/stars/streak under row locks. The tiny XP and streak formulas are mirrored in SQL and pinned by tests on both sides.
- **Consequences:** changing a rule means editing `rules.ts` and `award()` together (documented in BACKEND.md).

## ADR-012 — JWT verified inside `submit`

- **Context:** new Supabase projects use asymmetric JWT signing keys; the gateway `verify_jwt` flag is the legacy path.
- **Decision:** `verify_jwt = false` for `submit`; the function calls `auth.getUser(token)` and rejects missing/invalid tokens with 401.
- **Consequences:** works with both legacy and new keys; unauthenticated calls never reach the database.

## ADR-013 — Small colour changes for WCAG AA

- **Context:** the brief requires AA contrast; axe found prototype colours below 4.5:1 in light mode (cyan text on its tint 3.0, white on the run button 3.5, editor gutter 2.6, orange/teal pointer tags with white text 3.5/4.2, locked map modules dimmed with opacity).
- **Decision:** darken only the failing light-mode values (`--cy`, `--ok`, `--bad`, `--warn`, `--p1`, `--p4`), lighten the editor gutter/comment greys, darken the run button green, and replace the opacity on locked modules with a dashed border + muted title. Dark mode is unchanged. Exact values are listed at the top of `tokens.css`.
- **Alternatives:** keep prototype colours (fails the definition of done); bigger palette rework (drifts from the design).
- **Consequences:** visually nearly identical; axe runs in CI on 5 pages × 2 themes × 2 viewports.
