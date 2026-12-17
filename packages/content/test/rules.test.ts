import { describe, expect, it } from 'vitest';
import { accountLevel, currentStreak, dayKey, nextStreak, starsFor, xpGain } from '../src/index.ts';

describe('stars', () => {
  it.each([
    [1, 0, false, 3],
    [1, 1, false, 2],
    [2, 0, false, 2],
    [3, 2, false, 2],
    [4, 0, false, 1],
    [1, 0, true, 1],
  ])('attempt %i, %i hints, solution %s → %i★', (a, h, s, want) => {
    expect(starsFor(a, h, s)).toBe(want);
  });
});

describe('xp', () => {
  it('only additional stars give XP', () => {
    expect(xpGain(120, 0, 3)).toBe(120);
    expect(xpGain(40, 0, 2)).toBe(27);
    expect(xpGain(60, 2, 3)).toBe(20);
    expect(xpGain(60, 3, 1)).toBe(0);
  });
  it('account level every 200 XP', () => {
    expect(accountLevel(0)).toEqual({ level: 1, inLevel: 0, pct: 0 });
    expect(accountLevel(450)).toEqual({ level: 3, inLevel: 50, pct: 25 });
  });
});

describe('streak', () => {
  it('counts consecutive days, across month ends', () => {
    expect(nextStreak({ streak: 0, lastDay: null }, '2026-03-01')).toEqual({
      streak: 1,
      lastDay: '2026-03-01',
    });
    expect(nextStreak({ streak: 4, lastDay: '2026-02-28' }, '2026-03-01')).toEqual({
      streak: 5,
      lastDay: '2026-03-01',
    });
    expect(nextStreak({ streak: 4, lastDay: '2026-03-01' }, '2026-03-01').streak).toBe(4);
    expect(nextStreak({ streak: 4, lastDay: '2026-02-20' }, '2026-03-01').streak).toBe(1);
  });
  it('displays 0 once broken', () => {
    expect(currentStreak({ streak: 4, lastDay: '2026-02-27' }, '2026-03-01')).toBe(0);
    expect(currentStreak({ streak: 4, lastDay: '2026-02-28' }, '2026-03-01')).toBe(4);
  });
  it('uses the given time zone', () => {
    const d = new Date('2026-06-30T22:30:00Z');
    expect(dayKey(d, 'Europe/Bucharest')).toBe('2026-07-01');
    expect(dayKey(d, 'UTC')).toBe('2026-06-30');
    expect(dayKey(d, 'Not/AZone')).toBe('2026-06-30');
  });
});
