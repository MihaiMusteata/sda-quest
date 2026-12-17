// Content types. Level files use `defineLevel()` (a typed identity function), so the
// web bundle and the Edge Function do not ship zod. The zod schema in schema.ts
// validates the same shape in tests / CI.
import type { ParamSpec, ReturnSpec, StructId } from '@sda/engine';

export type Difficulty = 'usor' | 'mediu' | 'boss';

/** Which stage visualizer draws the level (see web/src/stage/registry.ts). */
export type VisualizerKind = 'linked-list' | 'stack' | 'queue';

/**
 * A hidden extra test case. The animation shows only the main case, but a solution
 * counts only if it also passes every extra case (prevents `return true;` cheats).
 */
export interface ExtraCase {
  /** short Romanian description shown when the case fails, e.g. "lista goală" */
  note: string;
  list: number[];
  /** overrides for `int` params, by name */
  args?: Record<string, number>;
  expect: number[];
  /** expected return value for this case (when the level returns something) */
  returnExpect?: number | boolean | null;
}

export interface Level {
  /** url-safe slug, unique within the module */
  id: string;
  moduleId: string;
  title: string;
  difficulty: Difficulty;
  xp: number;
  /** restricted Markdown: **bold**, `code`, blank line = new paragraph */
  text: string;
  params: ParamSpec[];
  /** starting list */
  list: number[];
  /** list expected at the end, reachable from the main pointer */
  expect: number[];
  returns?: ReturnSpec;
  expectPtrs?: Record<string, number | 'last' | null>;
  /** code put in the editor at the start */
  starter: string;
  /** reference solution (used for the demo and the content test) */
  ref: string;
  /** progressive hints, vague → concrete (restricted Markdown) */
  hints: string[];
  /** deliberately wrong code shown the first time the level opens */
  demoWrong?: string;
  boss?: boolean;
  /** entry function name, when the starter defines several functions */
  fn?: string;
  struct?: StructId;
  /** defaults to the module's visualizer */
  visualizer?: VisualizerKind;
  cases?: ExtraCase[];
}

export interface Module {
  id: string;
  /** 1-based number shown on the map */
  number: number;
  title: string;
  /** one-line description for the map */
  description: string;
  status: 'available' | 'soon';
  visualizer: VisualizerKind;
  levels: Level[];
}

export const defineLevel = (l: Level): Level => l;
export const defineModule = (m: Module): Module => m;

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  usor: 'Ușor',
  mediu: 'Mediu',
  boss: 'Boss',
};
