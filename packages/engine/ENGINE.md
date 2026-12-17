# ENGINE.md — execution engine (`@sda/engine`)

## Purpose

Pure-TypeScript interpreter for the C/C++ subset students write. `run(code, level)` returns an immutable step trace (`Snapshot[]`) for the animation and an `EvalResult` comparing the final state with the level. It runs in a Web Worker (browser), Vitest (Node) and Deno (Edge Function `submit`) — so it has **no DOM, no network, no clock, no randomness, no `eval`**.

## Folder structure

```
src/
  index.ts        public API: run(), verdictOf(), re-exports
  types.ts        EngineLevel (ParamSpec, ReturnSpec, expectPtrs), RunOptions + defaults
  structs.ts      StructDef table (singly, doubly) + field aliases (urm, val, info…)
  lexer.ts        tokenize(): tokens with line numbers; drops comments and #lines
  ast.ts          typed AST (Expr, Stmt, FuncDef, Program) + exprText() printer
  parser.ts       recursive-descent parser → Program; syntax/field/"." errors
  check.ts        static checks: entry function, signature, undeclared symbols, break outside loop
  memory.ts       Heap of nodes (sequential ids), NodeSnap view, node limit
  interpreter.ts  tree-walking executor; values, cells, frames, captions, snapshots
  trace.ts        Snapshot / PtrView / IntView types
  evaluate.ts     evaluate(): list walk, cycle/freed/garbage, leaks, return & pointer checks; verdictOf()
  colors.ts       pointerColors(code): name → palette index (shared by editor + stage)
  errors.ts       EngineError, error kinds, Romanian labels for the dashboard
test/             Vitest suites (≈100 tests): prototype scenarios, errors, constructs, returns
```

## Key concepts and types

**Pipeline:** `tokenize → parse → entryFunction → checkSignature → checkProgram → execute → evaluate`. Any `EngineError` thrown before `execute` is a _compile_ error (`steps: []`, `result: null`). Errors during `execute` are _runtime_ errors: an `error` snapshot is appended and evaluation still runs (with `listOk=false`, no leaks).

**EngineLevel** (what a level must provide):

- `list` starting values; `expect` values reachable from the main pointer at the end.
- `params`, in signature order: `{kind:'list', name}` (first one = main list: head/top/front), `{kind:'ptr', name, at: index|'last'|null}` (e.g. queue `rear`), `{kind:'int', name, value}`.
- `returns?`: `{type:'void'}` | `{type:'int', expect}` | `{type:'bool', expect}` | `{type:'ptr', expect: index|null}` (index into the final list).
- `expectPtrs?`: `{ rear: 'last' }` — where extra roots must point at the end.
- `fn?` entry function name when the student writes helpers (default: last function). `struct?`: `'singly'` (default) or `'doubly'`.

**Root pointers.** Every list/ptr param creates a caller-side _root_ cell:

- `Node*& head` → the param _is_ the root (named after the param).
- `Node** head` → root named `*head`; the `Node**` param itself is hidden.
- `Node* head` (by value) → root named `lista` (main) or `<name>_apelant`; the param is a separate local copy, so changes are not visible to the caller — exactly like C.

**Values** (interpreter-internal): `int`, `null`, `ptr(id)`, `garb` (uninitialised pointer), `garbInt`, `ref` (a `Node**` pointing at a variable or a node field), `void`. `0` converts to NULL when stored into pointers or compared with them.

**Snapshot** (one per step, plain JSON, safe to `postMessage`):
`line` (0 = initial), `kind` (`start | stmt | cond | free | error`), Romanian `caption`, `nodes: NodeSnap[]` (`id, data|null, next: id|null|'garbage', prev?, freed`), `head`, `ptrs: {name, to, ref?, root?}[]` (roots first, then visible locals of the current frame), `ints: {name, v|null}[]`, `highlight` (node ids), `ptrError?` (pointer that segfaulted), `fn`, `depth`.

**EvalResult:** `listOk`, `ok`, `values`, `order` (node ids), `leaks` (not freed, unreachable from every root and from a returned pointer), `evalErr` (`cycle | freed_in_list | garbage_next`, with `node` for the callout), `returned`, `returnOk`, `returnMsg`, `ptrIssues`, `finalNodes`, `head`.

**verdictOf(run)** → `{verdict, errorKind, errorLine}` where verdict ∈ `ok | wrong_list | leak | runtime_error | compile_error | eval_error` (wrong return value / wrong extra pointer are `wrong_list` with `errorKind` `wrong_return` / `wrong_pointer`).

