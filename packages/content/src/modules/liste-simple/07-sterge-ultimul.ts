import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'sterge-ultimul',
  moduleId: 'liste-simple',
  title: 'Șterge ultimul nod',
  difficulty: 'mediu',
  xp: 80,
  text: 'Șterge **ultimul** nod al listei și eliberează-l. Penultimul nod devine ultimul, deci `next`-ul lui trebuie să fie `NULL`.',
  list: [4, 9, 2, 6],
  params: [{ kind: 'list', name: 'head' }],
  expect: [4, 9, 2],
  starter: `void stergeUltimul(Node*& head) {
    // scrie codul aici
    
}`,
  ref: `void stergeUltimul(Node*& head) {
    if (head == NULL) return;
    if (head->next == NULL) {
        delete head;
        head = NULL;
        return;
    }
    Node* p = head;
    while (p->next->next != NULL)
        p = p->next;
    delete p->next;
    p->next = NULL;
}`,
  hints: [
    'Ca să ștergi ultimul nod, trebuie să te oprești pe **penultimul**.',
    'Condiția de oprire: `p->next->next == NULL`.',
    'Eliberează `p->next`, apoi pune `p->next = NULL`. Tratează separat lista cu un singur nod.',
  ],
  cases: [
    { note: 'o listă cu un singur nod', list: [5], expect: [] },
    { note: 'o listă goală', list: [], expect: [] },
  ],
});
