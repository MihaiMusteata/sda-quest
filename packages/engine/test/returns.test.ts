// `return expr;`, multiple root pointers (stack top, queue front/rear) and evaluation.
import { describe, expect, it } from 'vitest';
import { evaluate, pointerColors, run, verdictOf, type EngineLevel } from '../src/index.ts';

const LEN: EngineLevel = {
  list: [3, 5, 8, 2],
  params: [{ kind: 'list', name: 'head' }],
  expect: [3, 5, 8, 2],
  returns: { type: 'int', expect: 4 },
};
const FIND_B: EngineLevel = {
  list: [3, 5, 8],
  params: [
    { kind: 'list', name: 'head' },
    { kind: 'int', name: 'x', value: 8 },
  ],
  expect: [3, 5, 8],
  returns: { type: 'bool', expect: true },
};
const FIND_P: EngineLevel = { ...FIND_B, returns: { type: 'ptr', expect: 2 } };

describe('return values', () => {
  it('int: list length', () => {
    const code =
      'int lungime(Node* head) {\n  int n = 0;\n  while (head != NULL) {\n    n++;\n    head = head->next;\n  }\n  return n;\n}';
    const r = run(code, LEN);
    expect(r.result?.ok).toBe(true);
    expect(r.result?.returned).toEqual({ t: 'int', v: 4 });
    expect(r.steps.at(-1)!.caption).toBe('Funcția returnează 4.');
  });

  it('int: off by one is a wrong return', () => {
    const code =
      'int lungime(Node* head) {\n  int n = 0;\n  Node* p = head;\n  while (p->next != NULL) { n++; p = p->next; }\n  return n;\n}';
    const r = run(code, LEN);
    expect(r.result?.returnOk).toBe(false);
    expect(r.result?.returnMsg).toBe('Funcția a returnat 3, dar trebuia 4.');
    expect(verdictOf(r)).toMatchObject({ verdict: 'wrong_list', errorKind: 'wrong_return' });
  });

  it('missing return in a non-void function', () => {
    const r = run('int lungime(Node* head) {\n  int n = 0;\n}', LEN);
    expect(r.result?.returnMsg).toBe('Funcția nu a returnat nicio valoare.');
  });

  it('bool: find x', () => {
    const code =
      'bool cauta(Node* head, int x) {\n  for (Node* p = head; p; p = p->next)\n    if (p->data == x) return true;\n  return false;\n}';
    expect(run(code, FIND_B).result?.ok).toBe(true);
    const r = run(code, {
      ...FIND_B,
      params: [FIND_B.params[0]!, { kind: 'int', name: 'x', value: 4 }],
      returns: { type: 'bool', expect: false },
    });
    expect(r.result?.ok).toBe(true);
    expect(r.steps.at(-1)!.caption).toBe('Funcția returnează false.');
  });

  it('bool returned as int 0/1 is accepted', () => {
    const code =
      'bool cauta(Node* head, int x) {\n  Node* p = head;\n  while (p != NULL && p->data != x) p = p->next;\n  return p != NULL;\n}';
    expect(run(code, FIND_B).result?.ok).toBe(true);
  });

  it('Node*: find x returns a pointer to the node', () => {
    const code =
      'Node* cauta(Node* head, int x) {\n  Node* p = head;\n  while (p != NULL && p->data != x) p = p->next;\n  return p;\n}';
    const r = run(code, FIND_P);
    expect(r.result?.ok).toBe(true);
    expect(r.result?.returned).toEqual({ t: 'ptr', to: 3 });
    const wrong = run('Node* cauta(Node* head, int x) {\n  return head;\n}', FIND_P);
    expect(wrong.result?.returnMsg).toBe('Funcția a returnat nodul 3, dar trebuia nodul 8.');
  });

  it('Node*: returning NULL when not found', () => {
    const lvl: EngineLevel = {
      ...FIND_P,
      params: [FIND_P.params[0]!, { kind: 'int', name: 'x', value: 9 }],
      returns: { type: 'ptr', expect: null },
    };
    expect(run('Node* cauta(Node* head, int x) {\n  return NULL;\n}', lvl).result?.ok).toBe(true);
  });
});

