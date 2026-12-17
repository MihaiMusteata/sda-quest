import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'inverseaza',
  moduleId: 'liste-simple',
  title: 'Inversează lista',
  difficulty: 'boss',
  boss: true,
  xp: 120,
  text: 'Inversează legăturile listei **fără să creezi noduri noi**.',
  list: [1, 2, 3, 4],
  params: [{ kind: 'list', name: 'head' }],
  expect: [4, 3, 2, 1],
  starter: `void inverseaza(Node*& head) {
    // scrie codul aici
    
}`,
  ref: `void inverseaza(Node*& head) {
    Node* prev = NULL;
    Node* cur = head;
    while (cur != NULL) {
        Node* urm = cur->next;
        cur->next = prev;
        prev = cur;
        cur = urm;
    }
    head = prev;
}`,
  hints: [
    'Folosește trei pointeri: `prev`, `cur` și `urm`.',
    'La fiecare pas, întoarce săgeata: `cur->next = prev`.',
    'La final, `head` devine `prev`.',
  ],
  cases: [
    { note: 'o listă goală', list: [], expect: [] },
    { note: 'o listă cu un singur nod', list: [5], expect: [5] },
  ],
});
