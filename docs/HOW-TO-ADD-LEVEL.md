# How to add a level

This guide is for the course teacher. You do not need to know React or the database: a level is one TypeScript file with data. After you push it, the site is rebuilt and deployed automatically.

## 0. One-time setup

1. Install [Node.js 24](https://nodejs.org) and then pnpm: `npm install -g pnpm`.
2. Clone the repository and run `pnpm install` in its folder.
3. To see your level in the browser while you work: `pnpm dev` and open http://localhost:5173.

## 1. Copy an existing level

Levels live in `packages/content/src/modules/<module>/`, one file per level. Pick the level most similar to yours and copy it with the next number. Example for module 1:

```bash
cp packages/content/src/modules/liste-simple/06-insereaza-dupa.ts \
   packages/content/src/modules/liste-simple/11-numara-x.ts
```

## 2. Fill in the fields

Open the new file and change every field:

| Field        | What to write                                                                                                                                                                                                                       | Example                                                            |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `id`         | short unique name, lowercase, dashes; **never change it after publishing** (students' progress is stored under it)                                                                                                                  | `'numara-x'`                                                       |
| `moduleId`   | the folder name (leave as is)                                                                                                                                                                                                       | `'liste-simple'`                                                   |
| `title`      | title on the card (max 40 characters)                                                                                                                                                                                               | `'Numără aparițiile lui x'`                                        |
| `difficulty` | `'usor'`, `'mediu'` or `'boss'` (boss also needs `boss: true`)                                                                                                                                                                      | `'mediu'`                                                          |
| `xp`         | multiple of 10; usual: 40–60 easy, 60–100 medium, 120 boss                                                                                                                                                                          | `60`                                                               |
| `text`       | the task. Use `**bold**` and `` `cod` ``; an empty line starts a new paragraph                                                                                                                                                      | `'Returnează de câte ori apare **x = 5** în listă.'`               |
| `list`       | starting list (max 8 values)                                                                                                                                                                                                        | `[5, 2, 5, 8]`                                                     |
| `params`     | the function's parameters, **in order**. First is always the list: `{ kind: 'list', name: 'head' }`. Numbers: `{ kind: 'int', name: 'x', value: 5 }`                                                                                |                                                                    |
| `expect`     | the list at the end (same as `list` if the function must not change it)                                                                                                                                                             | `[5, 2, 5, 8]`                                                     |
| `returns`    | only if the function returns something: `{ type: 'int', expect: 2 }`, `{ type: 'bool', expect: true }`, or `{ type: 'ptr', expect: 1 }` (pointer to the node at position 1, counting from 0; `null` for NULL)                       | `{ type: 'int', expect: 2 }`                                       |
| `starter`    | the code students start with: the signature, a comment, and for non-void functions a `return 0;` / `return false;`                                                                                                                  |                                                                    |
| `ref`        | your correct solution (it is also the "Vezi demonstrația" animation)                                                                                                                                                                |                                                                    |
| `hints`      | 2–5 hints, from vague to concrete                                                                                                                                                                                                   |                                                                    |
| `cases`      | optional extra checks that are not animated: empty list, x missing, etc. Each has `note` (Romanian, e.g. `'o listă goală'`), `list`, `expect`, optionally `args: { x: 4 }` and, when the function returns something, `returnExpect` | `{ note: 'o listă goală', list: [], expect: [], returnExpect: 0 }` |

Delete optional fields you do not need (`demoWrong`, `cases`, `returns`).

## 3. Add it to the module

Open the module's `index.ts` in the same folder, import your file and add it to `levels` where it should appear on the map:

```ts
import l11 from './11-numara-x.ts';
// …
levels: [l01, l02, l03, l04, l05, l06, l07, l08, l09, l10, l11],
```

## 4. Check it

```bash
pnpm test:content
```

This checks, for every level, that:

- all fields are valid (you get a message in Romanian if not);
- your `ref` solution is correct on the main case **and** on every `cases` entry;
- the `starter` compiles but is not already a correct solution.

If something fails, the message names the level and the reason (for example `ref is not correct: Funcția a returnat 1, dar trebuia 2.`). Fix and run again. Optionally run `pnpm dev` and open your level to watch the demo.

## 5. Publish

```bash
git checkout -b level/numara-x
git add packages/content
git commit -m "feat(content): add level 'Numără aparițiile lui x'"
git push -u origin level/numara-x
```

Open a pull request on GitHub. CI runs the same checks; Cloudflare Pages posts a preview link where you can try the level. Merge it, and the production site updates automatically within a few minutes. Server-side verification picks up the new level on the same deploy.

## Tips

- If the function returns something (`returns` is set), every entry in `cases` needs `returnExpect` — the check tells you if one is missing.
- Put a boss level last in the module: order in `index.ts` is the order on the map; ids (and students' progress) do not change when you reorder.

- Keep lists short (3–5 nodes): the animation is easier to follow.
- Hints: first say _what_ to think about, last say almost _how_.
- Use `cases` for the classic traps: empty list, single node, value not found, value in the first node.
- To change a mascot message, edit `web/src/mascot/messages.ts` (no level change needed).

---

_Guide tested on 2026-12-17 by adding `11-numara-x.ts` (Numără aparițiile lui x) following only these steps; `pnpm test:content` passed on the first run._
