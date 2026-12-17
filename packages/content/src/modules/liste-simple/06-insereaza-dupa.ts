import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'insereaza-dupa',
  moduleId: 'liste-simple',
  title: 'Inserează după x',
  difficulty: 'mediu',
  xp: 80,
  text: 'Inserează un nod cu valoarea **val = 7** imediat **după nodul cu valoarea x = 5**. Dacă x nu există, lista rămâne neschimbată.',
  list: [3, 5, 8],
  params: [
    { kind: 'list', name: 'head' },
    { kind: 'int', name: 'x', value: 5 },
    { kind: 'int', name: 'val', value: 7 },
  ],
  expect: [3, 5, 7, 8],
  starter: `void insereazaDupa(Node*& head, int x, int val) {
    // scrie codul aici
    
}`,
  ref: `void insereazaDupa(Node*& head, int x, int val) {
    Node* p = head;
    while (p != NULL && p->data != x)
        p = p->next;
    if (p == NULL) return;
    Node* nou = new Node;
    nou->data = val;
    nou->next = p->next;
    p->next = nou;
}`,
  hints: [
    'Caută întâi nodul `p` pentru care `p->data == x`.',
    'Nodul nou trebuie să preia `next`-ul lui `p`.',
    'Ordinea: `nou->next = p->next;` apoi `p->next = nou;`',
  ],
  cases: [
    { note: 'x pe ultimul nod', list: [3, 5, 8], args: { x: 8 }, expect: [3, 5, 8, 7] },
    { note: 'un x care nu există', list: [3, 5, 8], args: { x: 4 }, expect: [3, 5, 8] },
  ],
});
