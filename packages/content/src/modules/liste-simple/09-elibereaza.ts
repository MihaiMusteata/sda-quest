import { defineLevel } from '../../types.ts';

export default defineLevel({
  id: 'elibereaza',
  moduleId: 'liste-simple',
  title: 'Eliberează lista',
  difficulty: 'mediu',
  xp: 80,
  text: 'Eliberează **toate** nodurile listei, fără niciun memory leak, iar la final `head` trebuie să fie `NULL`.',
  list: [1, 2, 3, 4],
  params: [{ kind: 'list', name: 'head' }],
  expect: [],
  starter: `void elibereaza(Node*& head) {
    // scrie codul aici
    
}`,
  ref: `void elibereaza(Node*& head) {
    while (head != NULL) {
        Node* urm = head->next;
        delete head;
        head = urm;
    }
}`,
  hints: [
    'Eliberează nodurile unul câte unul, de la început.',
    'Înainte de `delete`, salvează `next`-ul: după eliberare nu mai ai voie să citești din nod.',
    'Dacă la final `head` mai indică spre un nod eliberat, lista e „dangling”. Pune `head = NULL` sau avansează `head` în buclă.',
  ],
});
