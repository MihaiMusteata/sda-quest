// Public API of @sda/engine.
import { checkProgram, checkSignature, entryFunction } from './check.ts';
import { EngineError, type EngineErrorInfo } from './errors.ts';
import { evaluate, type EvalResult, type ReturnedView } from './evaluate.ts';
import { execute, type Value } from './interpreter.ts';
import { parse } from './parser.ts';
import { STRUCTS } from './structs.ts';
import type { Snapshot } from './trace.ts';
import { DEFAULT_OPTIONS, type EngineLevel, type RunOptions } from './types.ts';

export const ENGINE_VERSION = '1.0.0';

export interface RunResult {
  /** one Snapshot per executed step; empty on compile errors */
  steps: Snapshot[];
  /** compile or runtime error, if any */
  error: EngineErrorInfo | null;
  /** evaluation of the final state; null on compile errors */
  result: EvalResult | null;
  /** name of the function that was run */
  fn: string | null;
}

/**
 * Compiles and runs `code` against `level`. Deterministic: the same input always
 * produces the same output (the server re-runs it to award XP).
 */
export function run(code: string, level: EngineLevel, options: RunOptions = {}): RunResult {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const struct = STRUCTS[level.struct ?? 'singly'];
  let fnName: string | null = null;
  try {
    const prog = parse(code, struct);
    const fn = entryFunction(prog, level);
    fnName = fn.name;
    checkSignature(fn, level);
    checkProgram(prog);
    const out = execute(fn, prog.funcs, level, struct, opts);
    const error = out.error ? out.error.toInfo() : null;
    const result = evaluate({
      level,
      nodes: out.heap.snapshot(),
      roots: out.roots,
      returned: viewReturned(out.returned, level),
      error,
    });
    return { steps: out.steps, error, result, fn: fnName };
  } catch (e) {
    if (e instanceof EngineError) return { steps: [], error: e.toInfo(), result: null, fn: fnName };
    throw e;
  }
}

function viewReturned(v: Value | undefined, level: EngineLevel): ReturnedView | null {
  if (!v) return null;
  const t = level.returns?.type;
  if (v.t === 'ptr') return { t: 'ptr', to: v.id };
  if (v.t === 'null')
    return t === 'int'
      ? { t: 'int', v: 0 }
      : t === 'bool'
        ? { t: 'bool', v: false }
        : { t: 'ptr', to: null };
  if (v.t === 'garb') return { t: 'ptr', to: 'garbage' };
  if (v.t === 'int') return t === 'bool' ? { t: 'bool', v: v.v !== 0 } : { t: 'int', v: v.v };
  if (v.t === 'garbInt') return { t: 'int', v: null };
  return null;
}

export { verdictOf, evaluate } from './evaluate.ts';
export type {
  EvalResult,
  EvalIssue,
  PtrIssue,
  ReturnedView,
  Verdict,
  VerdictInfo,
} from './evaluate.ts';
export { EngineError, ERROR_KIND_LABELS, isCompileKind } from './errors.ts';
export type {
  EngineErrorInfo,
  ErrorKind,
  CompileErrorKind,
  RuntimeErrorKind,
  EvalErrorKind,
} from './errors.ts';
export type { Snapshot, SnapshotKind, PtrView, IntView } from './trace.ts';
export type { NodeSnap, Link } from './memory.ts';
export type { EngineLevel, ParamSpec, ReturnSpec, RunOptions } from './types.ts';
export { STRUCTS, NODE_TYPE_NAMES } from './structs.ts';
export type { StructDef, StructId, FieldDef } from './structs.ts';
export { tokenize } from './lexer.ts';
export type { Token } from './lexer.ts';
export { parse } from './parser.ts';
export { exprText } from './ast.ts';
export { pointerColors } from './colors.ts';

/** The board before anything runs: starting list, root pointers named after the params. */
export function initialSnapshot(level: EngineLevel): Snapshot {
  const ids = level.list.map((_, i) => i + 1);
  const nodes = level.list.map((v, i) => {
    const n: Snapshot['nodes'][number] = {
      id: i + 1,
      data: v,
      next: ids[i + 1] ?? null,
      freed: false,
    };
    if (level.struct === 'doubly') n.prev = i > 0 ? i : null;
    return n;
  });
  const at = (a: number | 'last' | null) =>
    a === null || !ids.length ? null : a === 'last' ? ids[ids.length - 1]! : (ids[a] ?? null);
  const ptrs: Snapshot['ptrs'] = [];
  const ints: Snapshot['ints'] = [];
  for (const p of level.params) {
    if (p.kind === 'int') ints.push({ name: p.name, v: p.value });
    else ptrs.push({ name: p.name, to: p.kind === 'list' ? at(0) : at(p.at), root: true });
  }
  return {
    line: 0,
    kind: 'start',
    caption: 'Starea inițială a listei.',
    nodes,
    head: ids[0] ?? null,
    ptrs,
    ints,
    highlight: [],
    fn: level.fn ?? '',
    depth: 0,
  };
}
