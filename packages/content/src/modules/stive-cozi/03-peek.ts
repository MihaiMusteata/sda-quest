import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'peek',
  moduleId: 'stive-cozi',
  title: 'Peek: vârful stivei',
  difficulty: 'usor',
  xp: 40,
  text: 'Returnează valoarea din vârful stivei **fără să o scoți**. Dacă stiva e goală, returnează **-1**.',
  list: [6, 2],
  params: [{ kind: 'list', name: 'top' }],
  expect: [6, 2],
  returns: { type: 'int', expect: 6 },
  starter: `int peek(Node* top) {
    // scrie codul aici
    return 0;
}`,
  ref: `int peek(Node* top) {
    if (top == NULL) return -1;
    return top->data;
}`,
  hints: [
    'Nu ai nevoie de buclă: vârful e chiar nodul spre care indică `top`.',
    'Verifică întâi `top == NULL`, altfel ai segmentation fault pe stiva goală.',
  ],
  cases: [{ note: 'o stivă goală', list: [], expect: [], returnExpect: -1 }],
});
