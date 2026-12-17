/// <reference lib="webworker" />
// Runs student code off the main thread so the UI never freezes.
import { getLevelByKey, runLevel } from '@sda/content';
import type { WorkerRequest, WorkerResponse } from './protocol.ts';

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const { id, levelKey, code } = e.data;
  const level = getLevelByKey(levelKey);
  let msg: WorkerResponse;
  if (!level) msg = { id, ok: false, error: `Nivel necunoscut: ${levelKey}` };
  else {
    try {
      msg = { id, ok: true, run: runLevel(code, level) };
    } catch (err) {
      msg = { id, ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }
  (self as unknown as Worker).postMessage(msg);
};
