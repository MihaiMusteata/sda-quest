import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'cauta',
  moduleId: 'liste-simple',
  title: 'Caută valoarea x',
  difficulty: 'usor',
  xp: 50,
  text: 'Scrie funcția care returnează `true` dacă **x = 8** apare în listă și `false` altfel. Nu modifica lista.',
  list: [3, 5, 8, 2],
  params: [
    { kind: 'list', name: 'head' },
    { kind: 'int', name: 'x', value: 8 },
  ],
  expect: [3, 5, 8, 2],
  returns: { type: 'bool', expect: true },
  starter: `bool cauta(Node* head, int x) {
    // scrie codul aici
    return false;
}`,
  ref: `bool cauta(Node* head, int x) {
    for (Node* p = head; p != NULL; p = p->next)
        if (p->data == x)
            return true;
    return false;
}`,
  hints: [
    'Parcurge lista cu un pointer `p`, de la `head` până la `NULL`.',
    'Dacă `p->data == x`, poți returna imediat `true`.',
    'Dacă ai ieșit din buclă fără să-l găsești, returnează `false`.',
  ],
  cases: [
    {
      note: 'o valoare care nu există',
      list: [3, 5, 8, 2],
      args: { x: 4 },
      expect: [3, 5, 8, 2],
      returnExpect: false,
    },
    { note: 'o listă goală', list: [], expect: [], returnExpect: false },
    { note: 'x pe ultimul nod', list: [1, 9], args: { x: 9 }, expect: [1, 9], returnExpect: true },
  ],
});
