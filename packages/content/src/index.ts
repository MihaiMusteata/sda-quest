// Public API of @sda/content (no zod here — see schema.ts for validation).
import listeSimple from './modules/liste-simple/index.ts';
import stiveCozi from './modules/stive-cozi/index.ts';
import { SOON } from './modules/soon.ts';
import type { Level, Module } from './types.ts';

export const CONTENT_VERSION = '1.0.0';

/** All modules in map order (available first, then "în curând"). */
export const MODULES: readonly Module[] = [listeSimple, stiveCozi, ...SOON];

export const availableModules = () => MODULES.filter((m) => m.status === 'available');

export function getModule(moduleId: string): Module | undefined {
  return MODULES.find((m) => m.id === moduleId);
}

export function getLevel(moduleId: string, levelId: string): Level | undefined {
  return getModule(moduleId)?.levels.find((l) => l.id === levelId);
}

/** Globally unique key used in progress tables and localStorage: "module/level". */
export const levelKey = (l: Pick<Level, 'moduleId' | 'id'>) => `${l.moduleId}/${l.id}`;

export function getLevelByKey(key: string): Level | undefined {
  const [m, l] = key.split('/');
  return m && l ? getLevel(m, l) : undefined;
}

export const allLevels = (): Level[] => availableModules().flatMap((m) => m.levels);

/** The level after `l` (crossing into the next available module), or null at the end. */
export function nextLevel(l: Level): Level | null {
  const all = allLevels();
  const i = all.findIndex((x) => x.moduleId === l.moduleId && x.id === l.id);
  return i >= 0 && i + 1 < all.length ? all[i + 1]! : null;
}

export const levelNumber = (l: Level) =>
  (getModule(l.moduleId)?.levels.findIndex((x) => x.id === l.id) ?? -1) + 1;

export const visualizerOf = (l: Level) =>
  l.visualizer ?? getModule(l.moduleId)?.visualizer ?? 'linked-list';

export const maxStars = () => allLevels().length * 3;

export { defineLevel, defineModule, DIFFICULTY_LABEL } from './types.ts';
export type { Level, Module, Difficulty, ExtraCase, VisualizerKind } from './types.ts';
export { runLevel, toEngineLevel } from './runLevel.ts';
export type { LevelRun, CaseFailure } from './runLevel.ts';
export { parseInline, parseBlocks, toPlain } from './markdown.ts';
export type { Inline } from './markdown.ts';
export {
  starsFor,
  xpGain,
  accountLevel,
  dayKey,
  nextStreak,
  currentStreak,
  XP_PER_ACCOUNT_LEVEL,
} from './rules.ts';
