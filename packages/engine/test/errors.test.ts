// One test per error kind: right kind, Romanian message and line number.
import { describe, expect, it } from 'vitest';
import { ERROR_KIND_LABELS, run } from '../src/index.ts';
import { L1, L2, L3, l1 } from './fixtures.ts';

const err = (code: string, level = L1, opts = {}) => run(code, level, opts).error;

describe('compile errors', () => {
  it('unknown character', () => {
    const e = err(l1('int a = 3 @ 4;'));
    expect(e).toMatchObject({ kind: 'unknown_char', phase: 'compile', line: 2 });
    expect(e?.message).toBe('Caracter necunoscut „@”');
  });

  it('unknown symbol (undeclared variable), even in code that never runs', () => {
    const e = err(l1('if (head == NULL) {\n  q = head;\n}'));
    expect(e).toMatchObject({ kind: 'unknown_symbol', line: 3 });
    expect(e?.message).toBe('„q” nu este declarat');
  });

  it('unknown function', () => {
    expect(err(l1('afiseaza(head);'))).toMatchObject({ kind: 'unknown_symbol', line: 2 });
  });

  it('missing semicolon is reported on the line that lacks it', () => {
    const e = err(l1('Node* p = head\nhead = p;'));
    expect(e).toMatchObject({ kind: 'missing_semicolon', line: 2 });
    expect(e?.message).toContain('Lipsește „;”');
  });

  it('missing closing brace', () => {
    const e = err('void adaugaInceput(Node*& head, int val) {\n  if (head) {\n    head = head;\n');
    expect(e).toMatchObject({ kind: 'missing_brace' });
    expect(e?.message).toBe('Lipsește acolada de închidere „}”');
  });

  it('extra closing brace', () => {
    expect(err(l1('head = head;') + '\n}')).toMatchObject({ kind: 'syntax', line: 4 });
  });

  it('nonexistent field lists the real fields', () => {
    const e = err(l1('head->urmatorul = NULL;'));
    expect(e).toMatchObject({ kind: 'unknown_field', line: 2 });
    expect(e?.message).toBe('Structura Node nu are câmpul „urmatorul” (are doar data și next)');
  });

  it('"." used instead of "->"', () => {
    const e = err(l1('head.next = NULL;'));
    expect(e).toMatchObject({ kind: 'dot_instead_of_arrow', line: 2 });
    expect(e?.message).toBe('Pentru pointeri folosește „->”, nu „.” (ex: head->next)');
  });

  it('changed signature: wrong parameter count', () => {
    const e = err('void adaugaInceput(Node*& head) {\n}');
    expect(e).toMatchObject({ kind: 'signature', line: 1 });
    expect(e?.message).toBe('Funcția trebuie să aibă 2 parametri, ca în semnătura inițială');
  });

  it('changed signature: int instead of pointer', () => {
    expect(err('void adaugaInceput(int head, int val) {\n}')).toMatchObject({ kind: 'signature' });
  });

  it('changed signature: returns a value when void is required', () => {
    expect(err('int adaugaInceput(Node*& head, int val) {\n return 0;\n}')).toMatchObject({
      kind: 'signature',
    });
  });

  it('unsupported constructs give a clear message', () => {
    expect(err(l1('int v[3];'))).toMatchObject({ kind: 'unsupported' });
    expect(err(l1('int* q;'))).toMatchObject({ kind: 'unsupported' });
    expect(err(l1('Node n;'))).toMatchObject({ kind: 'unsupported' });
    expect(err(l1('double d = 1.5;'))).toMatchObject({ kind: 'unsupported' });
  });

  it('break outside a loop', () => {
    expect(err(l1('break;'))).toMatchObject({ kind: 'syntax', line: 2 });
  });

  it('no function at all', () => {
    expect(err('head = NULL;')).toMatchObject({ kind: 'syntax' });
  });
});

