import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'push',
  moduleId: 'stive-cozi',
  title: 'Push pe stivă',
  difficulty: 'usor',
  xp: 40,
  text: 'O stivă ține elementele într-o listă: `top` indică spre vârf. Pune **val = 9** în vârful stivei.',
  list: [4, 1],
  params: [
    { kind: 'list', name: 'top' },
    { kind: 'int', name: 'val', value: 9 },
  ],
  expect: [9, 4, 1],
  starter: `void push(Node*& top, int val) {
    // scrie codul aici
    
}`,
  ref: `void push(Node*& top, int val) {
    Node* nou = new Node;
    nou->data = val;
    nou->next = top;
    top = nou;
}`,
  hints: [
    'Vârful stivei e începutul listei: e exact „adaugă la început”.',
    'Nodul nou indică spre vechiul vârf: `nou->next = top;`',
    'Apoi mută vârful: `top = nou;`',
  ],
  cases: [{ note: 'o stivă goală', list: [], expect: [9] }],
});
