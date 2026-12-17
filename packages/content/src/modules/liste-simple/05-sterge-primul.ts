import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'sterge-primul',
  moduleId: 'liste-simple',
  title: 'Șterge primul nod',
  difficulty: 'mediu',
  xp: 60,
  text: 'Șterge **primul** nod al listei și **eliberează memoria** lui.',
  list: [4, 9, 2, 6],
  params: [{ kind: 'list', name: 'head' }],
  expect: [9, 2, 6],
  starter: `void stergePrimul(Node*& head) {
    // scrie codul aici
    
}`,
  ref: `void stergePrimul(Node*& head) {
    if (head == NULL) return;
    Node* tmp = head;
    head = head->next;
    delete tmp;
}`,
  hints: [
    'Dacă muți doar `head`, nodul vechi rămâne în memorie fără ca cineva să-l mai poată atinge.',
    'Păstrează adresa primului nod într-un pointer temporar înainte să muți `head`.',
    'La final: `delete tmp;` (sau `free(tmp);` în C).',
  ],
  cases: [
    { note: 'o listă goală', list: [], expect: [] },
    { note: 'o listă cu un singur nod', list: [5], expect: [] },
  ],
});
