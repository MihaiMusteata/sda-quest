// Every scenario of docs/reference/prototype.html must behave the same.
import { describe, expect, it } from 'vitest';
import { run, verdictOf } from '../src/index.ts';
import {
  L1,
  L1_DEMO,
  L1_REF,
  L2,
  L2_REF,
  L3,
  L3_REF,
  L4,
  L4_REF,
  L5,
  L5_REF,
  l1,
} from './fixtures.ts';

describe('prototype levels: reference solutions', () => {
  it.each([
    ['L1 add at start', L1_REF, L1],
    ['L2 add at end', L2_REF, L2],
    ['L3 delete first', L3_REF, L3],
    ['L4 insert after x', L4_REF, L4],
    ['L5 reverse', L5_REF, L5],
  ])('%s is correct', (_n, code, level) => {
    const r = run(code, level);
    expect(r.error).toBeNull();
    expect(r.result?.ok).toBe(true);
    expect(r.result?.values).toEqual(level.expect);
    expect(verdictOf(r).verdict).toBe('ok');
  });
});

describe('level 1 demo scenario (insert at end instead of start)', () => {
  const r = run(L1_DEMO, L1);
  it('runs without error but produces the wrong list', () => {
    expect(r.error).toBeNull();
    expect(r.result?.values).toEqual([3, 5, 8, 7]);
    expect(r.result?.listOk).toBe(false);
    expect(r.result?.leaks).toEqual([]);
    expect(verdictOf(r)).toEqual({
      verdict: 'wrong_list',
      errorKind: 'wrong_list',
      errorLine: null,
    });
  });
  it('the new node (7) travels to the end of the main row', () => {
    const last = r.steps[r.steps.length - 1]!;
    const seven = last.nodes.find((n) => n.data === 7)!;
    const eight = last.nodes.find((n) => n.data === 8)!;
    expect(eight.next).toBe(seven.id);
    expect(last.head).toBe(r.steps[0]!.head);
  });
  it('records conditions with the prototype captions', () => {
    const conds = r.steps.filter((s) => s.kind === 'cond');
    expect(conds.map((c) => c.caption)).toEqual([
      'Condiția „p->next != NULL” este adevărată — repetăm.',
      'Condiția „p->next != NULL” este adevărată — repetăm.',
      'Condiția „p->next != NULL” este falsă — ieșim din buclă.',
    ]);
    expect(conds.every((c) => c.line === 7)).toBe(true);
  });
  it('captions match the prototype wording', () => {
    const caps = r.steps.map((s) => s.caption);
    expect(caps[0]).toBe('Starea inițială a listei.');
    expect(caps[1]).toBe(
      'Se alocă un nod nou în memorie. Se declară nou, care indică spre nodul ?.',
    );
    expect(caps[2]).toBe('Nodul primește valoarea 7 în câmpul data.');
    expect(caps[3]).toBe('Legătura next a nodului 7 indică acum spre NULL.');
    expect(caps[caps.length - 1]).toBe('Legătura next a nodului 8 indică acum spre nodul 7.');
  });
});

describe('typical wrong answers', () => {
  it('wrong order: head = nou before nou->next = head creates a cycle', () => {
    const r = run(
      l1('Node* nou = new Node;\nnou->data = val;\nhead = nou;\nnou->next = head;'),
      L1,
    );
    expect(r.result?.evalErr?.kind).toBe('cycle');
    expect(verdictOf(r).verdict).toBe('eval_error');
    // the original list is lost
    expect(r.result?.leaks.length).toBe(3);
  });

  it('forgetting head = nou leaves the list unchanged and leaks the node', () => {
    const r = run(l1('Node* nou = new Node;\nnou->data = val;\nnou->next = head;'), L1);
    expect(r.result?.values).toEqual([3, 5, 8]);
    expect(r.result?.leaks.length).toBe(1);
  });

  it('head passed by value: change is not visible to the caller', () => {
    const code = `void adaugaInceput(Node* head, int val) {
  Node* nou = new Node;
  nou->data = val;
  nou->next = head;
  head = nou;
}`;
    const r = run(code, L1);
    expect(r.error).toBeNull();
    expect(r.result?.values).toEqual([3, 5, 8]);
    expect(r.result?.listOk).toBe(false);
    expect(r.result?.leaks.length).toBe(1);
    const last = r.steps[r.steps.length - 1]!;
    expect(last.ptrs.map((p) => p.name)).toEqual(['lista', 'head', 'nou']);
    expect(last.ptrs.find((p) => p.name === 'lista')?.root).toBe(true);
  });

  it('Node** head works with (*head)', () => {
    const code = `void adaugaInceput(Node** head, int val) {
  Node* nou = (Node*)malloc(sizeof(Node));
  nou->data = val;
  nou->next = *head;
  *head = nou;
}`;
    const r = run(code, L1);
    expect(r.result?.ok).toBe(true);
    const last = r.steps[r.steps.length - 1]!;
    expect(last.ptrs.map((p) => p.name)).toEqual(['*head', 'nou']);
  });

  it('uninitialised next at the end is reported (garbage)', () => {
    const code = `void adaugaFinal(Node*& head, int val) {
  Node* nou = new Node;
  nou->data = val;
  Node* p = head;
  while (p->next != NULL) p = p->next;
  p->next = nou;
}`;
    const r = run(code, L2);
    expect(r.error).toBeNull();
    expect(r.result?.evalErr?.kind).toBe('garbage_next');
    expect(r.result?.evalErr?.msg).toContain('next neinițializat');
  });

  it('deleting the first node without free is a memory leak', () => {
    const r = run('void stergePrimul(Node*& head) {\n  head = head->next;\n}', L3);
    expect(r.result?.listOk).toBe(true);
    expect(r.result?.ok).toBe(false);
    expect(r.result?.leaks).toHaveLength(1);
    expect(verdictOf(r).verdict).toBe('leak');
  });

  it('use after free: freeing before advancing head', () => {
    const r = run('void stergePrimul(Node*& head) {\n  delete head;\n  head = head->next;\n}', L3);
    expect(r.error?.kind).toBe('use_after_free');
    expect(r.error?.line).toBe(3);
    expect(r.steps[r.steps.length - 1]!.kind).toBe('error');
    expect(r.steps[r.steps.length - 1]!.highlight).toHaveLength(1);
  });

  it('reverse with a NULL dereference (segfault) names the pointer', () => {
    const code = `void inverseaza(Node*& head) {
  Node* p = head;
  while (p != NULL) p = p->next;
  p->next = head;
}`;
    const r = run(code, L5);
    expect(r.error?.kind).toBe('segfault');
    expect(r.error?.ptr).toBe('p');
    expect(r.error?.message).toBe('Segmentation fault: p este NULL, deci nu are câmpuri');
    const last = r.steps[r.steps.length - 1]!;
    expect(last.ptrError).toBe('p');
    expect(last.ptrs.find((x) => x.name === 'p')?.to).toBeNull();
    expect(verdictOf(r)).toEqual({ verdict: 'runtime_error', errorKind: 'segfault', errorLine: 4 });
  });

  it('a syntax error is reported with its line and no steps', () => {
    const r = run(l1('Node* nou = new Node\nnou->data = val;'), L1);
    expect(r.error?.kind).toBe('missing_semicolon');
    expect(r.error?.phase).toBe('compile');
    expect(r.error?.line).toBe(2);
    expect(r.steps).toEqual([]);
    expect(r.result).toBeNull();
    expect(verdictOf(r).verdict).toBe('compile_error');
  });
});
