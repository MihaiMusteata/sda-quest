// Language constructs of the supported subset.
import { describe, expect, it } from 'vitest';
import { run, type EngineLevel } from '../src/index.ts';
import { L1, L2, L3, L5, l1 } from './fixtures.ts';

const ok = (code: string, level: EngineLevel = L1) => {
  const r = run(code, level);
  expect(r.error).toBeNull();
  return r.result!;
};

describe('allocation forms', () => {
  it.each([
    ['new Node', 'Node* n = new Node;\nn->data = val;\nn->next = head;'],
    ['new Node()', 'Node* n = new Node();\nn->data = val;\nn->next = head;'],
    ['new Node{v, next}', 'Node* n = new Node{val, head};'],
    ['new struct Node', 'struct Node* n = new struct Node;\nn->val = val;\nn->urm = head;'],
    ['malloc', 'Node* n = (Node*)malloc(sizeof(Node));\nn->info = val;\nn->link = head;'],
    [
      'calloc',
      'Node* n = (struct Node*)calloc(1, sizeof(struct Node));\nn->valoare = val;\nn->next = head;',
    ],
    ['auto', 'auto n = new Node{val, nullptr};\nn->next = head;'],
  ])('%s', (_n, body) => {
    expect(ok(l1(body + '\nhead = n;')).ok).toBe(true);
  });

  it('new Node() zero-initialises, new Node leaves garbage', () => {
    const z = run(l1('Node* n = new Node();'), L1).steps.at(-1)!.nodes.at(-1)!;
    expect(z).toMatchObject({ data: 0, next: null });
    const g = run(l1('Node* n = new Node;'), L1).steps.at(-1)!.nodes.at(-1)!;
    expect(g).toMatchObject({ data: null, next: 'garbage' });
  });
});

describe('declarations and expressions', () => {
  it('multiple declarations, NULL / nullptr / 0 as null pointer', () => {
    const r = ok(
      l1('Node *a = NULL, *b = nullptr, *c = 0;\nif (a == b && b == c && !c) head = head;'),
    );
    expect(r.values).toEqual([3, 5, 8]);
  });

  it('(*p).next is the same as p->next', () => {
    expect(ok(l1('Node* n = new Node;\n(*n).data = val;\n(*n).next = head;\nhead = n;')).ok).toBe(
      true,
    );
  });

  it('arithmetic and compound assignment', () => {
    const r = run(
      l1(
        'int a = 7, b = 2;\na += 3;\na -= 1;\na *= 2;\na /= 3;\na %= 4;\nint c = -a + b * 3 - 10 / 3 % 2;',
      ),
      L1,
    );
    const ints = r.steps.at(-1)!.ints;
    expect(ints.find((i) => i.name === 'a')?.v).toBe(2); // ((7+3-1)*2/3)%4 = 6%4
    expect(ints.find((i) => i.name === 'c')?.v).toBe(3); // -2 + 6 - 1
  });

  it('prefix/postfix increment, ternary, comparisons, true/false, char literal', () => {
    const r = run(
      l1(
        "int a = 1;\nint b = a++;\nint c = ++a;\nint d = a >= 3 ? 10 : 20;\nbool e = true && !false;\nint f = 'A';\nint g = a <= 2 || a > 5 || a < 0;",
      ),
      L1,
    );
    const v = Object.fromEntries(r.steps.at(-1)!.ints.map((i) => [i.name, i.v]));
    expect(v).toMatchObject({ a: 3, b: 1, c: 3, d: 10, e: 1, f: 65, g: 0 });
  });

  it('cout / printf statements are skipped with an explanation', () => {
    const r = run(l1('cout << head->data << endl;\nprintf("%d", val);\nstd::cout << 1;'), L1);
    expect(r.error).toBeNull();
    expect(r.steps.filter((s) => s.caption.startsWith('Afișarea nu se vede')).length).toBe(3);
  });

  it('includes, using namespace and a re-declared struct are ignored', () => {
    const code = `#include <iostream>
using namespace std;
struct Node { int data; Node* next; };
void adaugaInceput(Node*& head, int val) {
  head = new Node{val, head};
}`;
    expect(run(code, L1).result?.ok).toBe(true);
  });

  it('comments are ignored and lines stay correct', () => {
    const r = run(l1('// line 2\n/* line 3\n line 4 */\nNode* p = NULL;\np->data = 1;'), L1);
    expect(r.error?.line).toBe(6);
  });
});

describe('control flow', () => {
  it('for loop with a pointer', () => {
    const code = `void adaugaFinal(Node*& head, int val) {
  Node* p;
  for (p = head; p->next != NULL; p = p->next) {}
  p->next = new Node{val, NULL};
}`;
    expect(ok(code, L2).ok).toBe(true);
  });

  it('for loop with a declaration, break and continue', () => {
    const code = `void adaugaFinal(Node*& head, int val) {
  Node* last = NULL;
  for (Node* p = head; ; p = p->next) {
    if (p->next != NULL) continue;
    last = p;
    break;
  }
  last->next = new Node{val, nullptr};
}`;
    expect(ok(code, L2).ok).toBe(true);
  });

  it('do-while', () => {
    const code = `void adaugaFinal(Node*& head, int val) {
  Node* p = head;
  do {
    if (p->next == NULL) break;
    p = p->next;
  } while (p != NULL);
  p->next = new Node{val, NULL};
}`;
    expect(ok(code, L2).ok).toBe(true);
  });

  it('if / else if / else', () => {
    const code = l1(
      'if (val < 0) head = NULL;\nelse if (val == 7) { head = new Node{val, head}; }\nelse head = NULL;',
    );
    expect(ok(code).ok).toBe(true);
  });

  it('early return in a void function', () => {
    expect(
      ok(
        'void stergePrimul(Node*& head) {\n  if (head == NULL) return;\n  Node* t = head;\n  head = t->next;\n  free(t);\n}',
        L3,
      ).ok,
    ).toBe(true);
  });

  it('delete NULL is a no-op', () => {
    const r = run(l1('Node* t = NULL;\ndelete t;\nhead = new Node{val, head};'), L1);
    expect(r.steps.some((s) => s.caption === 'Eliberarea lui NULL nu face nimic.')).toBe(true);
    expect(r.result?.ok).toBe(true);
  });
});

