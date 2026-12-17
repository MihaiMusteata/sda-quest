// Tree-walking interpreter. Executes the entry function against a heap built from
// the level's starting list and records a Snapshot after every step.
import type { Expr, FuncDef, Stmt, TypeRef } from './ast.ts';
import { exprText } from './ast.ts';
import { EngineError } from './errors.ts';
import { Heap, type HeapNode, type Link } from './memory.ts';
import type { StructDef } from './structs.ts';
import type { IntView, PtrView, Snapshot, SnapshotKind } from './trace.ts';
import type { EngineLevel, RunOptions } from './types.ts';

// ------------------------------------------------------------------ values
type RefTarget = { k: 'var'; cell: Cell } | { k: 'field'; node: number; field: string };

export type Value =
  | { t: 'int'; v: number }
  | { t: 'null' }
  | { t: 'ptr'; id: number }
  | { t: 'garb' } // uninitialised pointer
  | { t: 'garbInt' } // uninitialised int
  | { t: 'ref'; target: RefTarget } // Node**
  | { t: 'void' };

type CellType = 'int' | 'ptr' | 'pptr';

interface LValue {
  get(): Value;
  set(v: Value): Value;
  /** set when the l-value is a node field */
  node?: HeapNode;
  field?: string;
  /** set when the l-value is a variable */
  cell?: Cell;
}

/** A named variable. Alias cells implement C++ reference parameters. */
interface Cell {
  name: string;
  type: CellType;
  get(): Value;
  set(v: Value): void;
  root?: boolean;
  hidden?: boolean;
  /** for root cells: the level param name it stands for (e.g. "rear") */
  spec?: string;
  /** for alias cells: the underlying l-value */
  alias?: LValue;
}

const varCell = (name: string, type: CellType, val: Value): Cell => {
  let v = val;
  return {
    name,
    type,
    get: () => v,
    set: (x) => {
      v = x;
    },
  };
};

type Completion = null | { k: 'break' } | { k: 'continue' } | { k: 'return'; v: Value };

interface Frame {
  fn: FuncDef;
  scopes: Map<string, Cell>[];
}

export interface RootInfo {
  name: string;
  /** level param name (list/ptr spec name) */
  spec: string;
  main: boolean;
  to: Link;
}

export interface ExecOutcome {
  steps: Snapshot[];
  error: EngineError | null;
  heap: Heap;
  roots: RootInfo[];
  /** value returned by the entry function (undefined = fell off the end / void) */
  returned: Value | undefined;
}

const cellTypeOf = (t: TypeRef): CellType | 'auto' =>
  t.base === 'auto' && t.ptr === 0
    ? 'auto'
    : t.ptr >= 2
      ? 'pptr'
      : t.ptr === 1 || t.base === 'node' || t.base === 'auto'
        ? 'ptr'
        : 'int';

const linkToValue = (l: Link): Value =>
  l === null ? { t: 'null' } : l === 'garbage' ? { t: 'garb' } : { t: 'ptr', id: l };