describe('runtime errors', () => {
  it('segfault on a NULL pointer field access', () => {
    const r = run(l1('Node* p = NULL;\np->data = 3;'), L1);
    expect(r.error).toMatchObject({ kind: 'segfault', phase: 'runtime', line: 3, ptr: 'p' });
  });

  it('segfault walking past the end (while (p->next) with p NULL)', () => {
    const r = run(
      'void stergePrimul(Node*& head) {\n  Node* p = NULL;\n  while (p->next != NULL) p = p->next;\n}',
      L3,
    );
    expect(r.error).toMatchObject({ kind: 'segfault', line: 3 });
  });

  it('segfault dereferencing a NULL Node**', () => {
    const r = run(
      'void adaugaInceput(Node** head, int val) {\n  Node** pp = NULL;\n  *pp = NULL;\n}',
      L1,
    );
    expect(r.error).toMatchObject({ kind: 'segfault', line: 3 });
  });

  it('uninitialised pointer', () => {
    const e = err(l1('Node* p;\np->data = 1;'));
    expect(e).toMatchObject({ kind: 'uninit_pointer', line: 3, ptr: 'p' });
    expect(e?.message).toBe('Pointer neinițializat: p indică spre o adresă la întâmplare');
  });

  it('uninitialised int', () => {
    expect(err(l1('int k;\nk++;'))).toMatchObject({ kind: 'uninit_value', line: 3 });
  });

  it('comparison with an uninitialised next', () => {
    const e = err(l1('Node* nou = new Node;\nif (nou->next == NULL) head = nou;'));
    expect(e).toMatchObject({ kind: 'garbage_compare', line: 3 });
    expect(e?.message).toBe(
      'Comparație cu un pointer neinițializat în „nou->next == NULL” — ai uitat să setezi next = NULL?',
    );
  });

  it('use after free', () => {
    expect(err(l1('Node* t = head;\ndelete t;\nval = t->data;'))).toMatchObject({
      kind: 'use_after_free',
      line: 4,
    });
  });

  it('double free', () => {
    const e = err(l1('Node* t = head;\nhead = head->next;\ndelete t;\nfree(t);'));
    expect(e).toMatchObject({ kind: 'double_free', line: 5 });
    expect(e?.message).toBe('Double free: nodul 3 a fost deja eliberat');
  });

  it('freeing an uninitialised pointer', () => {
    expect(err(l1('Node* t;\ndelete t;'))).toMatchObject({ kind: 'uninit_pointer', line: 3 });
  });

  it('infinite loop with the default limit of 500 steps', () => {
    const r = run(l1('Node* p = head;\nwhile (p != NULL) {\n  val++;\n}'), L1);
    expect(r.error).toMatchObject({ kind: 'infinite_loop', line: 4 });
    expect(r.error?.message).toContain('500');
  });

  it('the step limit is configurable', () => {
    const r = run(l1('int i = 0;\nwhile (i < 100) i++;'), L1, { maxSteps: 50 });
    expect(r.error?.kind).toBe('infinite_loop');
    expect(
      run(l1('int i = 0;\nwhile (i < 100) i++;\nNode* nou = new Node{val, head};\nhead = nou;'), L1)
        .result?.ok,
    ).toBe(true);
  });

  it('runaway recursion', () => {
    const code =
      'void f(Node* p) {\n  f(p);\n}\nvoid adaugaInceput(Node*& head, int val) {\n  f(head);\n}';
    expect(err(code, { ...L1, fn: 'adaugaInceput' }, { maxSteps: 100000 })).toMatchObject({
      kind: 'stack_overflow',
    });
  });

  it('too many allocations', () => {
    const code = l1('while (true) {\n  Node* n = new Node();\n  n->next = head;\n  head = n;\n}');
    expect(err(code, L1, { maxSteps: 100000 })).toMatchObject({ kind: 'memory_limit', line: 3 });
  });

  it('type errors: number into a pointer, pointer into an int', () => {
    expect(err(l1('Node* p = 5;'))).toMatchObject({ kind: 'type_error' });
    expect(err(l1('int k = head;'))).toMatchObject({ kind: 'type_error' });
    expect(err(l1('head = head + 1;'))).toMatchObject({ kind: 'type_error' });
    expect(err(l1('head++;'))).toMatchObject({ kind: 'type_error' });
    expect(err(l1('head->data = head;'))).toMatchObject({ kind: 'type_error' });
  });

  it('division by zero', () => {
    expect(err(l1('int z = 0;\nval = val / z;'))).toMatchObject({ kind: 'div_zero', line: 3 });
  });

  it('the error snapshot keeps local variables and highlights nodes', () => {
    const r = run(l1('Node* t = head;\ndelete t;\nt->data = 1;'), L2);
    const last = r.steps[r.steps.length - 1]!;
    expect(last.kind).toBe('error');
    expect(last.line).toBe(4);
    expect(last.ptrs.map((p) => p.name)).toContain('t');
    expect(last.highlight).toEqual([1]);
  });
});

describe('error labels', () => {
  it('every kind has a Romanian label for the teacher dashboard', () => {
    for (const label of Object.values(ERROR_KIND_LABELS)) expect(label.length).toBeGreaterThan(3);
  });
});
