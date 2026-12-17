// Final evaluation: compares the end state with the level's expectations.
// Pure function over plain data so it can be unit-tested on its own.
import type { EngineErrorInfo, EvalErrorKind, ErrorKind } from './errors.ts';
import type { Link, NodeSnap } from './memory.ts';
import type { EngineLevel } from './types.ts';

export interface EvalIssue {
  kind: EvalErrorKind;
  msg: string;
  /** node id to anchor the callout to */
  node: number | null;
}

export type ReturnedView =
  { t: 'int'; v: number | null } | { t: 'bool'; v: boolean } | { t: 'ptr'; to: Link };

export interface PtrIssue {
  name: string;
  msg: string;
}

export interface EvalResult {
  /** list reachable from the main pointer equals `expect` (and no eval error) */
  listOk: boolean;
  /** everything is correct: list, return value, extra pointers, no leaks */
  ok: boolean;
  /** values of the reachable list (null = uninitialised data) */
  values: (number | null)[];
  /** node ids of the reachable list, in order */
  order: number[];
  /** allocated, not freed, unreachable from any root */
  leaks: number[];
  evalErr: EvalIssue | null;
  returned: ReturnedView | null;
  returnOk: boolean;
  returnMsg: string | null;
  ptrIssues: PtrIssue[];
  finalNodes: NodeSnap[];
  head: number | null;
}

export interface EvaluateInput {
  level: EngineLevel;
  nodes: NodeSnap[];
  roots: { name: string; spec: string; main: boolean; to: Link }[];
  returned: ReturnedView | null;
  error: EngineErrorInfo | null;
}

