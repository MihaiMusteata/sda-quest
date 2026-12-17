// The level screen's behaviour, independent of React. A port of the prototype's
// `st` object and its functions (compile, play, show, conclude, count, step, demo…).
// React reads `state` via useSyncExternalStore; the stage is attached imperatively.
import { initialSnapshot, pointerColors, type Snapshot } from '@sda/engine';
import { levelKey, nextLevel, toEngineLevel, type Level, type LevelRun } from '@sda/content';
import { MASCOT_MESSAGES as M, type Pose } from '../mascot/messages.ts';
import { drafts } from '../progress/drafts.ts';
import { progress } from '../progress/store.ts';
import type { StageController } from '../stage/StageController.ts';
import type { EngineRunner } from '../worker/runner.ts';

export type Tone = '' | 'ok' | 'warn' | 'err';

export interface Reason {
  title: string;
  body: string;
  /** body is restricted markdown (otherwise plain text, e.g. engine messages) */
  md?: boolean;
}

export type ResultView =
  | { ok: true; stars: number; gain: number; again: boolean; next: Level | null; sync: SyncState }
  | { ok: false; reasons: Reason[] };

export type SyncState = 'local' | 'pending' | 'synced' | 'unsynced';

export interface SessionState {
  level: Level;
  key: string;
  code: string;
  steps: Snapshot[];
  i: number;
  /** the snapshot currently on stage (initial state before any run) */
  current: Snapshot;
  playing: boolean;
  demo: boolean;
  busy: boolean;
  speed: number;
  caption: { text: string; tone: '' | 'cond' | 'err' };
  line: { n: number; tone: '' | 'cond' | 'err' };
  strip: { tone: Tone; text: string };
  mascot: { pose: Pose; text: string; seq: number };
  result: ResultView | null;
  /** callout position in viewBox units */
  callout: { x: number; y: number; text: string } | null;
  /** per expected value: matched? (null before evaluation) */
  expState: ('ok' | 'bad')[] | null;
  hints: number;
  attempts: number;
  solutionShown: boolean;
  confetti: number;
  colors: Record<string, number>;
}

export interface AttemptInfo {
  levelKey: string;
  code: string;
  ok: boolean;
  run: LevelRun;
  hintsUsed: number;
  solutionShown: boolean;
}

/** What the server said about a counted run (authoritative stars/XP when synced). */
export interface AttemptOutcome {
  sync: SyncState;
  stars?: number;
  gain?: number;
}

export interface SessionHooks {
  /** called for every counted run; resolves with the sync outcome ('local' for guests) */
  onAttempt?: (a: AttemptInfo) => Promise<AttemptOutcome>;
  reducedMotion?: () => boolean;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const arr = (a: readonly (number | null)[]) => a.map((v) => v ?? '?').join(' → ') || '(goală)';

export class LevelSession {
  state: SessionState;
  private listeners = new Set<() => void>();
  private stage: StageController | null = null;
  private run: LevelRun | null = null;
  private tok = 0;
  private dirty = true;
  private counted = false;
  private mascotSeq = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    level: Level,
    private readonly runner: EngineRunner,
    private readonly hooks: SessionHooks = {},
  ) {
    this.state = this.freshState(level);
  }

  // ------------------------------------------------------------------ store plumbing
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getState = () => this.state;

