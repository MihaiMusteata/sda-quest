// Pure helpers for the class report: students × levels matrix, error ranking, CSV.
import { allLevels, levelKey, levelNumber, type Level } from '@sda/content';
import { ERROR_KIND_LABELS, type ErrorKind } from '@sda/engine';
import type { ErrorRow, ProgressRow } from './api.ts';

export interface StudentRow {
  userId: string;
  name: string;
  xp: number;
  cells: Record<string, { stars: number; attempts: number }>;
  totalStars: number;
}

export function buildMatrix(rows: ProgressRow[]): StudentRow[] {
  const by = new Map<string, StudentRow>();
  for (const r of rows) {
    const s =
      by.get(r.user_id) ??
      ({
        userId: r.user_id,
        name: r.display_name || 'Fără nume',
        xp: r.xp,
        cells: {},
        totalStars: 0,
      } as StudentRow);
    if (r.level_id) {
      s.cells[r.level_id] = { stars: r.stars, attempts: Number(r.attempts) };
      s.totalStars += r.stars;
    }
    by.set(r.user_id, s);
  }
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name, 'ro'));
}

export const errorLabel = (k: string) => ERROR_KIND_LABELS[k as ErrorKind] ?? k;

export interface LevelErrors {
  level: Level;
  total: number;
  kinds: { kind: string; label: string; attempts: number; students: number }[];
}

/** Errors grouped by level (course order), most frequent kind first. */
export function errorsByLevel(rows: ErrorRow[]): LevelErrors[] {
  const out: LevelErrors[] = [];
  for (const level of allLevels()) {
    const k = levelKey(level);
    const kinds = rows
      .filter((r) => r.level_id === k)
      .map((r) => ({
        kind: r.error_kind,
        label: errorLabel(r.error_kind),
        attempts: Number(r.attempts),
        students: Number(r.students),
      }))
      .sort((a, b) => b.attempts - a.attempts);
    if (kinds.length) out.push({ level, total: kinds.reduce((a, x) => a + x.attempts, 0), kinds });
  }
  return out;
}

/** Most frequent error kinds across the whole class. */
export function topErrors(rows: ErrorRow[], n = 5) {
  const m = new Map<string, number>();
  for (const r of rows) m.set(r.error_kind, (m.get(r.error_kind) ?? 0) + Number(r.attempts));
  return [...m.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([kind, attempts]) => ({ kind, label: errorLabel(kind), attempts }));
}

const cell = (v: string | number) => {
  const s = String(v);
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV for Excel (Romanian locale): `;` separator, UTF-8 BOM so diacritics survive. */
export function toCsv(students: StudentRow[]): string {
  const levels = allLevels();
  const head = [
    'Student',
    'XP',
    'Stele total',
    ...levels.flatMap((l) => [
      `${l.moduleId} ${levelNumber(l)} stele`,
      `${l.moduleId} ${levelNumber(l)} încercări`,
    ]),
  ];
  const lines = students.map((s) => [
    s.name,
    s.xp,
    s.totalStars,
    ...levels.flatMap((l) => {
      const c = s.cells[levelKey(l)];
      return [c?.stars ?? 0, c?.attempts ?? 0];
    }),
  ]);
  return '﻿' + [head, ...lines].map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
}

export function downloadCsv(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
