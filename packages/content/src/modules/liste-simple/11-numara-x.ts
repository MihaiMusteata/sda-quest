import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'numara-x',
  moduleId: 'liste-simple',
  title: 'Numără aparițiile lui x',
  difficulty: 'mediu',
  xp: 60,
  text: 'Returnează **de câte ori** apare valoarea **x = 5** în listă. Lista nu se modifică.',
  list: [5, 2, 5, 8],
  params: [
    { kind: 'list', name: 'head' },
    { kind: 'int', name: 'x', value: 5 },
  ],
  expect: [5, 2, 5, 8],
  returns: { type: 'int', expect: 2 },
  starter: `int numara(Node* head, int x) {
    // scrie codul aici
    return 0;
}`,
  ref: `int numara(Node* head, int x) {
    int k = 0;
    for (Node* p = head; p != NULL; p = p->next)
        if (p->data == x)
            k++;
    return k;
}`,
  hints: [
    'E ca la „Lungimea listei”, dar numeri doar unele noduri.',
    'Crești contorul numai când `p->data == x`.',
    'Nu te opri la prima apariție: parcurge toată lista până la `NULL`.',
  ],
  cases: [
    {
      note: 'un x care nu există',
      list: [1, 2, 3],
      args: { x: 5 },
      expect: [1, 2, 3],
      returnExpect: 0,
    },
    { note: 'o listă goală', list: [], expect: [], returnExpect: 0 },
    {
      note: 'x pe toate nodurile',
      list: [4, 4, 4],
      args: { x: 4 },
      expect: [4, 4, 4],
      returnExpect: 3,
    },
  ],
});