  private set(patch: Partial<SessionState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  private rm = () => this.hooks.reducedMotion?.() ?? false;

  private freshState(level: Level): SessionState {
    const key = levelKey(level);
    const p = progress.level(key);
    const firstVisit = !progress.get().seen[key] && !drafts.get(key) && p.attempts === 0;
    const code =
      drafts.get(key) ?? (firstVisit && level.demoWrong ? level.demoWrong : level.starter);
    const s0 = initialSnapshot(toEngineLevel(level));
    const intro =
      firstVisit && level.demoWrong && code === level.demoWrong
        ? M.introDemoWrong
        : (M.introByLevel[key] ?? (level.boss ? M.introBoss : M.intro));
    progress.markSeen(key);
    return {
      level,
      key,
      code,
      steps: [],
      i: 0,
      current: s0,
      playing: false,
      demo: false,
      busy: false,
      speed: this.state?.speed ?? 1,
      caption: { text: 'Apasă Rulează codul ca să vezi ce face funcția ta.', tone: '' },
      line: { n: 0, tone: '' },
      strip: { tone: '', text: 'Ctrl + Enter rulează codul.' },
      mascot: { pose: 'idle', text: intro, seq: ++this.mascotSeq },
      result: null,
      callout: null,
      expState: null,
      hints: p.hints,
      attempts: p.attempts,
      solutionShown: p.solutionShown,
      confetti: 0,
      colors: pointerColors(code),
    };
  }

  // ------------------------------------------------------------------ stage
  attachStage(stage: StageController) {
    this.stage = stage;
    stage.setColors(this.colorOf);
    this.loadStage();
  }

  detachStage() {
    this.tok++;
    this.stage?.stop();
    this.stage = null;
  }

  colorOf = (name: string): number => {
    const c = this.state.colors;
    const bare = name.replace(/^\*/, '');
    return c[name] ?? c[bare] ?? (name === 'lista' ? 0 : 6);
  };

  /** Shows the starting list (no run yet). */
  private loadStage() {
    this.tok++;
    this.dirty = true;
    const s0 =
      this.state.current.kind === 'start'
        ? this.state.current
        : initialSnapshot(toEngineLevel(this.state.level));
    this.set({
      playing: false,
      demo: false,
      steps: [],
      i: 0,
      current: s0,
      result: null,
      callout: null,
      expState: null,
      line: { n: 0, tone: '' },
      caption: { text: 'Apasă Rulează codul ca să vezi ce face funcția ta.', tone: '' },
      strip: { tone: '', text: 'Ctrl + Enter rulează codul.' },
    });
    if (this.stage) {
      this.stage.reset([s0]);
      void this.stage.go(s0, 0);
    }
  }

  // ------------------------------------------------------------------ public actions
  loadLevel(level: Level) {
    this.tok++;
    this.flushDraft();
    this.run = null;
    this.counted = false;
    this.state = this.freshState(level);
    this.listeners.forEach((l) => l());
    this.stage?.setColors(this.colorOf);
    this.loadStage();
  }

  setCode(code: string) {
    this.dirty = true;
    this.set({ code, colors: pointerColors(code), line: { n: 0, tone: '' } });
    this.stage?.setColors(this.colorOf);
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flushDraft(), 400);
  }

