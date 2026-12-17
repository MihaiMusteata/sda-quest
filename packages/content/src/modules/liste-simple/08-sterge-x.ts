import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'sterge-x',
  moduleId: 'liste-simple',
  title: 'Șterge nodul cu x',
  difficulty: 'mediu',
  xp: 100,
  text: 'Șterge **primul nod cu valoarea x = 8** și eliberează-l. Nodul dinaintea lui trebuie legat de nodul de după.',
  list: [3, 5, 8, 2],
  params: [
    { kind: 'list', name: 'head' },
    { kind: 'int', name: 'x', value: 8 },
  ],
  expect: [3, 5, 2],
  starter: `void stergeX(Node*& head, int x) {
    // scrie codul aici
    
}`,
  ref: `void stergeX(Node*& head, int x) {
    if (head == NULL) return;
    if (head->data == x) {
        Node* t = head;
        head = head->next;
        delete t;
        return;
    }
    Node* p = head;
    while (p->next != NULL && p->next->data != x)
        p = p->next;
    if (p->next == NULL) return;
    Node* t = p->next;
    p->next = t->next;
    delete t;
}`,
  hints: [
    'Ca să scoți un nod din listă, ai nevoie de nodul **dinaintea** lui.',
    'Oprește-te pe `p` cu `p->next->data == x`, apoi `p->next = p->next->next` — dar păstrează întâi nodul de șters.',
    'Dacă x e chiar în `head`, cazul e diferit: mută `head`, apoi eliberează nodul vechi.',
  ],
  cases: [
    { note: 'x în primul nod', list: [8, 5, 2], expect: [5, 2] },
    { note: 'un x care nu există', list: [3, 5, 2], expect: [3, 5, 2] },
  ],
});
