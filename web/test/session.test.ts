import { beforeEach, describe, expect, it } from 'vitest';
import { getLevel } from '@sda/content';
import { LevelSession, type AttemptInfo } from '../src/session/LevelSession.ts';
import { getVisualizer } from '../src/stage/registry.ts';
import { StageController, computeMarks } from '../src/stage/StageController.ts';
import { EngineRunner } from '../src/worker/runner.ts';
import { progress } from '../src/progress/store.ts';

const L1 = getLevel('liste-simple', 'adauga-inceput')!;

function setup(level = L1, onAttempt?: (a: AttemptInfo) => Promise<{ sync: 'local' }>) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const session = new LevelSession(level, new EngineRunner(), {
    reducedMotion: () => true,
    onAttempt,
  });
  const stage = new StageController(svg, getVisualizer('linked-list'), session.colorOf, () => true);
  session.attachStage(stage);
  return { session, svg };
}

beforeEach(() => {
  localStorage.clear();
  progress.reset();
});

describe('LevelSession', () => {
  it('first visit loads the deliberately wrong demo code', () => {
    const { session } = setup();
    expect(session.state.code).toBe(L1.demoWrong);
    expect(session.state.mascot.text).toContain('încercare greșită');
  });

  it('prototype scenario: wrong demo → red marks, "trebuia X", callout, attempt counted', async () => {
    const attempts: AttemptInfo[] = [];
    const { session, svg } = setup(L1, async (a) => {
      attempts.push(a);
      return { sync: 'local' };
    });
    await session.runCode();
    const st = session.state;
    expect(st.result?.ok).toBe(false);
    expect(st.result && !st.result.ok && st.result.reasons[0]!.title).toBe('Lista nu e cea cerută');
    expect(st.expState).toEqual(['bad', 'bad', 'bad', 'bad']);
    expect(st.callout?.text).toBe('Aici trebuia să fie 7, nu 3.');
    expect(st.attempts).toBe(1);
    expect(st.mascot.pose).toBe('bad');
    expect(svg.innerHTML).toContain('trebuia 7');
    expect(svg.innerHTML).toContain('class="ghost bad"');
    expect(attempts).toHaveLength(1);
    expect(attempts[0]!.ok).toBe(false);
  }, 10000);

  it('correct code → stars, XP and next level; second success gives no extra XP', async () => {
    const { session } = setup();
    session.setCode(L1.ref);
    await session.runCode();
    const r = session.state.result;
    expect(r?.ok && r.stars).toBe(3);
    expect(r?.ok && r.gain).toBe(40);
    expect(r?.ok && r.next?.id).toBe('adauga-final');
    expect(progress.get().xp).toBe(40);
    expect(session.state.confetti).toBe(1);
    await session.runCode();
    const r2 = session.state.result;
    expect(r2?.ok && r2.gain).toBe(0);
    expect(progress.get().xp).toBe(40);
  }, 10000);

  it('hints lower the stars; the solution button caps at 1 star', async () => {
    const { session } = setup();
    session.giveHint();
    expect(session.state.hints).toBe(1);
    expect(session.state.mascot.pose).toBe('hint');
    session.setCode(L1.ref);
    await session.runCode();
    expect(session.state.result?.ok && session.state.result.stars).toBe(2);
  }, 10000);

  it('compile errors are reported with the line and count as an attempt', async () => {
    const { session } = setup();
    session.setCode('void adaugaInceput(Node*& head, int val) {\n  head = head\n}');
    await session.runCode();
    expect(session.state.strip).toEqual({
      tone: 'err',
      text: 'Linia 2: Lipsește „;” (am găsit „}”)',
    });
    expect(session.state.line).toEqual({ n: 2, tone: 'err' });
    expect(session.state.attempts).toBe(1);
  });

  it('the demo runs the reference without touching the editor or counting', async () => {
    const { session } = setup();
    const before = session.state.code;
    await session.demo();
    expect(session.state.code).toBe(before);
    expect(session.state.attempts).toBe(0);
    expect(session.state.expState).toEqual(['ok', 'ok', 'ok', 'ok']);
    expect(session.state.caption.text).toContain('Acum e rândul tău');
  }, 10000);

  it('stepping and seeking move through the trace', async () => {
    const { session } = setup();
    session.setCode(L1.ref);
    await session.step(1); // compiles, shows step 0
    expect(session.state.steps.length).toBeGreaterThan(3);
    expect(session.state.i).toBe(0);
    await session.step(1);
    expect(session.state.i).toBe(1);
    expect(session.state.line.n).toBe(2);
    session.seek(3);
    expect(session.state.i).toBe(3);
    session.first();
    expect(session.state.i).toBe(0);
  });

  it('drafts are saved per level', () => {
    const { session } = setup();
    session.setCode('// draft');
    session.flushDraft();
    const again = setup().session;
    expect(again.state.code).toBe('// draft');
  });
});

describe('computeMarks', () => {
  it('marks wrong, extra, missing and leaked nodes', () => {
    const m = computeMarks(
      { values: [3, 9, 8], order: [1, 2, 3], leaks: [4], evalErr: null },
      [3, 5],
    );
    expect(m.marks).toEqual({ 1: 'ok', 2: 'bad', 3: 'bad', 4: 'leak' });
    expect(m.want).toEqual({ 2: 5, 3: 'extra' });
    const short = computeMarks({ values: [3], order: [1], leaks: [], evalErr: null }, [3, 5]);
    expect(short.gstate).toEqual(['ok', 'bad']);
    expect(short.gmiss).toEqual([undefined, true]);
  });
});
