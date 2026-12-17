import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'adauga-inceput',
  moduleId: 'liste-simple',
  title: 'Adaugă la început',
  difficulty: 'usor',
  xp: 40,
  text: 'Ai lista de mai jos. Scrie funcția care adaugă un nod nou cu valoarea **val = 7** la **începutul** listei, înaintea lui `head`.',
  list: [3, 5, 8],
  params: [
    { kind: 'list', name: 'head' },
    { kind: 'int', name: 'val', value: 7 },
  ],
  expect: [7, 3, 5, 8],
  starter: `void adaugaInceput(Node*& head, int val) {
    // scrie codul aici
    
}`,
  demoWrong: `void adaugaInceput(Node*& head, int val) {
    Node* nou = new Node;
    nou->data = val;
    nou->next = NULL;

    Node* p = head;
    while (p->next != NULL)
        p = p->next;
    p->next = nou;
}`,
  ref: `void adaugaInceput(Node*& head, int val) {
    Node* nou = new Node;
    nou->data = val;
    nou->next = head;
    head = nou;
}`,
  hints: [
    'Creează nodul cu `new Node` și pune valoarea în `data`.',
    'Nu ai nevoie de nicio buclă: nodul nou trebuie să indice spre vechiul `head`.',
    'Ordinea contează: întâi `nou->next = head`, abia apoi `head = nou`.',
  ],
  cases: [{ note: 'o listă goală', list: [], expect: [7] }],
});
