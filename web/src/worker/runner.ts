// Promise API over the engine worker. Falls back to running on the main thread when
// Workers are unavailable (tests, very old browsers). A run that takes too long
// (should not happen thanks to the engine's step limit) kills and restarts the worker.
import { getLevelByKey, runLevel, type LevelRun } from '@sda/content';
import type { WorkerRequest, WorkerResponse } from './protocol.ts';

const TIMEOUT_MS = 5000;

type Pending = {
  resolve: (r: LevelRun) => void;
  reject: (e: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

export class EngineRunner {
  private worker: Worker | null = null;
  private seq = 0;
  private pending = new Map<number, Pending>();

  private ensure(): Worker | null {
    if (this.worker || typeof Worker === 'undefined') return this.worker;
    this.worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const p = this.pending.get(e.data.id);
      if (!p) return;
      clearTimeout(p.timer);
      this.pending.delete(e.data.id);
      if (e.data.ok) p.resolve(e.data.run);
      else p.reject(new Error(e.data.error));
    };
    this.worker.onerror = () =>
      this.restart(new Error('Motorul de execuție s-a oprit neașteptat.'));
    return this.worker;
  }

  run(levelKey: string, code: string): Promise<LevelRun> {
    const w = this.ensure();
    if (!w) {
      const level = getLevelByKey(levelKey);
      if (!level) return Promise.reject(new Error(`Nivel necunoscut: ${levelKey}`));
      return Promise.resolve(runLevel(code, level));
    }
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => this.restart(new Error('Execuția a durat prea mult.')),
        TIMEOUT_MS,
      );
      this.pending.set(id, { resolve, reject, timer });
      w.postMessage({ id, levelKey, code } satisfies WorkerRequest);
    });
  }

  private restart(err: Error) {
    this.worker?.terminate();
    this.worker = null;
    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.reject(err);
    }
    this.pending.clear();
  }

  dispose() {
    this.restart(new Error('disposed'));
  }
}

export const engineRunner = new EngineRunner();
