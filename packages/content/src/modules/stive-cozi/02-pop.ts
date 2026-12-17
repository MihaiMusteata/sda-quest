import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'pop',
  moduleId: 'stive-cozi',
  title: 'Pop din stivă',
  difficulty: 'mediu',
  xp: 60,
  text: 'Scoate elementul din vârful stivei, **eliberează nodul** și **returnează valoarea** lui. Stiva nu e goală.',
  list: [9, 4, 1],
  params: [{ kind: 'list', name: 'top' }],
  expect: [4, 1],
  returns: { type: 'int', expect: 9 },
  starter: `int pop(Node*& top) {
    // scrie codul aici
    return 0;
}`,
  ref: `int pop(Node*& top) {
    Node* t = top;
    int v = t->data;
    top = top->next;
    delete t;
    return v;
}`,
  hints: [
    'Citește valoarea din vârf **înainte** să eliberezi nodul.',
    'Păstrează nodul de șters într-un pointer `t`, apoi mută `top` mai jos.',
    '`int v = t->data; top = top->next; delete t; return v;`',
  ],
  cases: [{ note: 'o stivă cu un singur element', list: [3], expect: [], returnExpect: 3 }],
});
