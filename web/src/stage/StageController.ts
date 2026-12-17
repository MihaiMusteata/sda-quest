// Drives one <svg>: tweens node positions between snapshots with requestAnimationFrame
// (ease-in-out quad) and plays the finale (expected outlines rise and overlap, marks,
// shake). Visualizers only lay out and draw.
import type { EvalResult, Snapshot } from '@sda/engine';
import type { FinaleFx, Mark, NodePos, Target, Visualizer } from './types.ts';

const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

export interface FinaleMarks {
  marks: Record<number, Mark>;
  gstate: ('ok' | 'bad' | '')[];
}

/** Which node is wrong / extra / leaked, and which expected slots match. Pure. */
export function computeMarks(
  r: Pick<EvalResult, 'values' | 'order' | 'leaks' | 'evalErr'>,
  expect: readonly number[],
): Omit<FinaleFx, 'gt' | 'show' | 'shake' | 'ghost'> {
  const marks: Record<number, Mark> = {};
  const want: Record<number, number | 'extra'> = {};
  const gstate: ('ok' | 'bad' | '')[] = [];
  const gmiss: boolean[] = [];
  const v = r.values;
  const o = r.order;
  for (let i = 0; i < Math.max(v.length, expect.length); i++) {
    if (i < v.length && i < expect.length) {
      const ok = v[i] === expect[i];
      marks[o[i]!] = ok ? 'ok' : 'bad';
      gstate[i] = ok ? 'ok' : 'bad';
      if (!ok) want[o[i]!] = expect[i]!;
    } else if (i < v.length) {
      marks[o[i]!] = 'bad';
      want[o[i]!] = 'extra';
    } else {
      gstate[i] = 'bad';
      gmiss[i] = true;
    }
  }
  r.leaks.forEach((id) => (marks[id] = 'leak'));
  if (r.evalErr?.node != null) marks[r.evalErr.node] = 'bad';
  return { marks, want, gstate, gmiss };
}

export class StageController {
  private pos: Record<number, NodePos> = {};
  private home: Record<number, Target> = {};
  private snap: Snapshot | null = null;
  private fx: FinaleFx | null = null;
  private chainLen = 0;
  private raf = 0;
  private pending: (() => void) | null = null;
  private W = 780;
  private H = 355;

  constructor(
    private readonly svg: SVGSVGElement,
    private vis: Visualizer,
    private colorOf: (name: string) => number,
    private readonly reducedMotion: () => boolean,
  ) {}

  setVisualizer(v: Visualizer) {
    this.vis = v;
  }

  setColors(fn: (name: string) => number) {
    this.colorOf = fn;
    this.draw();
  }

  size() {
    return { W: this.W, H: this.H };
  }

  /** current position of a node (for the error callout) */
  where(id: number): { x: number; y: number } | null {
    const p = this.pos[id];
    return p ? { x: p.x, y: p.y } : null;
  }

  nullSpot() {
    return this.vis.nullSpot(this.chainLen);
  }

  reset(steps: readonly Snapshot[]) {
    this.stop();
    this.pos = {};
    this.home = {};
    this.fx = null;
    this.snap = null;
    const { W, H } = this.vis.size(steps);
    this.W = W;
    this.H = H;
    this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  }

  /** Animates to snapshot `s` over `dur` ms (instant when dur ≤ 0 or reduced motion). */
  go(s: Snapshot, dur: number): Promise<void> {
    this.snap = s;
    this.fx = null;
    const { targets, chainLen } = this.vis.layout(s, this.home);
    this.home = targets;
    this.chainLen = chainLen;
    for (const id of Object.keys(this.pos)) if (!targets[+id]) delete this.pos[+id];
    const from: Record<number, NodePos> = {};
    for (const [id, t] of Object.entries(targets)) {
      from[+id] = this.pos[+id] ? { ...this.pos[+id]! } : this.vis.enterFrom(t);
    }
    return this.tween(dur, (k) => {
      for (const [id, b] of Object.entries(targets)) {
        const a = from[+id]!;
        this.pos[+id] = {
          x: a.x + (b.x - a.x) * k,
          y: a.y + (b.y - a.y) * k,
          o: a.o + (b.o - a.o) * k,
          s: a.s + (1 - a.s) * k,
        };
      }
      this.draw();
    });
  }

  /** The end-of-run overlap: outlines rise (850 ms), then marks appear and bad nodes shake (650 ms). */
  async finale(r: EvalResult, expect: readonly number[]): Promise<FinaleMarks> {
    const m = computeMarks(r, expect);
    this.fx = { ghost: [...expect], gt: 0, show: false, shake: 0, ...m };
    await this.tween(850, (k) => {
      this.fx!.gt = k;
      this.draw();
    });
    if (!this.fx) return { marks: m.marks, gstate: m.gstate };
    this.fx.show = true;
    await this.tween(650, (k) => {
      if (!this.fx) return;
      this.fx.shake = Math.sin(k * Math.PI * 6) * 7 * (1 - k);
      this.draw();
    });
    return { marks: m.marks, gstate: m.gstate };
  }

  /** Cancels any running tween (resolving its promise). */
  stop() {
    if (this.pending) {
      cancelAnimationFrame(this.raf);
      const p = this.pending;
      this.pending = null;
      p();
    }
  }

  destroy() {
    this.stop();
    this.svg.innerHTML = '';
  }

  private tween(dur: number, fn: (k: number) => void): Promise<void> {
    this.stop();
    if (dur <= 0 || this.reducedMotion()) {
      fn(1);
      return Promise.resolve();
    }
    return new Promise((res) => {
      this.pending = res;
      const t0 = performance.now();
      const frame = (now: number) => {
        const k = Math.min(1, (now - t0) / dur);
        fn(ease(k));
        if (k < 1) this.raf = requestAnimationFrame(frame);
        else {
          this.pending = null;
          res();
        }
      };
      this.raf = requestAnimationFrame(frame);
    });
  }

  private draw() {
    if (!this.snap) {
      this.svg.innerHTML = '';
      return;
    }
    this.svg.innerHTML = this.vis.render({
      snap: this.snap,
      pos: this.pos,
      fx: this.fx,
      chainLen: this.chainLen,
      colorOf: this.colorOf,
    });
  }
}