export function evaluate(inp: EvaluateInput): EvalResult {
  const { level, nodes, roots, returned, error } = inp;
  const by = new Map(nodes.map((n) => [n.id, n]));
  const label = (id: number) => {
    const d = by.get(id)?.data;
    return d === null || d === undefined ? '?' : String(d);
  };
  const main = roots.find((r) => r.main);
  const headLink: Link = main?.to ?? null;

  // walk the main list
  const order: number[] = [];
  const seen = new Set<number>();
  let evalErr: EvalIssue | null = null;
  if (!error) {
    let cur: Link = headLink;
    if (cur === 'garbage') {
      evalErr = {
        kind: 'garbage_next',
        msg: `${main?.name ?? 'head'} indică spre o adresă neinițializată.`,
        node: null,
      };
    }
    while (typeof cur === 'number') {
      const n = by.get(cur);
      if (!n) break;
      if (n.freed) {
        evalErr = {
          kind: 'freed_in_list',
          msg: `Lista conține nodul ${label(n.id)}, care a fost eliberat (dangling pointer).`,
          node: n.id,
        };
        break;
      }
      if (seen.has(n.id)) {
        const lastId = order[order.length - 1]!;
        evalErr = {
          kind: 'cycle',
          msg: `Lista are un ciclu: nodul ${label(lastId)} indică înapoi spre nodul ${label(n.id)}.`,
          node: n.id,
        };
        break;
      }
      seen.add(n.id);
      order.push(n.id);
      if (n.next === 'garbage') {
        evalErr = {
          kind: 'garbage_next',
          msg: `Nodul ${label(n.id)} are next neinițializat (garbage). Ai uitat nou->next = NULL?`,
          node: n.id,
        };
        break;
      }
      cur = n.next;
    }
  }

  // leaks: not freed, unreachable from every root and from the returned pointer
  let leaks: number[] = [];
  if (!error) {
    const reach = new Set<number>();
    const stack: number[] = [];
    const push = (l: Link | undefined) => {
      if (typeof l === 'number' && !reach.has(l)) stack.push(l);
    };
    roots.forEach((r) => push(r.to));
    if (returned?.t === 'ptr') push(returned.to);
    while (stack.length) {
      const id = stack.pop()!;
      if (reach.has(id)) continue;
      const n = by.get(id);
      if (!n || n.freed) continue;
      reach.add(id);
      push(n.next);
      push(n.prev);
    }
    leaks = nodes.filter((n) => !n.freed && !reach.has(n.id)).map((n) => n.id);
  }

  const values = order.map((id) => by.get(id)?.data ?? null);
  const exp = level.expect;
  const listOk =
    !error && !evalErr && values.length === exp.length && values.every((v, i) => v === exp[i]);

  // return value
  let returnOk = true;
  let returnMsg: string | null = null;
  const rs = level.returns;
  if (rs && rs.type !== 'void') {
    if (error) returnOk = false;
    else if (!returned) {
      returnOk = false;
      returnMsg = 'Funcția nu a returnat nicio valoare.';
    } else if (rs.type === 'int') {
      const got = returned.t === 'int' ? returned.v : null;
      returnOk = got === rs.expect;
      if (!returnOk) returnMsg = `Funcția a returnat ${got ?? '?'}, dar trebuia ${rs.expect}.`;
    } else if (rs.type === 'bool') {
      const got = returned.t === 'bool' ? returned.v : returned.t === 'int' ? !!returned.v : null;
      returnOk = got === rs.expect;
      if (!returnOk) {
        returnMsg = `Funcția a returnat ${got === null ? '?' : got ? 'true' : 'false'}, dar trebuia ${rs.expect ? 'true' : 'false'}.`;
      }
    } else {
      const got = returned.t === 'ptr' ? returned.to : 'garbage';
      const want = rs.expect === null ? null : (order[rs.expect] ?? null);
      returnOk = got === want;
      if (!returnOk) {
        const d = (l: Link) =>
          l === null ? 'NULL' : l === 'garbage' ? 'o adresă neinițializată' : `nodul ${label(l)}`;
        returnMsg = `Funcția a returnat ${d(got)}, dar trebuia ${d(want)}.`;
      }
    }
  }

  // extra pointers (e.g. rear of a queue)
  const ptrIssues: PtrIssue[] = [];
  if (!error && !evalErr) {
    for (const [spec, at] of Object.entries(level.expectPtrs ?? {})) {
      const r = roots.find((x) => x.spec === spec);
      if (!r) continue;
      const want: Link =
        at === null
          ? null
          : at === 'last'
            ? (order[order.length - 1] ?? null)
            : (order[at] ?? null);
      if (r.to !== want) {
        const d = (l: Link) =>
          l === null ? 'NULL' : l === 'garbage' ? 'o adresă neinițializată' : `nodul ${label(l)}`;
        ptrIssues.push({
          name: r.name,
          msg: `${r.name} trebuia să indice spre ${d(want)}, dar indică spre ${d(r.to)}.`,
        });
      }
    }
  }

  return {
    listOk,
    ok: listOk && !leaks.length && returnOk && !ptrIssues.length,
    values,
    order,
    leaks,
    evalErr,
    returned,
    returnOk,
    returnMsg,
    ptrIssues,
    finalNodes: nodes,
    head: typeof headLink === 'number' ? headLink : null,
  };
}

export type Verdict =
  'ok' | 'wrong_list' | 'leak' | 'runtime_error' | 'compile_error' | 'eval_error';

export interface VerdictInfo {
  verdict: Verdict;
  /** detailed kind for statistics (null when ok) */
  errorKind: ErrorKind | null;
  errorLine: number | null;
}

/** Collapses a run into the verdict stored in `attempts`. */
export function verdictOf(r: {
  error: EngineErrorInfo | null;
  result: EvalResult | null;
}): VerdictInfo {
  if (r.error) {
    return {
      verdict: r.error.phase === 'compile' ? 'compile_error' : 'runtime_error',
      errorKind: r.error.kind,
      errorLine: r.error.line,
    };
  }
  const res = r.result!;
  if (res.evalErr) return { verdict: 'eval_error', errorKind: res.evalErr.kind, errorLine: null };
  if (!res.listOk) return { verdict: 'wrong_list', errorKind: 'wrong_list', errorLine: null };
  if (!res.returnOk) return { verdict: 'wrong_list', errorKind: 'wrong_return', errorLine: null };
  if (res.ptrIssues.length)
    return { verdict: 'wrong_list', errorKind: 'wrong_pointer', errorLine: null };
  if (res.leaks.length) return { verdict: 'leak', errorKind: 'leak', errorLine: null };
  return { verdict: 'ok', errorKind: null, errorLine: null };
}