// ------------------------------------------------------------------ interpreter
export function execute(
  fn: FuncDef,
  funcs: FuncDef[],
  level: EngineLevel,
  struct: StructDef,
  opts: Required<RunOptions>,
): ExecOutcome {
  const heap = new Heap(struct, opts.maxNodes);
  const steps: Snapshot[] = [];
  const funcMap = new Map(funcs.map((f) => [f.name, f]));
  let ticks = 0;
  let allocd: number[] = [];
  let last: { L: LValue; v: Value } | null = null;

  // --- starting list
  const ids = level.list.map((v) => {
    const n = heap.alloc('zero', 0, false);
    n.ints.data = v;
    return n.id;
  });
  ids.forEach((id, i) => {
    const n = heap.get(id);
    n.links.next = i + 1 < ids.length ? ids[i + 1]! : null;
    if ('prev' in n.links) n.links.prev = i > 0 ? ids[i - 1]! : null;
  });
  const nodeAt = (at: number | 'last' | null): Value => {
    if (at === null || !ids.length) return { t: 'null' };
    const id = at === 'last' ? ids[ids.length - 1] : ids[at];
    return id === undefined ? { t: 'null' } : { t: 'ptr', id };
  };

  // --- bind the entry function's parameters to caller-side root pointers
  const roots: Cell[] = [];
  const entryScope = new Map<string, Cell>();
  let firstList = true;
  fn.params.forEach((p, i) => {
    const spec = level.params[i]!;
    if (spec.kind === 'int') {
      entryScope.set(p.name, varCell(p.name, 'int', { t: 'int', v: spec.value }));
      return;
    }
    const init = spec.kind === 'list' ? nodeAt(ids.length ? 0 : null) : nodeAt(spec.at);
    const isMain = spec.kind === 'list' && firstList;
    if (spec.kind === 'list') firstList = false;
    let outer: Cell;
    if (p.type.ptr >= 2) {
      outer = varCell('*' + p.name, 'ptr', init);
      const c = varCell(p.name, 'pptr', { t: 'ref', target: { k: 'var', cell: outer } });
      c.hidden = true;
      entryScope.set(p.name, c);
    } else if (p.type.ref) {
      outer = varCell(p.name, 'ptr', init);
      entryScope.set(p.name, outer);
    } else {
      outer = varCell(isMain ? 'lista' : `${spec.name}_apelant`, 'ptr', init);
      entryScope.set(p.name, varCell(p.name, 'ptr', init));
    }
    outer.root = true;
    outer.spec = spec.name;
    if (isMain) roots.unshift(outer);
    else roots.push(outer);
  });
  const mainRoot = roots[0];
  const frames: Frame[] = [{ fn, scopes: [entryScope] }];
  const frame = () => frames[frames.length - 1]!;

  // ---------------------------------------------------------------- helpers
  const desc = (v: Value): string => {
    switch (v.t) {
      case 'null':
        return 'NULL';
      case 'ptr':
        return `nodul ${heap.label(v.id)}`;
      case 'garb':
        return 'o adresă neinițializată';
      case 'int':
        return String(v.v);
      case 'ref':
        return `adresa lui ${refLabel(v.target)}`;
      default:
        return '?';
    }
  };
  const refLabel = (t: RefTarget) =>
    t.k === 'var' ? t.cell.name : `${heap.label(t.node)}->${t.field}`;

  const lookup = (name: string, line: number): Cell => {
    const f = frame();
    for (let i = f.scopes.length - 1; i >= 0; i--) {
      const c = f.scopes[i]!.get(name);
      if (c) return c;
    }
    throw new EngineError('unknown_symbol', `„${name}” nu este declarat`, line);
  };

  const snap = (
    line: number,
    caption: string,
    kind: SnapshotKind = 'stmt',
    hl: number[] = [],
    ptrError?: string,
  ) => {
    const ptrs: PtrView[] = [];
    const ints: IntView[] = [];
    const seen = new Set<Cell>();
    const add = (c: Cell) => {
      if (c.hidden || seen.has(c)) return;
      seen.add(c);
      const v = c.get();
      if (c.type === 'int') {
        ints.push({ name: c.name, v: v.t === 'int' ? v.v : null });
        return;
      }
      const pv: PtrView = {
        name: c.name,
        to: v.t === 'ptr' ? v.id : v.t === 'garb' ? 'garbage' : v.t === 'ref' ? 'ref' : null,
      };
      if (v.t === 'ref') pv.ref = refLabel(v.target);
      if (c.root) pv.root = true;
      ptrs.push(pv);
    };
    roots.forEach(add);
    for (const scope of frame().scopes) for (const c of scope.values()) add(c);
    const head = mainRoot?.get();
    const s: Snapshot = {
      line,
      kind,
      caption,
      nodes: heap.snapshot(),
      head: head?.t === 'ptr' ? head.id : null,
      ptrs,
      ints,
      highlight: [...new Set(hl)],
      fn: frame().fn.name,
      depth: frames.length - 1,
    };
    if (ptrError !== undefined) s.ptrError = ptrError;
    steps.push(s);
  };

  const tick = (line: number) => {
    if (++ticks > opts.maxSteps) {
      throw new EngineError(
        'infinite_loop',
        `Programul pare blocat într-o buclă infinită (peste ${opts.maxSteps} de pași)`,
        line,
      );
    }
  };

  const nodeOf = (v: Value, e: Expr): HeapNode => {
    const what = exprText(e);
    switch (v.t) {
      case 'null':
        throw new EngineError(
          'segfault',
          `Segmentation fault: ${what} este NULL, deci nu are câmpuri`,
          e.line,
          { ptr: what },
        );
      case 'garb':
        throw new EngineError(
          'uninit_pointer',
          `Pointer neinițializat: ${what} indică spre o adresă la întâmplare`,
          e.line,
          {
            ptr: what,
          },
        );
      case 'ref':
        throw new EngineError('type_error', `${what} este Node**, folosește (*${what})->…`, e.line);
      case 'ptr': {
        const n = heap.get(v.id);
        if (n.freed) {
          throw new EngineError(
            'use_after_free',
            `Use after free: nodul ${heap.label(n.id)} a fost deja eliberat`,
            e.line,
            {
              nodes: [n.id],
            },
          );
        }
        return n;
      }
      default:
        throw new EngineError('type_error', `${what} nu este un pointer la nod`, e.line);
    }
  };

  const garbageCompare = (e: Expr) =>
    new EngineError(
      'garbage_compare',
      `Comparație cu un pointer neinițializat în „${exprText(e)}” — ai uitat să setezi next = NULL?`,
      e.line,
    );

  const truthy = (v: Value, e: Expr): boolean => {
    switch (v.t) {
      case 'garb':
        throw garbageCompare(e);
      case 'garbInt':
        throw new EngineError(
          'uninit_value',
          `„${exprText(e)}” nu are încă o valoare (neinițializat)`,
          e.line,
        );
      case 'int':
        return v.v !== 0;
      case 'void':
        throw new EngineError('type_error', `„${exprText(e)}” nu returnează nimic`, e.line);
      default:
        return v.t !== 'null';
    }
  };

  const num = (v: Value, e: Expr, op: string): number => {
    if (v.t === 'int') return v.v;
    if (v.t === 'garbInt') {
      throw new EngineError(
        'uninit_value',
        `„${exprText(e)}” nu are încă o valoare (neinițializat)`,
        e.line,
      );
    }
    if (v.t === 'ptr' || v.t === 'null' || v.t === 'garb') {
      throw new EngineError(
        'type_error',
        `Operatorul ${op} se folosește doar cu numere, nu cu pointeri`,
        e.line,
      );
    }
    throw new EngineError('type_error', `Operatorul ${op} se folosește doar cu numere`, e.line);
  };

  /** Converts a value to what a cell/field of the given type can hold. */
  const coerce = (type: CellType, v: Value, what: string, line: number): Value => {
    if (type === 'int') {
      if (v.t === 'int' || v.t === 'garbInt') return v;
      if (v.t === 'null') return { t: 'int', v: 0 };
      if (v.t === 'void')
        throw new EngineError('type_error', `Funcția apelată nu returnează nimic`, line);
      throw new EngineError(
        'type_error',
        `Nu poți pune un pointer în „${what}”, care este de tip int`,
        line,
      );
    }
    if (v.t === 'int' && v.v === 0) return { t: 'null' };
    if (v.t === 'void')
      throw new EngineError('type_error', `Funcția apelată nu returnează nimic`, line);
    if (v.t === 'int' || v.t === 'garbInt') {
      throw new EngineError(
        'type_error',
        `Nu poți pune un număr în „${what}”, care este un pointer`,
        line,
      );
    }
    if (type === 'ptr' && v.t === 'ref') {
      throw new EngineError(
        'type_error',
        `„${what}” este Node*, dar primește adresa unui pointer (Node**)`,
        line,
      );
    }
    if (type === 'pptr' && v.t === 'ptr') {
      throw new EngineError(
        'type_error',
        `„${what}” este Node**; folosește &… ca să iei adresa unui pointer`,
        line,
      );
    }
    return v;
  };

  const cellLValue = (c: Cell, line: number): LValue => ({
    get: () => c.get(),
    set: (v) => {
      const x = coerce(c.type, v, c.name, line);
      c.set(x);
      return x;
    },
    cell: c,
  });

  const fieldLValue = (n: HeapNode, field: string, line: number, text: string): LValue => {
    const def = struct.fields.find((f) => f.name === field)!;
    const alive = () => {
      if (n.freed) {
        throw new EngineError(
          'use_after_free',
          `Use after free: nodul ${heap.label(n.id)} a fost deja eliberat`,
          line,
          {
            nodes: [n.id],
          },
        );
      }
    };
    return {
      node: n,
      field,
      get: () => {
        alive();
        if (def.kind === 'int') {
          const d = n.ints[field];
          return d === null || d === undefined ? { t: 'garbInt' } : { t: 'int', v: d };
        }
        return linkToValue(n.links[field] ?? null);
      },
      set: (v) => {
        alive();
        if (def.kind === 'int') {
          if (v.t !== 'int' && v.t !== 'garbInt') {
            throw new EngineError('type_error', `Câmpul ${field} este de tip int`, line);
          }
          n.ints[field] = v.t === 'int' ? v.v : null;
          return v;
        }
        const x = coerce('ptr', v, text, line);
        n.links[field] = x.t === 'ptr' ? x.id : x.t === 'garb' ? 'garbage' : null;
        return x;
      },
    };
  };

  const refLValue = (t: RefTarget, line: number): LValue =>
    t.k === 'var'
      ? cellLValue(t.cell, line)
      : fieldLValue(heap.get(t.node), t.field, line, `${heap.label(t.node)}->${t.field}`);

  const lval = (e: Expr): LValue => {
    switch (e.k) {
      case 'var': {
        const c = lookup(e.name, e.line);
        return c.alias ?? cellLValue(c, e.line);
      }
      case 'field': {
        const n = nodeOf(ev(e.e), e.e);
        return fieldLValue(n, e.f, e.line, exprText(e));
      }
      case 'deref': {
        const v = ev(e.e);
        const what = exprText(e.e);
        if (v.t === 'ref') return refLValue(v.target, e.line);
        if (v.t === 'null') {
          throw new EngineError('segfault', `Segmentation fault: ${what} este NULL`, e.line, {
            ptr: what,
          });
        }
        if (v.t === 'garb') {
          throw new EngineError(
            'uninit_pointer',
            `Pointer neinițializat: ${what} indică spre o adresă la întâmplare`,
            e.line,
            {
              ptr: what,
            },
          );
        }
        throw new EngineError(
          'type_error',
          `Pentru un nod folosește „->” (ex: ${what}->next), nu „*”`,
          e.line,
        );
      }
      default:
        throw new EngineError('type_error', `„${exprText(e)}” nu poate primi o valoare`, e.line);
    }
  };

  const addrOf = (e: Expr): Value => {
    if (e.k === 'var') {
      const c = lookup(e.name, e.line);
      if (c.alias) {
        const a = c.alias;
        if (a.cell) return { t: 'ref', target: { k: 'var', cell: a.cell } };
        if (a.node && a.field)
          return { t: 'ref', target: { k: 'field', node: a.node.id, field: a.field } };
      }
      if (c.type === 'int')
        throw new EngineError('unsupported', 'Pointerii la int nu sunt suportați aici', e.line);
      return { t: 'ref', target: { k: 'var', cell: c } };
    }
    if (e.k === 'field') {
      const n = nodeOf(ev(e.e), e.e);
      const def = struct.fields.find((f) => f.name === e.f)!;
      if (def.kind === 'int')
        throw new EngineError('unsupported', 'Pointerii la int nu sunt suportați aici', e.line);
      return { t: 'ref', target: { k: 'field', node: n.id, field: e.f } };
    }
    if (e.k === 'deref') return ev(e.e);
    throw new EngineError('type_error', `Nu poți lua adresa lui „${exprText(e)}”`, e.line);
  };

  const ptrEq = (a: Value, b: Value, e: Expr): boolean => {
    if (a.t === 'garb' || b.t === 'garb') throw garbageCompare(e);
    if (a.t === 'garbInt' || b.t === 'garbInt') {
      throw new EngineError(
        'uninit_value',
        `Comparație cu o valoare neinițializată în „${exprText(e)}”`,
        e.line,
      );
    }
    const nz = (x: Value): Value => (x.t === 'int' && x.v === 0 ? { t: 'null' } : x);
    const A = a.t === 'int' && b.t === 'int' ? a : nz(a);
    const B = a.t === 'int' && b.t === 'int' ? b : nz(b);
    if (A.t !== B.t) return false;
    if (A.t === 'null') return true;
    if (A.t === 'ptr' && B.t === 'ptr') return A.id === B.id;
    if (A.t === 'int' && B.t === 'int') return A.v === B.v;
    if (A.t === 'ref' && B.t === 'ref') {
      const x = A.target;
      const y = B.target;
      return x.k === 'var' && y.k === 'var'
        ? x.cell === y.cell
        : x.k === 'field' && y.k === 'field' && x.node === y.node && x.field === y.field;
    }
    return false;
  };

  // ---------------------------------------------------------------- expressions
  const ev = (e: Expr): Value => {
    switch (e.k) {
      case 'num':
        return { t: 'int', v: e.v };
      case 'null':
        return { t: 'null' };
      case 'var': {
        const c = lookup(e.name, e.line);
        return c.alias ? c.alias.get() : c.get();
      }
      case 'field':
      case 'deref':
        return lval(e).get();
      case 'addr':
        return addrOf(e.e);
      case 'alloc': {
        const n = heap.alloc(e.mode === 'garbage' ? 'garbage' : 'zero', e.line);
        if (e.mode === 'init') {
          const vals = e.init.map(ev);
          // aggregate init follows declaration order: data, next, prev
          struct.fields.forEach((f, i) => {
            const v = vals[i];
            if (!v) return;
            if (f.kind === 'int') n.ints[f.name] = v.t === 'int' ? v.v : null;
            else {
              const x = coerce('ptr', v, `${f.name}`, e.line);
              n.links[f.name] = x.t === 'ptr' ? x.id : x.t === 'garb' ? 'garbage' : null;
            }
          });
        }
        allocd.push(n.id);
        return { t: 'ptr', id: n.id };
      }
      case 'unary': {
        const v = ev(e.e);
        if (e.op === '!') return { t: 'int', v: truthy(v, e.e) ? 0 : 1 };
        return { t: 'int', v: -num(v, e.e, '-') | 0 };
      }
      case 'bin': {
        if (e.op === '&&')
          return { t: 'int', v: truthy(ev(e.l), e.l) && truthy(ev(e.r), e.r) ? 1 : 0 };
        if (e.op === '||')
          return { t: 'int', v: truthy(ev(e.l), e.l) || truthy(ev(e.r), e.r) ? 1 : 0 };
        const a = ev(e.l);
        const b = ev(e.r);
        if (e.op === '==' || e.op === '!=') {
          const eq = ptrEq(a, b, e);
          return { t: 'int', v: (e.op === '==' ? eq : !eq) ? 1 : 0 };
        }
        const x = num(a, e.l, e.op);
        const y = num(b, e.r, e.op);
        return { t: 'int', v: arith(e.op, x, y, e.line) };
      }
      case 'assign': {
        const L = lval(e.l);
        let v: Value;
        if (e.op === '=') v = ev(e.r);
        else {
          const op = e.op[0] as '+' | '-' | '*' | '/' | '%';
          const cur = L.get();
          if (cur.t !== 'int' && cur.t !== 'garbInt') {
            throw new EngineError(
              'type_error',
              `Aritmetica pe pointeri nu e suportată aici — folosește ${exprText(e.l)} = ${exprText(e.l)}->next`,
              e.line,
            );
          }
          v = { t: 'int', v: arith(op, num(cur, e.l, e.op), num(ev(e.r), e.r, e.op), e.line) };
        }
        const stored = L.set(v);
        last = { L, v: stored };
        return stored;
      }
      case 'incdec': {
        const L = lval(e.e);
        const cur = L.get();
        if (cur.t !== 'int' && cur.t !== 'garbInt') {
          throw new EngineError(
            'type_error',
            `Aritmetica pe pointeri nu e suportată aici — folosește ${exprText(e.e)} = ${exprText(e.e)}->next`,
            e.line,
          );
        }
        const old = num(cur, e.e, e.op);
        const nv: Value = { t: 'int', v: (old + (e.op === '++' ? 1 : -1)) | 0 };
        L.set(nv);
        last = { L, v: nv };
        return e.prefix ? nv : { t: 'int', v: old };
      }
      case 'ternary':
        return truthy(ev(e.c), e.c) ? ev(e.a) : ev(e.b);
      case 'call':
        return call(e);
    }
  };

  const arith = (op: string, x: number, y: number, line: number): number => {
    switch (op) {
      case '<':
        return +(x < y);
      case '>':
        return +(x > y);
      case '<=':
        return +(x <= y);
      case '>=':
        return +(x >= y);
      case '+':
        return (x + y) | 0;
      case '-':
        return (x - y) | 0;
      case '*':
        return Math.imul(x, y);
      case '/':
      case '%':
        if (y === 0) throw new EngineError('div_zero', 'Împărțire la zero', line);
        return op === '/' ? Math.trunc(x / y) | 0 : (x % y) | 0;
    }
    throw new EngineError('unsupported', `Operator nesuportat: ${op}`, line);
  };

  // ---------------------------------------------------------------- calls
  const call = (e: Extract<Expr, { k: 'call' }>): Value => {
    const f = funcMap.get(e.name);
    if (!f) throw new EngineError('unknown_symbol', `Funcția „${e.name}” nu există`, e.line);
    if (frames.length >= opts.maxDepth) {
      throw new EngineError(
        'stack_overflow',
        `Prea multe apeluri una în alta (peste ${opts.maxDepth}) — lipsește cazul de oprire al recursivității?`,
        e.line,
      );
    }
    const scope = new Map<string, Cell>();
    f.params.forEach((p, i) => {
      const arg = e.args[i]!;
      const ct = cellTypeOf(p.type);
      if (p.type.ref) {
        const L = lval(arg);
        const c: Cell = {
          name: p.name,
          type: ct === 'auto' ? 'ptr' : ct,
          get: () => L.get(),
          set: (v) => void L.set(v),
          alias: L,
        };
        scope.set(p.name, c);
      } else {
        const v = ev(arg);
        const type: CellType = ct === 'auto' ? (v.t === 'int' ? 'int' : 'ptr') : ct;
        scope.set(p.name, varCell(p.name, type, coerce(type, v, p.name, arg.line)));
      }
    });
    tick(e.line);
    frames.push({ fn: f, scopes: [scope] });
    snap(f.line, `Se apelează ${e.name}(${e.args.map(exprText).join(', ')}).`, 'stmt');
    let ret: Value = { t: 'void' };
    const c = exec(f.body);
    if (c?.k === 'return') ret = c.v;
    else if (f.ret.base !== 'void' || f.ret.ptr > 0) {
      ret = f.ret.ptr > 0 || f.ret.base === 'node' ? { t: 'garb' } : { t: 'garbInt' };
    }
    frames.pop(); // not in `finally`: an error must leave the callee's frame visible
    allocd = [];
    last = null;
    return ret;
  };

  const convertReturn = (f: FuncDef, v: Value, e: Expr | null, line: number): Value => {
    if (f.ret.base === 'void' && f.ret.ptr === 0) return { t: 'void' };
    if (!e) return f.ret.ptr > 0 ? { t: 'garb' } : { t: 'garbInt' };
    if (f.ret.ptr > 0 || f.ret.base === 'node') return coerce('ptr', v, f.name, line);
    if (f.ret.base === 'bool') return { t: 'int', v: truthy(v, e) ? 1 : 0 };
    return coerce('int', v, f.name, line);
  };

  // ---------------------------------------------------------------- statements
  const capFor = (e: Expr): { cap: string; hl: number[] } => {
    const pre = allocd.length ? 'Se alocă un nod nou în memorie. ' : '';
    const hl = [...allocd];
    if (!last) {
      if (e.k === 'call') return { cap: pre + `S-a terminat apelul ${e.name}(…).`, hl };
      return { cap: pre || 'Instrucțiune executată.', hl };
    }
    const { L, v } = last;
    if (v.t === 'ptr') hl.push(v.id);
    if (L.node) {
      hl.push(L.node.id);
      if (L.field !== 'data') {
        return {
          cap:
            pre +
            `Legătura ${L.field} a nodului ${heap.label(L.node.id)} indică acum spre ${desc(v)}.`,
          hl,
        };
      }
      return {
        cap: pre + `Nodul primește valoarea ${v.t === 'int' ? v.v : '?'} în câmpul data.`,
        hl,
      };
    }
    const name = L.cell?.name ?? exprText(e);
    if (v.t === 'int') return { cap: pre + `${name} = ${v.v}`, hl };
    if (v.t === 'ref') return { cap: pre + `${name} reține adresa lui ${refLabel(v.target)}.`, hl };
    return { cap: pre + `${name} indică acum spre ${desc(v)}.`, hl };
  };

  const condSnap = (line: number, c: Expr | null, val: boolean, loop: boolean) => {
    const text = c ? exprText(c) : 'true';
    const verdict = loop
      ? val
        ? 'adevărată — repetăm'
        : 'falsă — ieșim din buclă'
      : val
        ? 'adevărată'
        : 'falsă';
    snap(line, `Condiția „${text}” este ${verdict}.`, 'cond');
  };

  const loopBody = (body: Stmt): Completion | 'break' => {
    const c = exec(body);
    if (c?.k === 'break') return 'break';
    if (c?.k === 'return') return c;
    return null;
  };

  const exec = (s: Stmt): Completion => {
    switch (s.k) {
      case 'block': {
        // Scopes are popped only on normal completion: after an error the trace
        // must still show the local variables (e.g. the pointer that was NULL).
        const f = frame();
        f.scopes.push(new Map());
        let c: Completion = null;
        for (const x of s.body) {
          c = exec(x);
          if (c) break;
        }
        f.scopes.pop();
        return c;
      }
      case 'empty':
        return null;
      case 'output':
        tick(s.line);
        snap(s.line, 'Afișarea nu se vede în vizualizare — trecem mai departe.');
        return null;
      case 'decl': {
        for (const d of s.vars) {
          tick(s.line);
          allocd = [];
          last = null;
          const declared = cellTypeOf(d.type);
          let val: Value = d.init
            ? ev(d.init)
            : declared === 'int'
              ? { t: 'garbInt' }
              : { t: 'garb' };
          const type: CellType =
            declared !== 'auto'
              ? declared
              : val.t === 'int' || val.t === 'garbInt'
                ? 'int'
                : val.t === 'ref'
                  ? 'pptr'
                  : 'ptr';
          if (declared === 'auto' && !d.init) {
            throw new EngineError(
              'syntax',
              `Variabila auto „${d.name}” trebuie inițializată`,
              d.line,
            );
          }
          val = coerce(type, val, d.name, d.line);
          const c = varCell(d.name, type, val);
          const scope = frame().scopes[frame().scopes.length - 1]!;
          scope.set(d.name, c);
          const pre = allocd.length ? 'Se alocă un nod nou în memorie. ' : '';
          const what = !d.init
            ? `Se declară ${d.name} (neinițializat).`
            : val.t === 'int'
              ? `Se declară ${d.name}, care are valoarea ${val.v}.`
              : val.t === 'ref'
                ? `Se declară ${d.name}, care reține adresa lui ${refLabel(val.target)}.`
                : `Se declară ${d.name}, care indică spre ${desc(val)}.`;
          snap(s.line, pre + what, 'stmt', [...allocd, ...(val.t === 'ptr' ? [val.id] : [])]);
        }
        return null;
      }
      case 'expr': {
        tick(s.line);
        allocd = [];
        last = null;
        ev(s.e);
        const { cap, hl } = capFor(s.e);
        snap(s.line, cap, 'stmt', hl);
        return null;
      }
      case 'if': {
        tick(s.line);
        const c = truthy(ev(s.c), s.c);
        condSnap(s.line, s.c, c, false);
        if (c) return exec(s.then);
        return s.else ? exec(s.else) : null;
      }
      case 'while':
        for (;;) {
          tick(s.line);
          const c = truthy(ev(s.c), s.c);
          condSnap(s.line, s.c, c, true);
          if (!c) return null;
          const r = loopBody(s.body);
          if (r === 'break') return null;
          if (r) return r;
        }
      case 'dowhile':
        for (;;) {
          const r = loopBody(s.body);
          if (r === 'break') return null;
          if (r) return r;
          tick(s.condLine);
          const c = truthy(ev(s.c), s.c);
          condSnap(s.condLine, s.c, c, true);
          if (!c) return null;
        }
      case 'for': {
        const f = frame();
        f.scopes.push(new Map());
        if (s.init) exec(s.init);
        let out: Completion = null;
        for (;;) {
          tick(s.line);
          const c = s.c ? truthy(ev(s.c), s.c) : true;
          condSnap(s.line, s.c, c, true);
          if (!c) break;
          const r = loopBody(s.body);
          if (r === 'break') break;
          if (r) {
            out = r;
            break;
          }
          if (s.step) {
            allocd = [];
            last = null;
            ev(s.step);
            const { cap, hl } = capFor(s.step);
            snap(s.line, cap, 'stmt', hl);
          }
        }
        f.scopes.pop();
        return out;
      }
      case 'return': {
        tick(s.line);
        const f = frame().fn;
        const raw = s.e ? ev(s.e) : { t: 'void' as const };
        const v = convertReturn(f, raw, s.e, s.line);
        const isEntry = frames.length === 1;
        const shown =
          v.t === 'void'
            ? ''
            : f.ret.base === 'bool' && v.t === 'int'
              ? v.v
                ? 'true'
                : 'false'
              : v.t === 'ptr'
                ? `un pointer spre ${desc(v)}`
                : desc(v);
        const cap = isEntry
          ? v.t === 'void'
            ? 'return — funcția se încheie.'
            : `Funcția returnează ${shown}.`
          : v.t === 'void'
            ? `${f.name} se încheie (return).`
            : `${f.name} returnează ${shown}.`;
        snap(s.line, cap, 'stmt', v.t === 'ptr' ? [v.id] : []);
        return { k: 'return', v };
      }
      case 'free': {
        tick(s.line);
        const v = ev(s.e);
        const what = exprText(s.e);
        if (v.t === 'null') {
          snap(s.line, 'Eliberarea lui NULL nu face nimic.');
          return null;
        }
        if (v.t === 'garb') {
          throw new EngineError(
            'uninit_pointer',
            `Nu poți elibera ${what}: pointerul nu este inițializat`,
            s.line,
            { ptr: what },
          );
        }
        if (v.t !== 'ptr') throw new EngineError('type_error', `Nu poți elibera ${what}`, s.line);
        const n = heap.get(v.id);
        if (n.freed) {
          throw new EngineError(
            'double_free',
            `Double free: nodul ${heap.label(n.id)} a fost deja eliberat`,
            s.line,
            {
              nodes: [n.id],
            },
          );
        }
        n.freed = true;
        snap(s.line, `Nodul ${heap.label(n.id)} este eliberat din memorie.`, 'free', [n.id]);
        return null;
      }
      case 'break':
        return { k: 'break' };
      case 'continue':
        return { k: 'continue' };
    }
  };

  // ---------------------------------------------------------------- run
  snap(0, 'Starea inițială a listei.', 'start');
  let error: EngineError | null = null;
  let returned: Value | undefined;
  try {
    const c = exec(fn.body);
    if (c?.k === 'return') returned = c.v;
  } catch (x) {
    if (!(x instanceof EngineError)) throw x;
    error = x;
    snap(x.line, x.message, 'error', x.nodes, x.ptr);
  }
  if (returned?.t === 'void') returned = undefined;

  const linkOf = (v: Value): Link => (v.t === 'ptr' ? v.id : v.t === 'garb' ? 'garbage' : null);
  return {
    steps,
    error,
    heap,
    roots: roots.map((r, i) => ({
      name: r.name,
      spec: r.spec ?? r.name,
      main: i === 0,
      to: linkOf(r.get()),
    })),
    returned,
  };
}
