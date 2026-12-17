import { defineModule, type Module } from '../types.ts';

const soon = (number: number, id: string, title: string, description: string): Module =>
  defineModule({
    id,
    number,
    title,
    description,
    status: 'soon',
    visualizer: 'linked-list',
    levels: [],
  });

/** Modules announced on the map as "în curând". Move one out of here when it gets levels. */
export const SOON: Module[] = [
  soon(
    3,
    'liste-duble',
    'Liste dublu înlănțuite',
    'Legături next și prev, inserare și ștergere în ambele sensuri.',
  ),
  soon(
    4,
    'arbori-bst',
    'Arbori binari de căutare',
    'Inserare, căutare, parcurgeri și ștergere în BST.',
  ),
  soon(5, 'heap', 'Heap-uri', 'Heap binar: inserare, extragere minim, heapify.'),
  soon(6, 'grafuri', 'Grafuri: BFS și DFS', 'Liste de adiacență și parcurgeri.'),
  soon(7, 'sortari', 'Algoritmi de sortare', 'Sortări pe liste și vectori, pas cu pas.'),
];