**Limits** (`RunOptions`): `maxSteps` 500 (statements + condition checks → `infinite_loop`), `maxNodes` 64 allocations (`memory_limit`), `maxDepth` 64 calls (`stack_overflow`).

## Supported subset

- `struct Node` with aliases — data: `data val info valoare key value inf x`; next: `next urm urmator link leg nxt`; prev (doubly): `prev ant anterior prec precedent`. Type names `Node Nod nod node NodeT`, with or without `struct`.
- Types: `int long short char unsigned bool auto` (+ `const/static`), `Node*`, `Node**`; params may be `&` references. No arrays, no `int*`, no local references, no floats.
- Allocation: `new Node`, `new Node()`, `new Node{v, nxt}` / `new Node(v, nxt)`, `malloc`, `calloc` (with casts and `sizeof`). Free: `delete p;`, `free(p);`.
- Statements: declarations (multiple, `Node *a, *b`), expressions, `if/else`, `while`, `do…while`, `for` (with declaration), `break`, `continue`, `return;`, `return expr;`, blocks. `cout/printf/puts/std::…` lines are skipped with a caption.
- Expressions: `-> . (*p).f * & = += -= *= /= %= ++ -- (pre/post) == != < > <= >= && || ! + - * / % ?:`, casts, `NULL nullptr 0 true false 'c'`.
- Several functions, calls with value / reference / `Node**` params, recursion.

## Errors (kind → when)

Compile: `unknown_char`, `syntax`, `missing_semicolon` (reported on the line that lacks it), `missing_brace`, `unknown_symbol` (undeclared variable/function, also in code that never runs), `unknown_field`, `dot_instead_of_arrow`, `signature` (param count/kind or return type changed), `unsupported`.
Runtime: `segfault` (with `ptr`), `uninit_pointer`, `uninit_value`, `garbage_compare` ("ai uitat să setezi next = NULL?"), `use_after_free`, `double_free`, `infinite_loop`, `stack_overflow`, `memory_limit`, `type_error`, `div_zero`.
Messages are Romanian and quoted with „…”. `ERROR_KIND_LABELS` holds short labels for statistics.

## How to make typical changes

- **Add a struct field (e.g. `prev`):** add a `FieldDef` in `structs.ts` and a `StructDef` using it; `NodeSnap` already carries `prev?`. If a new field name is not `data/next/prev`, extend `NodeSnap` + `Heap.snapshot()`. Evaluation follows `next` for the list and `next`+`prev` for reachability.
- **Add a statement/expression:** add the AST variant in `ast.ts` (+ `exprText`), parse it in `parser.ts`, walk it in `check.ts`, execute it in `interpreter.ts` (`exec`/`ev`), write tests in `test/constructs.test.ts`. TypeScript's exhaustive `switch`es will point at every place to update.
- **Add an error kind:** extend the union in `errors.ts` (+ `COMPILE_KINDS` if compile-time) and `ERROR_KIND_LABELS`; throw `new EngineError(kind, message, line, {ptr, nodes})`; add a test in `test/errors.test.ts`. The DB stores `error_kind` as text, so no migration is needed.
- **Add a new kind of level check:** extend `EngineLevel` in `types.ts`, implement in `evaluate.ts`, map it in `verdictOf`, mirror it in the content zod schema.
- **Change a caption:** captions are built in `interpreter.ts` (`capFor`, `condSnap`, decl/return/free cases). Tests in `prototype.test.ts` pin the prototype wording.

## Known pitfalls

- Keep it deterministic: the server re-runs the code and must reach the same verdict. No `Date`, `Math.random`, `Map` iteration over unordered keys from user input, etc.
- Relative imports must keep the `.ts` extension (Deno). No Node built-ins.
- Do not pop scopes/frames in `finally`: after an error the snapshot must still show the locals (the red segfault tag needs the pointer).
- `pointerColors` is token-based heuristics, not the parser — it must never throw on broken code.
- Node ids are sequential: starting list nodes get 1..n, allocations follow. Tests rely on that.

## Relevant tests

`pnpm test:engine` (all suites), `pnpm coverage` (threshold: lines/statements/functions 85 %, branches 80 %).

- `prototype.test.ts` — the 5 prototype levels, the level-1 demo scenario, by-value head, `Node**`, garbage next, leak, use after free, segfault, syntax error.
- `errors.test.ts` — one test per error kind.
- `constructs.test.ts` — allocation forms, expressions, control flow, `Node**`, helpers, recursion, trace shape.
- `returns.test.ts` — `return expr`, stacks/queues with multiple roots, `evaluate()` edge cases, pointer colours.
