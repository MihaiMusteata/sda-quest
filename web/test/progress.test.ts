import { beforeEach, describe, expect, it } from 'vitest';
import { progress, totals } from '../src/progress/store.ts';

beforeEach(() => {
  localStorage.clear();
  progress.reset();
});

describe('progress store', () => {
  it('counts attempts and awards stars with the shared rules', () => {
    expect(progress.recordAttempt('liste-simple/adauga-inceput', false, 'x').attempt).toBe(1);
    const r = progress.recordAttempt('liste-simple/adauga-inceput', true, 'ok code');
    expect(r).toMatchObject({ attempt: 2, stars: 2, gain: 27 });
    expect(progress.level('liste-simple/adauga-inceput')).toMatchObject({
      stars: 2,
      bestCode: 'ok code',
    });
    expect(totals().stars).toBe(2);
    expect(totals().streak).toBe(1);
  });

  it('persists to localStorage', () => {
    progress.recordAttempt('liste-simple/lungime', true, 'c');
    expect(
      JSON.parse(localStorage.getItem('sdaquest.v2')!).levels['liste-simple/lungime'].stars,
    ).toBe(3);
  });

  it('server values overwrite local ones', () => {
    progress.recordAttempt('liste-simple/lungime', true, 'c');
    progress.applyServer({
      xp: 500,
      streak: 4,
      lastDay: '2026-01-01',
      levels: { 'liste-simple/lungime': { stars: 1, attempts: 9 } },
    });
    expect(progress.get().xp).toBe(500);
    expect(progress.level('liste-simple/lungime')).toMatchObject({
      stars: 1,
      attempts: 9,
      bestCode: 'c',
    });
  });

  it('lists guest levels to import', () => {
    progress.recordAttempt('liste-simple/lungime', true, 'code');
    expect(progress.solvedLocally()).toEqual([
      expect.objectContaining({ key: 'liste-simple/lungime', bestCode: 'code' }),
    ]);
  });
});
