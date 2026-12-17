// Pure part of `submit`: validate the request and judge the code. No I/O, so it can be
// unit-tested with Deno or Vitest.
import { getLevelByKey, runLevel, starsFor, dayKey } from '../_shared/vendor/content/index.ts';

export interface SubmitBody {
  levelId: string;
  code: string;
  hintsUsed: number;
  solutionShown: boolean;
  timeZone?: string;
  /** guest progress import: never award more stars than the guest had locally */
  importStars?: number;
}

export function parseBody(x: unknown): SubmitBody | string {
  if (!x || typeof x !== 'object') return 'body must be a JSON object';
  const b = x as Record<string, unknown>;
  if (typeof b.levelId !== 'string' || !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(b.levelId))
    return 'invalid levelId';
  if (typeof b.code !== 'string' || b.code.length > 20000) return 'invalid code';
  const hints = Number(b.hintsUsed ?? 0);
  if (!Number.isInteger(hints) || hints < 0 || hints > 10) return 'invalid hintsUsed';
  const out: SubmitBody = {
    levelId: b.levelId,
    code: b.code,
    hintsUsed: hints,
    solutionShown: b.solutionShown === true,
  };
  if (typeof b.timeZone === 'string' && b.timeZone.length < 64) out.timeZone = b.timeZone;
  if (b.importStars !== undefined) {
    const s = Number(b.importStars);
    if (![1, 2, 3].includes(s)) return 'invalid importStars';
    out.importStars = s;
  }
  return out;
}

export function judge(body: SubmitBody) {
  const level = getLevelByKey(body.levelId);
  if (!level) return null;
  const run = runLevel(body.code, level);
  return {
    level,
    ok: run.ok,
    verdict: run.verdict,
    failedCase: run.failedCase?.message ?? null,
  };
}

export function starsForAttempt(attempt: number, body: SubmitBody): 1 | 2 | 3 {
  const s = starsFor(attempt, body.hintsUsed, body.solutionShown);
  return body.importStars ? (Math.min(s, body.importStars) as 1 | 2 | 3) : s;
}

export const today = (tz: string | undefined) => dayKey(new Date(), tz ?? 'UTC');