describe('stacks and queues (several root pointers)', () => {
  const POP: EngineLevel = {
    list: [9, 4, 1],
    params: [{ kind: 'list', name: 'top' }],
    expect: [4, 1],
    returns: { type: 'int', expect: 9 },
  };
  it('pop: returns the value, frees the node', () => {
    const code =
      'int pop(Node*& top) {\n  Node* t = top;\n  int v = t->data;\n  top = top->next;\n  delete t;\n  return v;\n}';
    const r = run(code, POP);
    expect(r.result?.ok).toBe(true);
    expect(r.steps.at(-1)!.ptrs[0]).toEqual({ name: 'top', to: 2, root: true });
  });

  const ENQ: EngineLevel = {
    list: [2, 6],
    params: [
      { kind: 'list', name: 'front' },
      { kind: 'ptr', name: 'rear', at: 'last' },
      { kind: 'int', name: 'val', value: 5 },
    ],
    expect: [2, 6, 5],
    expectPtrs: { rear: 'last' },
  };
  it('enqueue: rear must move to the new node', () => {
    const good =
      'void enqueue(Node*& front, Node*& rear, int val) {\n  Node* n = new Node{val, NULL};\n  if (rear == NULL) front = rear = n;\n  else { rear->next = n; rear = n; }\n}';
    const r = run(good, ENQ);
    expect(r.result?.ok).toBe(true);
    expect(r.steps[0]!.ptrs.map((p) => p.name)).toEqual(['front', 'rear', 'n'].slice(0, 2));
    const bad =
      'void enqueue(Node*& front, Node*& rear, int val) {\n  Node* n = new Node{val, NULL};\n  rear->next = n;\n}';
    const rb = run(bad, ENQ);
    expect(rb.result?.listOk).toBe(true);
    expect(rb.result?.ptrIssues).toEqual([
      { name: 'rear', msg: 'rear trebuia să indice spre nodul 5, dar indică spre nodul 6.' },
    ]);
    expect(verdictOf(rb).errorKind).toBe('wrong_pointer');
  });

  it('enqueue into an empty queue', () => {
    const good =
      'void enqueue(Node*& front, Node*& rear, int val) {\n  Node* n = new Node{val, NULL};\n  if (rear == NULL) front = rear = n;\n  else { rear->next = n; rear = n; }\n}';
    expect(run(good, { ...ENQ, list: [], expect: [5] }).result?.ok).toBe(true);
  });

  it('a by-value second root is shown under a caller name', () => {
    const r = run('void enqueue(Node*& front, Node* rear, int val) {\n  rear = NULL;\n}', ENQ);
    expect(r.steps.at(-1)!.ptrs.map((p) => p.name)).toEqual(['front', 'rear_apelant', 'rear']);
  });
});

describe('evaluate()', () => {
  const base = {
    level: { list: [], params: [], expect: [1] } as EngineLevel,
    returned: null,
    error: null,
  };
  it('detects a freed node still in the list', () => {
    const r = evaluate({
      ...base,
      nodes: [{ id: 1, data: 1, next: null, freed: true }],
      roots: [{ name: 'head', spec: 'head', main: true, to: 1 }],
    });
    expect(r.evalErr?.kind).toBe('freed_in_list');
  });
  it('detects a garbage head', () => {
    const r = evaluate({
      ...base,
      nodes: [],
      roots: [{ name: 'head', spec: 'head', main: true, to: 'garbage' }],
    });
    expect(r.evalErr?.kind).toBe('garbage_next');
  });
  it('a self-loop is a cycle', () => {
    const r = evaluate({
      ...base,
      nodes: [{ id: 1, data: 1, next: 1, freed: false }],
      roots: [{ name: 'head', spec: 'head', main: true, to: 1 }],
    });
    expect(r.evalErr).toMatchObject({ kind: 'cycle', node: 1 });
    expect(r.leaks).toEqual([]);
  });
  it('nodes reachable through prev are not leaks', () => {
    const r = evaluate({
      ...base,
      nodes: [
        { id: 1, data: 1, next: null, prev: 2, freed: false },
        { id: 2, data: 0, next: null, prev: null, freed: false },
      ],
      roots: [{ name: 'head', spec: 'head', main: true, to: 1 }],
    });
    expect(r.leaks).toEqual([]);
  });
});

describe('pointer colours', () => {
  it('head is 0, then declaration order', () => {
    const m = pointerColors(
      'void f(Node*& cap, int v) {\n  Node* nou = new Node;\n  Node *a, *b;\n  for (Node* p = cap; p; p = p->next) {}\n}',
    );
    expect(m).toMatchObject({ cap: 0, head: 0, nou: 1, a: 2, b: 3, p: 4, '*cap': 0 });
  });
  it('colours cycle after 5 pointers and ignore function names', () => {
    const m = pointerColors(
      'Node* g(Node* x) { return x; }\nvoid f(Node*& h) { Node *a,*b,*c,*d,*e,*z; }',
    );
    expect(m.g).toBeUndefined();
    expect(m.x).toBe(0);
    expect(m.a).toBe(1);
    expect(m.z).toBe(1);
  });
  it('survives code that does not tokenize', () => {
    expect(pointerColors('void f(Node* h) { @ }')).toEqual({ head: 0, lista: 0 });
  });
});

describe('initialSnapshot()', () => {
  it('matches the first step of a real run', async () => {
    const { initialSnapshot } = await import('../src/index.ts');
    const lvl: EngineLevel = {
      list: [2, 6],
      params: [
        { kind: 'list', name: 'front' },
        { kind: 'ptr', name: 'rear', at: 'last' },
        { kind: 'int', name: 'val', value: 5 },
      ],
      expect: [2, 6],
    };
    const s0 = run('void f(Node*& front, Node*& rear, int val) {}', lvl).steps[0]!;
    const i0 = initialSnapshot(lvl);
    expect({ ...i0, fn: s0.fn }).toEqual(s0);
    expect(initialSnapshot({ ...lvl, list: [] }).head).toBeNull();
  });
});