describe('pointers to pointers and helpers', () => {
  it('Node** walking with &(*pp)->next (insert at end)', () => {
    const code = `void adaugaFinal(Node*& head, int val) {
  Node** pp = &head;
  while (*pp != NULL) pp = &(*pp)->next;
  *pp = new Node{val, NULL};
}`;
    const r = run(code, L2);
    expect(r.result?.ok).toBe(true);
    const ref = r.steps
      .find((s) => s.ptrs.some((p) => p.to === 'ref'))!
      .ptrs.find((p) => p.name === 'pp')!;
    expect(ref.ref).toBe('head');
  });

  it('helper functions, reference and value parameters', () => {
    const code = `Node* creeaza(int v) {
  Node* n = new Node;
  n->data = v;
  n->next = NULL;
  return n;
}
void leaga(Node*& a, Node* b) {
  a->next = b;
}
void adaugaInceput(Node*& head, int val) {
  Node* nou = creeaza(val);
  leaga(nou, head);
  head = nou;
}`;
    const r = run(code, { ...L1, fn: 'adaugaInceput' });
    expect(r.result?.ok).toBe(true);
    expect(r.fn).toBe('adaugaInceput');
    expect(r.steps.some((s) => s.fn === 'creeaza' && s.depth === 1)).toBe(true);
    expect(r.steps.some((s) => s.caption === 'creeaza returnează un pointer spre nodul 7.')).toBe(
      true,
    );
  });

  it('recursion (reverse recursively)', () => {
    const code = `Node* rev(Node* p) {
  if (p == NULL || p->next == NULL) return p;
  Node* rest = rev(p->next);
  p->next->next = p;
  p->next = NULL;
  return rest;
}
void inverseaza(Node*& head) {
  head = rev(head);
}`;
    expect(run(code, L5).result?.ok).toBe(true);
  });

  it('the last function is the entry point when no name is given', () => {
    const code =
      'int unu() { return 1; }\nvoid f(Node*& head, int val) {\n  if (unu()) head = new Node{val, head};\n}';
    expect(run(code, L1).result?.ok).toBe(true);
  });
});

describe('trace', () => {
  it('snapshots are deterministic', () => {
    const a = run(l1('Node* n = new Node{val, head};\nhead = n;'), L1);
    const b = run(l1('Node* n = new Node{val, head};\nhead = n;'), L1);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('every snapshot is independent (later steps do not mutate earlier ones)', () => {
    const r = run(
      'void stergePrimul(Node*& head) {\n  Node* t = head;\n  head = head->next;\n  delete t;\n}',
      L3,
    );
    expect(r.steps[0]!.nodes.every((n) => !n.freed)).toBe(true);
    expect(r.steps.at(-1)!.nodes.find((n) => n.id === 1)?.freed).toBe(true);
    expect(r.steps[0]!.head).toBe(1);
    expect(r.steps.at(-1)!.head).toBe(2);
  });

  it('kinds and lines: start, stmt, cond, free', () => {
    const r = run(
      'void stergePrimul(Node*& head) {\n  if (head == NULL) return;\n  Node* t = head;\n  head = head->next;\n  delete t;\n}',
      L3,
    );
    expect(r.steps.map((s) => [s.kind, s.line])).toEqual([
      ['start', 0],
      ['cond', 2],
      ['stmt', 3],
      ['stmt', 4],
      ['free', 5],
    ]);
    expect(r.steps.at(-1)!.caption).toBe('Nodul 4 este eliberat din memorie.');
    expect(r.steps.at(-1)!.highlight).toEqual([1]);
  });

  it('variables are listed as pointers (with targets) and ints', () => {
    const s = run(l1('Node* p = head->next;\nint k = 4;\nNode* g;'), L1).steps.at(-1)!;
    expect(s.ptrs).toEqual([
      { name: 'head', to: 1, root: true },
      { name: 'p', to: 2 },
      { name: 'g', to: 'garbage' },
    ]);
    expect(s.ints).toEqual([
      { name: 'val', v: 7 },
      { name: 'k', v: 4 },
    ]);
  });

  it('variables leave scope after their block ends', () => {
    const s = run(l1('if (head) {\n  Node* tmp = head;\n}\nval = 1;'), L1).steps.at(-1)!;
    expect(s.ptrs.map((p) => p.name)).toEqual(['head']);
  });

  it('empty starting list', () => {
    const r = run(l1('head = new Node{val, head};'), { ...L1, list: [], expect: [7] });
    expect(r.result?.ok).toBe(true);
    expect(r.steps[0]!.head).toBeNull();
  });
});
