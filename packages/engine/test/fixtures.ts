import type { EngineLevel } from '../src/index.ts';

export const L1: EngineLevel = {
  list: [3, 5, 8],
  params: [
    { kind: 'list', name: 'head' },
    { kind: 'int', name: 'val', value: 7 },
  ],
  expect: [7, 3, 5, 8],
};
export const L1_REF = `void adaugaInceput(Node*& head, int val) {
    Node* nou = new Node;
    nou->data = val;
    nou->next = head;
    head = nou;
}`;
/** the deliberately wrong demo code of the prototype (insert at end) */
export const L1_DEMO = `void adaugaInceput(Node*& head, int val) {
    Node* nou = new Node;
    nou->data = val;
    nou->next = NULL;

    Node* p = head;
    while (p->next != NULL)
        p = p->next;
    p->next = nou;
}`;

export const L2: EngineLevel = { ...L1, expect: [3, 5, 8, 7] };
export const L2_REF = `void adaugaFinal(Node*& head, int val) {
    Node* nou = new Node;
    nou->data = val;
    nou->next = NULL;
    Node* p = head;
    while (p->next != NULL)
        p = p->next;
    p->next = nou;
}`;

export const L3: EngineLevel = {
  list: [4, 9, 2, 6],
  params: [{ kind: 'list', name: 'head' }],
  expect: [9, 2, 6],
};
export const L3_REF = `void stergePrimul(Node*& head) {
    if (head == NULL) return;
    Node* tmp = head;
    head = head->next;
    delete tmp;
}`;

export const L4: EngineLevel = {
  list: [3, 5, 8],
  params: [
    { kind: 'list', name: 'head' },
    { kind: 'int', name: 'x', value: 5 },
    { kind: 'int', name: 'val', value: 7 },
  ],
  expect: [3, 5, 7, 8],
};
export const L4_REF = `void insereazaDupa(Node*& head, int x, int val) {
    Node* p = head;
    while (p != NULL && p->data != x)
        p = p->next;
    if (p == NULL) return;
    Node* nou = new Node;
    nou->data = val;
    nou->next = p->next;
    p->next = nou;
}`;

export const L5: EngineLevel = {
  list: [1, 2, 3, 4],
  params: [{ kind: 'list', name: 'head' }],
  expect: [4, 3, 2, 1],
};
export const L5_REF = `void inverseaza(Node*& head) {
    Node* prev = NULL;
    Node* cur = head;
    while (cur != NULL) {
        Node* urm = cur->next;
        cur->next = prev;
        prev = cur;
        cur = urm;
    }
    head = prev;
}`;

/** wraps a body into the level-1 signature */
export const l1 = (body: string) => `void adaugaInceput(Node*& head, int val) {\n${body}\n}`;
