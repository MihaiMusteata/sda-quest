// The execution trace: one immutable Snapshot after every statement, condition
// evaluation, free, and on error. The web stage animates between snapshots.
import type { Link, NodeSnap } from './memory.ts';

export type SnapshotKind = 'start' | 'stmt' | 'cond' | 'free' | 'error';

export interface PtrView {
  name: string;
  /** node id, NULL, garbage, or 'ref' for a Node** (see `ref`) */
  to: Link | 'ref';
  /** for Node** variables: what it points at, e.g. "head" or "5->next" */
  ref?: string;
  /** a caller-side pointer (head, top, front, rear) rather than a local variable */
  root?: boolean;
}

export interface IntView {
  name: string;
  /** `null` = uninitialised */
  v: number | null;
}

export interface Snapshot {
  /** 1-based source line; 0 for the initial state */
  line: number;
  kind: SnapshotKind;
  /** Romanian explanation of what just happened */
  caption: string;
  nodes: NodeSnap[];
  /** node id the main list pointer (head/top/front) points to */
  head: number | null;
  ptrs: PtrView[];
  ints: IntView[];
  /** node ids involved in this step */
  highlight: number[];
  /** name of the pointer that caused a segfault / bad dereference */
  ptrError?: string;
  /** name of the function being executed (helper calls) */
  fn: string;
  depth: number;
}
