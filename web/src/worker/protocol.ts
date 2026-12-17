import type { LevelRun } from '@sda/content';

export interface WorkerRequest {
  id: number;
  levelKey: string;
  code: string;
}

export type WorkerResponse =
  { id: number; ok: true; run: LevelRun } | { id: number; ok: false; error: string };
