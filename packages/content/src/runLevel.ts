// Runs a student's code against a level: the main (animated) case first, then every
// hidden extra case. Used by the web worker and by the Edge Function `submit`.
import {
  run,
  verdictOf,
  type EngineLevel,
  type ReturnSpec,
  type RunOptions,
  type RunResult,
  type VerdictInfo,
} from '@sda/engine';
import type { ExtraCase, Level } from './types.ts';

export interface CaseFailure {
  note: string;
  list: number[];
  args: Record<string, number>;
  verdict: VerdictInfo;
  /** Romanian explanation for the result card */
  message: string;
}

export interface LevelRun {
  /** the animated run */
  main: RunResult;
  /** true only when the main case and every extra case are correct */
  ok: boolean;
  /** first failing hidden case, if the main case passed */
  failedCase: CaseFailure | null;
  verdict: VerdictInfo;
}

/** Shape a content Level (optionally with an extra case applied) as an EngineLevel. */
export function toEngineLevel(level: Level, c?: ExtraCase): EngineLevel {
  const params = level.params.map((p) =>
    c && p.kind === 'int' && c.args && p.name in c.args ? { ...p, value: c.args[p.name]! } : p,
  );
  let returns: ReturnSpec | undefined = level.returns;
  if (c && returns && returns.type !== 'void' && c.returnExpect !== undefined) {
    returns = { ...returns, expect: c.returnExpect } as ReturnSpec;
  }
  const out: EngineLevel = {
    list: c ? c.list : level.list,
    params,
    expect: c ? c.expect : level.expect,
  };
  if (returns) out.returns = returns;
  if (level.expectPtrs) out.expectPtrs = level.expectPtrs;
  if (level.fn) out.fn = level.fn;
  if (level.struct) out.struct = level.struct;
  return out;
}

export function runLevel(code: string, level: Level, opts: RunOptions = {}): LevelRun {
  const main = run(code, toEngineLevel(level), opts);
  const mainVerdict = verdictOf(main);
  if (mainVerdict.verdict !== 'ok') {
    return { main, ok: false, failedCase: null, verdict: mainVerdict };
  }
  for (const c of level.cases ?? []) {
    const r = run(code, toEngineLevel(level, c), opts);
    const v = verdictOf(r);
    if (v.verdict !== 'ok') {
      const args = c.args ?? {};
      return {
        main,
        ok: false,
        failedCase: { note: c.note, list: c.list, args, verdict: v, message: caseMessage(c, r) },
        verdict: v,
      };
    }
  }
  return { main, ok: true, failedCase: null, verdict: mainVerdict };
}

function caseMessage(c: ExtraCase, r: RunResult): string {
  const list = c.list.length ? c.list.join(' → ') : 'lista goală';
  const args = Object.entries(c.args ?? {})
    .map(([k, v]) => `${k} = ${v}`)
    .join(', ');
  const where = `pentru ${c.note} (${list}${args ? `; ${args}` : ''})`;
  if (r.error) return `Codul tău se oprește cu o eroare ${where}: ${r.error.message}`;
  const res = r.result!;
  if (res.evalErr) return `Problemă ${where}: ${res.evalErr.msg}`;
  if (!res.listOk) {
    const got = res.values.map((v) => v ?? '?').join(' → ') || '(goală)';
    const want = c.expect.join(' → ') || '(goală)';
    return `Lista ta e greșită ${where}: ${got} · trebuia: ${want}.`;
  }
  if (!res.returnOk && res.returnMsg) return `${res.returnMsg.replace(/\.$/, '')} ${where}.`;
  if (res.ptrIssues[0]) return `${res.ptrIssues[0].msg.replace(/\.$/, '')} ${where}.`;
  if (res.leaks.length) return `Memory leak ${where}.`;
  return `Codul tău nu merge ${where}.`;
}
