import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'enqueue',
  moduleId: 'stive-cozi',
  title: 'Enqueue în coadă',
  difficulty: 'mediu',
  xp: 80,
  text: 'O coadă are doi pointeri: `front` (de unde ies elementele) și `rear` (unde intră). Adaugă **val = 5** la finalul cozii și mută `rear` pe nodul nou.',
  list: [2, 6],
  params: [
    { kind: 'list', name: 'front' },
    { kind: 'ptr', name: 'rear', at: 'last' },
    { kind: 'int', name: 'val', value: 5 },
  ],
  expect: [2, 6, 5],
  expectPtrs: { rear: 'last' },
  starter: `void enqueue(Node*& front, Node*& rear, int val) {
    // scrie codul aici
    
}`,
  ref: `void enqueue(Node*& front, Node*& rear, int val) {
    Node* nou = new Node;
    nou->data = val;
    nou->next = NULL;
    if (rear == NULL) {
        front = nou;
        rear = nou;
    } else {
        rear->next = nou;
        rear = nou;
    }
}`,
  hints: [
    'Cu `rear` nu mai ai nevoie de buclă: ultimul nod e deja cunoscut.',
    'Leagă nodul nou după `rear`, apoi mută `rear` pe el.',
    'Coada goală e un caz separat: atunci nodul nou e și `front`, și `rear`.',
  ],
  cases: [{ note: 'o coadă goală', list: [], expect: [5] }],
});
