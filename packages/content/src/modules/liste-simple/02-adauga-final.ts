import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'adauga-final',
  moduleId: 'liste-simple',
  title: 'Adaugă la final',
  difficulty: 'usor',
  xp: 60,
  text: 'Adaugă un nod cu valoarea **val = 7** la **sfârșitul** listei.',
  list: [3, 5, 8],
  params: [
    { kind: 'list', name: 'head' },
    { kind: 'int', name: 'val', value: 7 },
  ],
  expect: [3, 5, 8, 7],
  starter: `void adaugaFinal(Node*& head, int val) {
    // scrie codul aici
    
}`,
  ref: `void adaugaFinal(Node*& head, int val) {
    Node* nou = new Node;
    nou->data = val;
    nou->next = NULL;
    if (head == NULL) {
        head = nou;
        return;
    }
    Node* p = head;
    while (p->next != NULL)
        p = p->next;
    p->next = nou;
}`,
  hints: [
    'Ai nevoie de un pointer auxiliar `p` care pornește din `head`.',
    'Mergi cu `p` cât timp `p->next != NULL`: te oprești pe ultimul nod.',
    'Nodul nou e ultimul, deci `next`-ul lui trebuie să fie `NULL`. Dacă lista e goală, nodul nou devine `head`.',
  ],
  cases: [{ note: 'o listă goală', list: [], expect: [7] }],
});
