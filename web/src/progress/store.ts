// Local progress (guest mode and offline cache). Persisted in localStorage.
// When signed in, the server is authoritative: `applyServer` overwrites with its values.
import {
  allLevels,
  currentStreak,
  dayKey,
  getLevelByKey,
  maxStars,
  nextStreak,
  starsFor,
  xpGain,
} from '@sda/content';

export interface LevelProgress {
  stars: number;
  /** attempts counted so far (every finished run, like the prototype) */
  attempts: number;
  hints: number;
  solutionShown: boolean;
  /** last correct code, used to re-verify guest progress on sign-in */
  bestCode?: string;
  completedAt?: string;
}

export interface ProgressState {
  version: 2;
  levels: Record<string, LevelProgress>;
  xp: number;
  streak: number;
  lastDay: string | null;
  /** levels opened at least once (to show demoWrong only the first time) */
  seen: Record<string, true>;
}

const KEY = 'sdaquest.v2';
const empty = (): ProgressState => ({
  version: 2,
  levels: {},
  xp: 0,
  streak: 0,
  lastDay: null,
  seen: {},
});

export const timeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};
export const today = () => dayKey(new Date(), timeZone());

function load(): ProgressState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as ProgressState;
      if (p && p.version === 2 && p.levels) return { ...empty(), ...p };
    }
  } catch {
    /* corrupted or unavailable storage → start fresh */
  }
  return empty();
}

let state: ProgressState = load();
const listeners = new Set<() => void>();

function commit(next: ProgressState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode: keep in memory */
  }
  listeners.forEach((l) => l());
}

export const progress = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  level: (key: string): LevelProgress =>
    state.levels[key] ?? { stars: 0, attempts: 0, hints: 0, solutionShown: false },

  markSeen(key: string) {
    if (!state.seen[key]) commit({ ...state, seen: { ...state.seen, [key]: true } });
  },

  setHints(key: string, hints: number) {
    const l = progress.level(key);
    if (hints > l.hints) commit({ ...state, levels: { ...state.levels, [key]: { ...l, hints } } });
  },

  setSolutionShown(key: string) {
    const l = progress.level(key);
    commit({ ...state, levels: { ...state.levels, [key]: { ...l, solutionShown: true } } });
  },

  /**
   * Counts a finished run. Returns the attempt number and, on success, the stars
   * earned this time and the XP gained (local computation, same rules as the server).
   */
  recordAttempt(key: string, ok: boolean, code: string) {
    const l = progress.level(key);
    const attempt = l.attempts + 1;
    const streak = nextStreak({ streak: state.streak, lastDay: state.lastDay }, today());
    let next: LevelProgress = { ...l, attempts: attempt };
    let stars = 0;
    let gain = 0;
    if (ok) {
      stars = starsFor(attempt, l.hints, l.solutionShown);
      const lvl = getLevelByKey(key);
      gain = lvl ? xpGain(lvl.xp, l.stars, stars) : 0;
      next = {
        ...next,
        stars: Math.max(l.stars, stars),
        bestCode: code,
        completedAt: l.completedAt ?? new Date().toISOString(),
      };
    }
    commit({ ...state, ...streak, xp: state.xp + gain, levels: { ...state.levels, [key]: next } });
    return { attempt, stars, gain, prevStars: l.stars };
  },

  /** Overwrites with authoritative server values (signed-in users). */
  applyServer(s: {
    xp: number;
    streak: number;
    lastDay: string | null;
    levels: Record<string, { stars: number; attempts: number }>;
  }) {
    const levels = { ...state.levels };
    for (const [k, v] of Object.entries(s.levels)) {
      levels[k] = {
        ...progress.level(k),
        stars: v.stars,
        attempts: Math.max(v.attempts, progress.level(k).attempts),
      };
    }
    commit({ ...state, xp: s.xp, streak: s.streak, lastDay: s.lastDay, levels });
  },

  /** Guest levels solved locally (for import on sign-in). */
  solvedLocally: () =>
    Object.entries(state.levels)
      .filter(([, v]) => v.stars > 0 && v.bestCode)
      .map(([key, v]) => ({ key, ...v })),

  reset() {
    commit(empty());
  },
};

export function totals(s: ProgressState = state) {
  const keys = new Set(allLevels().map((l) => `${l.moduleId}/${l.id}`));
  const stars = Object.entries(s.levels)
    .filter(([k]) => keys.has(k))
    .reduce((a, [, v]) => a + v.stars, 0);
  return { stars, maxStars: maxStars(), xp: s.xp, streak: currentStreak(s, today()) };
}
