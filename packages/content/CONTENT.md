# CONTENT.md — modules and levels (`@sda/content`)

## Purpose

All course content as typed TypeScript data, versioned in Git and reviewed like code. The same content is imported by the web app (level screen, map) and by the Edge Function `submit` (server-side verification), so a level is defined exactly once.

## Folder structure

```
src/
  index.ts                 registry: MODULES, getLevel, getLevelByKey, nextLevel, levelKey, visualizerOf, maxStars
  types.ts                 Level, Module, ExtraCase, defineLevel/defineModule, DIFFICULTY_LABEL
  schema.ts                zod schema (tests/CI only; imported as '@sda/content/schema')
  runLevel.ts              runLevel(code, level): main case + hidden cases → ok / failedCase / verdict
  markdown.ts              restricted Markdown → tokens (parseInline, parseBlocks, toPlain)
  modules/
    liste-simple/          module 1: 10 levels, one file per level + index.ts (order)
    stive-cozi/            module 2: 5 levels (push, pop, peek → 'stack'; enqueue, dequeue → 'queue')
    soon.ts                modules 3–7 shown as "în curând"
test/
  levels.test.ts           CI gate: schema + ref ok + starter not ok + demoWrong not ok, for every level
  registry.test.ts         registry helpers, hidden cases, markdown, schema rules
```

## Key concepts and types

**Level** fields (see `types.ts` for docs on each):
`id` (slug), `moduleId`, `title` (≤ 40 chars), `difficulty` (`usor | mediu | boss`), `xp` (multiple of 10), `text` (restricted Markdown), `params` (first must be `{kind:'list'}`; then `ptr` / `int`), `list`, `expect`, optional `returns`, `expectPtrs`, `starter`, `ref`, `hints[]` (2–5, vague → concrete), optional `demoWrong`, `boss` (true iff difficulty is boss), `fn`, `struct`, `visualizer`, `cases`.

**Hidden cases (`cases`)**: extra inputs (`list`, `args` overriding int params, `expect`, `returnExpect`) that the solution must also pass. Only the main case is animated. `runLevel` runs them only after the main case is correct and reports the first failure with a Romanian message (`failedCase.message`). Use them for empty lists, single-node lists, "x not found", "x in the head" — and to stop constant-answer cheats.

**Level key**: `"<moduleId>/<levelId>"` — used in URLs (`/learn/:moduleId/:levelId`), `localStorage`, and the `level_id` column in the database. **Never rename a published level id**: progress is stored under it.

**Restricted Markdown**: `**bold**`, `` `code` ``, blank line = paragraph. No HTML (the schema rejects it); the web renders tokens as React elements, never `innerHTML`.

**Visualizer kinds**: `linked-list` (module 1), `stack` (vertical, `top` on top), `queue` (horizontal with `front`/`rear`). The web resolves them through its visualizer registry (`web/src/stage/registry.ts`).

**XP / stars** are computed from `xp` by the rules in `supabase/BACKEND.md` (3★ first try without hints, 2★ ≤ 3 attempts, else 1★; solution shown → max 1★; XP = `xp × newStars / 3`, only for additional stars).

## How to make typical changes

- **Add a level:** follow `docs/HOW-TO-ADD-LEVEL.md` (copy a level file, edit, add it to the module's `index.ts`, run `pnpm test:content`).
- **Reorder levels:** change the order in the module's `index.ts`. Ids stay the same, so progress is kept.
- **Make a "soon" module available:** create `modules/<id>/` with levels and an `index.ts` (`status: 'available'`), import it in `src/index.ts` before `...SOON`, remove it from `soon.ts`. If it needs a new visualizer, add it to `VisualizerKind` (types + schema) and to the web registry. If it needs a new node layout (e.g. doubly linked), add a `StructDef` in the engine and set `struct` on the levels.
- **Add a field to Level:** add it to `types.ts` **and** `schema.ts` (the `_LevelMatches` type assertion fails the typecheck if they disagree); if the engine needs it, pass it in `toEngineLevel`.

## Known pitfalls

- `list` holds at most 8 nodes and runs should stay under ~200 steps, so the stage stays readable (a test enforces this).
- `starter` must **compile** (the test fails otherwise): keep the exact signature and, for non-void functions, a dummy `return 0;` / `return false;`.
- A starter that already solves the level (e.g. `return 0;` when the answer is 0) fails the test — choose a main case where the dummy is wrong.
- Use correct Romanian diacritics with comma below: ș ț (not ş ţ).
- The Edge Function bundles this package: no Node/browser APIs here, no zod outside `schema.ts`.

## Relevant tests

`pnpm test:content` — runs in CI as a separate step; a level that fails cannot be merged.
