import { describe, expect, it } from 'vitest';
import { buildMatrix, errorsByLevel, toCsv, topErrors } from '../src/teacher/report.ts';

const rows = [
  {
    user_id: 'b',
    display_name: 'Ștefan',
    level_id: 'liste-simple/adauga-inceput',
    stars: 3,
    attempts: 1,
    xp: 40,
  },
  {
    user_id: 'b',
    display_name: 'Ștefan',
    level_id: 'liste-simple/lungime',
    stars: 0,
    attempts: 4,
    xp: 40,
  },
  { user_id: 'a', display_name: 'Ana', level_id: null, stars: 0, attempts: 0, xp: 0 },
];

describe('teacher report', () => {
  it('builds a students × levels matrix sorted by name (Romanian collation)', () => {
    const m = buildMatrix(rows);
    expect(m.map((s) => s.name)).toEqual(['Ana', 'Ștefan']);
    expect(m[1]!.cells['liste-simple/lungime']).toEqual({ stars: 0, attempts: 4 });
    expect(m[1]!.totalStars).toBe(3);
  });

  it('ranks error kinds per level and overall with Romanian labels', () => {
    const e = [
      { level_id: 'liste-simple/adauga-final', error_kind: 'segfault', attempts: 7, students: 3 },
      {
        level_id: 'liste-simple/adauga-final',
        error_kind: 'garbage_next',
        attempts: 10,
        students: 4,
      },
      { level_id: 'liste-simple/adauga-inceput', error_kind: 'segfault', attempts: 2, students: 1 },
    ];
    const by = errorsByLevel(e);
    expect(by.map((x) => x.level.id)).toEqual(['adauga-inceput', 'adauga-final']);
    expect(by[1]!.kinds[0]).toMatchObject({
      kind: 'garbage_next',
      label: 'next neinițializat la final',
    });
    expect(topErrors(e)[0]).toEqual({
      kind: 'garbage_next',
      label: 'next neinițializat la final',
      attempts: 10,
    });
    expect(topErrors(e)[1]).toMatchObject({ kind: 'segfault', attempts: 9 });
  });

  it('exports CSV with BOM, semicolons and quoting', () => {
    const csv = toCsv(buildMatrix([{ ...rows[0]!, display_name: 'Pop; "Ion"' }]));
    expect(
      csv.startsWith('﻿Student;XP;Stele total;liste-simple 1 stele;liste-simple 1 încercări'),
    ).toBe(true);
    expect(csv).toContain('"Pop; ""Ion""";40;3;3;1');
  });
});
