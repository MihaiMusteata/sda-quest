import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'dequeue',
  moduleId: 'stive-cozi',
  title: 'Dequeue din coadă',
  difficulty: 'boss',
  boss: true,
  xp: 120,
  text: 'Scoate primul element din coadă, eliberează nodul și returnează valoarea. Coada nu e goală. Dacă după scoatere coada rămâne goală, și `rear` trebuie să devină `NULL`.',
  list: [2, 6, 5],
  params: [
    { kind: 'list', name: 'front' },
    { kind: 'ptr', name: 'rear', at: 'last' },
  ],
  expect: [6, 5],
  returns: { type: 'int', expect: 2 },
  expectPtrs: { rear: 'last' },
  starter: `int dequeue(Node*& front, Node*& rear) {
    // scrie codul aici
    return 0;
}`,
  ref: `int dequeue(Node*& front, Node*& rear) {
    Node* t = front;
    int v = t->data;
    front = front->next;
    if (front == NULL)
        rear = NULL;
    delete t;
    return v;
}`,
  hints: [
    'E ca „pop”, dar pe `front`.',
    'Citește valoarea, mută `front`, apoi eliberează nodul vechi.',
    'Când `front` devine `NULL`, `rear` indică încă spre nodul eliberat. Pune și `rear = NULL`.',
  ],
  cases: [{ note: 'o coadă cu un singur element', list: [7], expect: [], returnExpect: 7 }],
});