  flushDraft() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    drafts.set(this.state.key, this.state.code);
  }

  setSpeed(speed: number) {
    this.set({ speed });
  }

  async runCode() {
    this.flushDraft();
    if (!(await this.compile(this.state.code, false))) return;
    this.set({ strip: { tone: '', text: 'Rulez…' } });
    await this.play();
  }

  async demo() {
    if (!(await this.compile(this.state.level.ref, true))) return;
    this.set({
      line: { n: 0, tone: '' },
      strip: { tone: '', text: 'Demonstrație: codul din editor nu se schimbă.' },
    });
    this.say('point', M.demo);
    await this.play();
  }

  togglePlay() {
    if (this.state.playing) this.pause();
    else if (!this.state.steps.length || (this.dirty && !this.state.demo)) void this.runCode();
    else {
      this.set({ result: null });
      void this.play();
    }
  }

  pause() {
    this.tok++;
    this.set({ playing: false });
  }

  async step(d: 1 | -1) {
    if (!this.state.steps.length || (this.dirty && !this.state.demo)) {
      await this.compile(this.state.code, false);
      return;
    }
    this.tok++;
    this.set({ playing: false });
    const k = this.state.i + d;
    if (k < 0) return;
    if (k >= this.state.steps.length) {
      await this.conclude(this.tok);
      return;
    }
    this.set({ result: null });
    await this.show(k, d > 0 ? 450 / this.state.speed : 250);
  }

  first() {
    if (!this.state.steps.length) return;
    this.tok++;
    this.set({ playing: false, result: null });
    this.stage?.reset(this.state.steps);
    void this.show(0, 0);
  }

  async last() {
    if (!this.state.steps.length) return;
    this.tok++;
    this.set({ playing: false });
    await this.show(this.state.steps.length - 1, 200);
    await this.conclude(this.tok);
  }

  seek(k: number) {
    if (!this.state.steps.length) return;
    this.tok++;
    this.set({ playing: false, result: null });
    void this.show(Math.max(0, Math.min(this.state.steps.length - 1, k)), 200);
  }

  /** "Pas cu pas" from the result card: back to step 0, paused. */
  stepByStep() {
    if (!this.state.steps.length) return;
    this.tok++;
    this.set({ playing: false, result: null, callout: null });
    this.stage?.reset(this.state.steps);
    void this.show(0, 0);
  }

  reset() {
    const code = this.state.level.starter;
    this.set({ code, colors: pointerColors(code) });
    drafts.set(this.state.key, code);
    this.stage?.setColors(this.colorOf);
    this.loadStage();
  }

  giveHint() {
    const { level, key } = this.state;
    const n = this.state.hints;
    if (n >= level.hints.length) return;
    progress.setHints(key, n + 1);
    this.set({ hints: n + 1 });
    this.say('hint', level.hints[n]!);
  }

  showSolution() {
    const { level, key } = this.state;
    progress.setSolutionShown(key);
    this.set({ solutionShown: true });
    this.setCode(level.ref);
    this.flushDraft();
    this.say('point', M.solutionShown);
  }

  get showSolutionButton() {
    return this.state.attempts >= 2;
  }

  // ------------------------------------------------------------------ internals
  private say(pose: Pose, text: string) {
    this.set({ mascot: { pose, text, seq: ++this.mascotSeq } });
  }

  private async compile(code: string, demo: boolean): Promise<boolean> {
    const t = ++this.tok;
    this.set({ result: null, callout: null, demo, busy: true });
    let r: LevelRun;
    try {
      r = await this.runner.run(this.state.key, code);
    } catch (e) {
      if (t !== this.tok) return false;
      this.set({
        busy: false,
        strip: { tone: 'err', text: `Eroare internă: ${e instanceof Error ? e.message : e}` },
      });
      return false;
    }
    if (t !== this.tok) return false;
    this.run = r;
    this.counted = false;
    this.dirty = demo;
    this.set({ busy: false, colors: pointerColors(demo ? this.state.level.ref : this.state.code) });
    this.stage?.setColors(this.colorOf);
    const err = r.main.error;
    if (err && err.phase === 'compile') {
      this.set({
        steps: [],
        line: { n: err.line, tone: 'err' },
        caption: { text: 'Eroare de compilare: ' + err.message, tone: 'err' },
        strip: { tone: 'err', text: `Linia ${err.line}: ${err.message}` },
      });
      this.say('bad', M.compileError(err.line));
      if (!demo) this.count(false);
      this.set({
        result: {
          ok: false,
          reasons: [{ title: 'Eroare de compilare', body: `Linia ${err.line}: ${err.message}` }],
        },
      });
      return false;
    }
    this.set({ steps: r.main.steps, i: 0 });
    this.stage?.reset(r.main.steps);
    await this.show(0, 0);
    return true;
  }

  private async play() {
    if (!this.state.steps.length) return;
    const t = ++this.tok;
    this.set({ playing: true });
    if (this.state.i >= this.state.steps.length - 1) {
      this.stage?.reset(this.state.steps);
      await this.show(0, 0);
    }
    if (!this.state.demo) this.say('laptop', M.running);
    await wait(this.rm() ? 0 : 300);
    for (let k = this.state.i + 1; k < this.state.steps.length; k++) {
      if (t !== this.tok) return;
      await this.show(k, 560 / this.state.speed);
      if (t !== this.tok) return;
      await wait(this.rm() ? 120 : 330 / this.state.speed);
    }
    if (t !== this.tok) return;
    await this.conclude(t);
  }

  private async show(k: number, dur: number) {
    const s = this.state.steps[k]!;
    const tone = s.kind === 'error' ? 'err' : s.kind === 'cond' ? 'cond' : '';
    this.set({
      i: k,
      current: s,
      callout: null,
      caption: { text: s.caption, tone },
      ...(this.state.demo ? {} : { line: { n: s.line, tone } }),
    });
    await this.stage?.go(s, dur);
    if (s.kind === 'error') {
      const spot =
        s.ptrError && s.ptrs.find((p) => p.name === s.ptrError)?.to === null
          ? this.stage?.nullSpot()
          : s.highlight[0] != null
            ? this.stage?.where(s.highlight[0])
            : null;
      if (spot) this.set({ callout: { ...spot, text: s.caption } });
    }
  }

  private async conclude(t: number) {
    this.set({ playing: false });
    const run = this.run;
    if (!run) return;
    const { level } = this.state;
    const R = run.main.result!;
    const err = run.main.error;
    if (err) {
      if (this.state.demo) return;
      this.set({ strip: { tone: 'err', text: `Linia ${err.line}: ${err.message}` } });
      this.say(
        'bad',
        err.kind === 'segfault'
          ? M.segfault
          : err.kind === 'infinite_loop'
            ? M.infiniteLoop
            : err.kind === 'use_after_free'
              ? M.useAfterFree
              : err.kind === 'double_free'
                ? M.doubleFree
                : err.kind === 'uninit_pointer' || err.kind === 'garbage_compare'
                  ? M.uninit
                  : M.runtimeError,
      );
      this.set({
        result: {
          ok: false,
          reasons: [{ title: 'Eroare la rulare', body: `Linia ${err.line}: ${err.message}` }],
        },
      });
      this.count(false);
      return;
    }
    if (!this.stage) return;
    await this.stage.finale(R, level.expect);
    if (t !== this.tok) return;
    this.set({
      expState: level.expect.map((v, i) => (R.values[i] === v && !R.evalErr ? 'ok' : 'bad')),
    });

    if (this.state.demo) {
      this.set({
        caption: { text: M.demoEnd, tone: '' },
        strip: { tone: 'ok', text: 'Demonstrația s-a încheiat.' },
      });
      return;
    }
    if (run.ok) {
      this.count(true);
      return;
    }

    // ---- why it is wrong
    const why: Reason[] = [];
    if (R.evalErr) why.push({ title: 'Problemă în listă', body: R.evalErr.msg });
    if (!R.listOk) {
      why.push({
        title: 'Lista nu e cea cerută',
        body: `Lista ta: **${arr(R.values)}** · trebuia: **${arr(level.expect)}**`,
        md: true,
      });
    }
    if (R.listOk && !R.returnOk && R.returnMsg)
      why.push({ title: 'Valoarea returnată', body: R.returnMsg });
    for (const p of R.ptrIssues) why.push({ title: `Pointerul ${p.name}`, body: p.msg });
    const label = (id: number) => R.finalNodes.find((n) => n.id === id)?.data ?? '?';
    if (R.leaks.length) {
      why.push({
        title: 'Memory leak',
        body: `Nodurile ${R.leaks.map((id) => `**${label(id)}**`).join(', ')} nu mai pot fi atinse din \`${level.params[0]?.name ?? 'head'}\` și n-au fost eliberate.`,
        md: true,
      });
    }
    if (R.ok && run.failedCase)
      why.push({ title: 'Un caz-limită nu trece', body: run.failedCase.message });

    const exp = level.expect;
    const badId =
      R.evalErr?.node != null
        ? R.evalErr.node
        : R.leaks.length && R.listOk
          ? R.leaks[0]
          : (R.order.find((_, i) => R.values[i] !== exp[i]) ?? R.leaks[0]);
    const msg = R.evalErr
      ? R.evalErr.msg
      : !R.listOk
        ? (() => {
            const i = badId == null ? -1 : R.order.indexOf(badId);
            return i >= 0 && i < exp.length
              ? `Aici trebuia să fie ${exp[i]}, nu ${label(badId!)}.`
              : i >= exp.length
                ? `Nodul ${label(badId!)} e în plus.`
                : 'Lista e prea scurtă.';
          })()
        : `Nodul ${badId != null ? label(badId) : '?'} a rămas în memorie, dar nu mai e legat de listă.`;
    const spot = badId != null ? this.stage.where(badId) : null;
    if (spot && (R.evalErr || !R.listOk || R.leaks.length))
      this.set({ callout: { ...spot, text: msg } });

    this.set({
      strip: { tone: R.listOk ? 'warn' : 'err', text: why.map((w) => w.title).join(' · ') },
      result: { ok: false, reasons: why },
    });
    this.say(
      'bad',
      R.ok && run.failedCase
        ? M.hiddenCase
        : R.leaks.length && R.listOk && R.returnOk
          ? M.leakOnly
          : R.evalErr?.kind === 'garbage_next'
            ? M.garbageNext
            : R.evalErr?.kind === 'cycle'
              ? M.cycle
              : R.listOk && !R.returnOk
                ? M.wrongReturn
                : R.listOk && R.ptrIssues.length
                  ? M.wrongPointer
                  : M.wrongList,
    );
    this.count(false);
  }

  /** Counts the attempt once per run (like the prototype) and reports it. */
  private count(ok: boolean) {
    if (this.counted || this.state.demo || !this.run) return;
    this.counted = true;
    const { key, level, code } = this.state;
    const { attempt, stars, gain, prevStars } = progress.recordAttempt(key, ok, code);
    this.set({ attempts: attempt });
    const report = this.hooks.onAttempt?.({
      levelKey: key,
      code,
      ok,
      run: this.run,
      hintsUsed: this.state.hints,
      solutionShown: this.state.solutionShown,
    });
    if (!ok) return;
    const again = stars <= prevStars;
    this.set({
      strip: { tone: 'ok', text: 'Corect! Lista arată exact cum trebuie.' },
      result: {
        ok: true,
        stars,
        gain,
        again,
        next: nextLevel(level),
        sync: report ? 'pending' : 'local',
      },
      confetti: this.state.confetti + 1,
    });
    this.say(
      'ok',
      again && prevStars
        ? M.successAgain
        : stars === 3
          ? M.success3
          : stars === 2
            ? M.success2
            : M.success1,
    );
    if (report) {
      const key0 = key;
      void report.then((o) => {
        if (this.state.key !== key0 || !this.state.result?.ok) return;
        const r = this.state.result;
        this.set({
          result: {
            ...r,
            sync: o.sync,
            ...(o.stars !== undefined ? { stars: o.stars } : {}),
            ...(o.gain !== undefined ? { gain: o.gain, again: o.gain === 0 && r.again } : {}),
          },
        });
        if (o.sync === 'unsynced') this.say('idle', M.unsynced);
      });
    }
  }

  destroy() {
    this.flushDraft();
    this.detachStage();
    this.listeners.clear();
  }
}
