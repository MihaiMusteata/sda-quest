// CI gate: a broken level can never reach production.
// For every level: the schema validates, `ref` is fully correct (main + hidden cases),
// `starter` compiles but is not correct, and `demoWrong` (if any) is not correct.
import { describe, expect, it } from 'vitest';
import { run } from '@sda/engine';
import { allLevels, levelKey, MODULES, runLevel, toEngineLevel } from '../src/index.ts';
import { moduleSchema } from '../src/schema.ts';

describe('modules', () => {
  it.each(MODULES.map((m) => [m.id, m] as const))('%s matches the schema', (_id, m) => {
    const r = moduleSchema.safeParse(m);
    if (!r.success)
      throw new Error(r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n'));
  });

  it('module numbers are 1..n and ids are unique', () => {
    expect(MODULES.map((m) => m.number)).toEqual(MODULES.map((_, i) => i + 1));
    expect(new Set(MODULES.map((m) => m.id)).size).toBe(MODULES.length);
  });

  it('module 1 has at least 8 levels and module 2 at least 5', () => {
    expect(MODULES[0]!.levels.length).toBeGreaterThanOrEqual(8);
    expect(MODULES[1]!.levels.length).toBeGreaterThanOrEqual(5);
  });

  it('level keys are globally unique', () => {
    const keys = allLevels().map(levelKey);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe.each(allLevels().map((l) => [levelKey(l), l] as const))('level %s', (_key, level) => {
  it('ref solves the main case and every hidden case', () => {
    const r = runLevel(level.ref, level);
    if (!r.ok) {
      const why = r.failedCase?.message ?? r.main.error?.message ?? JSON.stringify(r.verdict);
      throw new Error(`ref is not correct: ${why}`);
    }
  });

  it('starter compiles but is not a solution', () => {
    const r = run(level.starter, toEngineLevel(level));
    expect(r.error?.phase, r.error?.message).not.toBe('compile');
    expect(runLevel(level.starter, level).ok).toBe(false);
  });

  it.runIf(!!level.demoWrong)('demoWrong runs and is wrong', () => {
    const r = runLevel(level.demoWrong!, level);
    expect(r.main.error?.phase).not.toBe('compile');
    expect(r.ok).toBe(false);
  });

  it('ref and starter define the same function', () => {
    expect(run(level.ref, toEngineLevel(level)).fn).toBe(
      run(level.starter, toEngineLevel(level)).fn,
    );
  });

  it('the reference run fits on the stage', () => {
    const r = run(level.ref, toEngineLevel(level));
    expect(r.steps.length).toBeLessThan(200);
    expect(Math.max(...r.steps.map((s) => s.nodes.length))).toBeLessThanOrEqual(9);
  });
});
