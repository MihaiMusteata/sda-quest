import { describe, expect, it } from 'vitest';
import {
  allLevels,
  getLevel,
  getLevelByKey,
  levelNumber,
  maxStars,
  nextLevel,
  parseBlocks,
  parseInline,
  runLevel,
  toPlain,
  visualizerOf,
} from '../src/index.ts';
import { levelSchema, restrictedMarkdown } from '../src/schema.ts';

describe('registry', () => {
  it('finds levels by module/id and by key', () => {
    const l = getLevel('liste-simple', 'adauga-inceput')!;
    expect(l.title).toBe('Adaugă la început');
    expect(getLevelByKey('liste-simple/adauga-inceput')).toBe(l);
    expect(getLevelByKey('nope')).toBeUndefined();
    expect(levelNumber(l)).toBe(1);
  });

  it('nextLevel crosses modules and ends with null', () => {
    const all = allLevels();
    const lastOfM1 = all.filter((l) => l.moduleId === 'liste-simple').at(-1)!;
    expect(nextLevel(lastOfM1)?.moduleId).toBe('stive-cozi');
    expect(nextLevel(all.at(-1)!)).toBeNull();
  });

  it('visualizer comes from the level or the module', () => {
    expect(visualizerOf(getLevel('liste-simple', 'lungime')!)).toBe('linked-list');
    expect(visualizerOf(getLevel('stive-cozi', 'pop')!)).toBe('stack');
    expect(visualizerOf(getLevel('stive-cozi', 'enqueue')!)).toBe('queue');
  });

  it('maxStars = 3 per available level', () => {
    expect(maxStars()).toBe(allLevels().length * 3);
  });
});

describe('hidden cases', () => {
  it('a constant answer fails on a hidden case', () => {
    const l = getLevel('liste-simple', 'cauta')!;
    const r = runLevel('bool cauta(Node* head, int x) {\n  return true;\n}', l);
    expect(r.main.result?.ok).toBe(true);
    expect(r.ok).toBe(false);
    expect(r.failedCase?.note).toBe('o valoare care nu există');
    expect(r.failedCase?.message).toBe(
      'Funcția a returnat true, dar trebuia false pentru o valoare care nu există (3 → 5 → 8 → 2; x = 4).',
    );
    expect(r.verdict.errorKind).toBe('wrong_return');
  });

  it('a solution that crashes on the empty list is reported', () => {
    const l = getLevel('liste-simple', 'adauga-final')!;
    const code = `void adaugaFinal(Node*& head, int val) {
    Node* p = head;
    while (p->next != NULL) p = p->next;
    p->next = new Node{val, NULL};
}`;
    const r = runLevel(code, l);
    expect(r.ok).toBe(false);
    expect(r.failedCase?.message).toContain(
      'Codul tău se oprește cu o eroare pentru o listă goală (lista goală)',
    );
    expect(r.verdict.verdict).toBe('runtime_error');
  });
});

describe('restricted markdown', () => {
  it('parses bold, code and paragraphs', () => {
    expect(parseInline('a **b** `c->d` e')).toEqual([
      { t: 'text', v: 'a ' },
      { t: 'b', v: 'b' },
      { t: 'text', v: ' ' },
      { t: 'code', v: 'c->d' },
      { t: 'text', v: ' e' },
    ]);
    expect(parseBlocks('unu\ndoi\n\ntrei')).toHaveLength(2);
    expect(toPlain('**x** `y`')).toBe('x y');
  });

  it('rejects HTML and unbalanced markers', () => {
    expect(restrictedMarkdown.safeParse('<b>x</b>').success).toBe(false);
    expect(restrictedMarkdown.safeParse('`x').success).toBe(false);
    expect(restrictedMarkdown.safeParse('**x').success).toBe(false);
    expect(restrictedMarkdown.safeParse('x < 5 și `a**b`').success).toBe(true);
  });

  it('schema rejects a boss level without boss: true', () => {
    const l = { ...getLevel('liste-simple', 'inverseaza')!, boss: undefined };
    expect(levelSchema.safeParse(l).success).toBe(false);
  });
});
