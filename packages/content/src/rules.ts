// Gamification rules — the single source of truth, used by the web app (guest mode,
// optimistic UI) and by the Edge Function `submit` (authoritative).

export const XP_PER_ACCOUNT_LEVEL = 200;

/** 3★ first attempt without hints, 2★ within 3 attempts, else 1★; a shown solution caps at 1★. */
export function starsFor(attempt: number, hintsUsed: number, solutionShown: boolean): 1 | 2 | 3 {
  if (solutionShown) return 1;
  if (attempt <= 1 && hintsUsed === 0) return 3;
  if (attempt <= 3) return 2;
  return 1;
}

/** XP is granted only for additional stars: xp × (new − previous) / 3. */
export function xpGain(levelXp: number, prevStars: number, newStars: number): number {
  return Math.round((levelXp * Math.max(0, newStars - prevStars)) / 3);
}

export function accountLevel(xp: number) {
  const level = Math.floor(xp / XP_PER_ACCOUNT_LEVEL) + 1;
  const inLevel = xp % XP_PER_ACCOUNT_LEVEL;
  return { level, inLevel, pct: (inLevel / XP_PER_ACCOUNT_LEVEL) * 100 };
}

/** "YYYY-MM-DD" of `date` in the given IANA time zone (falls back to UTC if invalid). */
export function dayKey(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

const prevDay = (day: string) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

/** Consecutive-day streak: same day → unchanged, next day → +1, gap → 1. */
export function nextStreak(prev: { streak: number; lastDay: string | null }, today: string) {
  if (prev.lastDay === today) return { streak: Math.max(1, prev.streak), lastDay: today };
  if (prev.lastDay === prevDay(today)) return { streak: prev.streak + 1, lastDay: today };
  return { streak: 1, lastDay: today };
}

/** Streak to display: it is broken if the last active day is before yesterday. */
export function currentStreak(s: { streak: number; lastDay: string | null }, today: string) {
  if (!s.lastDay) return 0;
  return s.lastDay === today || s.lastDay === prevDay(today) ? s.streak : 0;
}
