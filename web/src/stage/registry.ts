// Visualizer registry: one entry per VisualizerKind. To add a data structure,
// implement `Visualizer` (types.ts) in a new file and register it here.
import type { VisualizerKind } from '@sda/content';
import { createLinkedList } from './linkedList.ts';
import { createStack } from './stack.ts';
import type { Visualizer } from './types.ts';

const REGISTRY: Record<VisualizerKind, () => Visualizer> = {
  'linked-list': () => createLinkedList('linked-list'),
  queue: () => createLinkedList('queue'),
  stack: () => createStack(),
};

export function getVisualizer(kind: VisualizerKind): Visualizer {
  return REGISTRY[kind]();
}
