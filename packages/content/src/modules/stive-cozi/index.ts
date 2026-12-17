import { defineModule } from '../../types.ts';
import push from './01-push.ts';
import pop from './02-pop.ts';
import peek from './03-peek.ts';
import enqueue from './04-enqueue.ts';
import dequeue from './05-dequeue.ts';

const stack = (l: typeof push) => ({ ...l, visualizer: 'stack' as const });
const queue = (l: typeof push) => ({ ...l, visualizer: 'queue' as const });

export default defineModule({
  id: 'stive-cozi',
  number: 2,
  title: 'Stive și cozi',
  description: 'Stiva (top) și coada (front, rear) construite pe liste înlănțuite.',
  status: 'available',
  visualizer: 'stack',
  levels: [stack(push), stack(pop), stack(peek), queue(enqueue), queue(dequeue)],
});
