import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'lungime',
  moduleId: 'liste-simple',
  title: 'Lungimea listei',
  difficulty: 'usor',
  xp: 40,
  text: 'Scrie funcția care **returnează numărul de noduri** din listă. Lista trebuie să rămână neschimbată.',
  list: [3, 5, 8, 2],
  params: [{ kind: 'list', name: 'head' }],
  expect: [3, 5, 8, 2],
  returns: { type: 'int', expect: 4 },
  starter: `int lungime(Node* head) {
    // scrie codul aici
    return 0;
}`,
  ref: `int lungime(Node* head) {
    int n = 0;
    Node* p = head;
    while (p != NULL) {
        n++;
        p = p->next;
    }
    return n;
}`,
  hints: [
    'Ai nevoie de un contor `int n = 0;` și de un pointer care parcurge lista.',
    'Parcurge cât timp `p != NULL` — așa numeri și ultimul nod.',
    'La fiecare pas: `n++;` și `p = p->next;`. La final `return n;`.',
  ],
  cases: [
    { note: 'o listă goală', list: [], expect: [], returnExpect: 0 },
    { note: 'o listă cu un singur nod', list: [6], expect: [6], returnExpect: 1 },
  ],
});
