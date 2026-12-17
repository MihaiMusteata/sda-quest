// What the engine needs to know about a level. `@sda/content` levels are a superset
// of this shape, so a content Level can be passed to `run()` directly.
import type { StructId } from './structs.ts';

/**
 * A function parameter, in the order of the level's signature.
 * - `list`: a pointer to the first node of the starting list (head / top / front).
 *   The first `list` param is the "main" list that is evaluated against `expect`.
 * - `ptr`: another pointer into the same list (e.g. `rear` of a queue): `at` is the
 *   index of the node it points to, `'last'`, or `null`.
 * - `int`: a plain integer argument.
 */
export type ParamSpec =
  | { kind: 'list'; name: string }
  | { kind: 'ptr'; name: string; at: number | 'last' | null }
  | { kind: 'int'; name: string; value: number };

export type ReturnSpec =
  | { type: 'void' }
  | { type: 'int'; expect: number }
  | { type: 'bool'; expect: boolean }
  /** pointer to the node at index `expect` of the final list, or `null` */
  | { type: 'ptr'; expect: number | null };

export interface EngineLevel {
  /** values of the starting list */
  list: number[];
  params: ParamSpec[];
  /** values of the list that must be reachable from the main pointer at the end */
  expect: number[];
  /** expected return value (default: void) */
  returns?: ReturnSpec;
  /** where extra root pointers must point at the end ("last" node, index, or null) */
  expectPtrs?: Record<string, number | 'last' | null>;
  /** name of the function to run when the student defines several */
  fn?: string;
  /** node layout (default: singly linked) */
  struct?: StructId;
}

export interface RunOptions {
  /** statements + condition evaluations before "infinite loop" (default 500) */
  maxSteps?: number;
  /** maximum nodes allocated by the program (default 64) */
  maxNodes?: number;
  /** maximum call depth (default 64) */
  maxDepth?: number;
}

export const DEFAULT_OPTIONS: Required<RunOptions> = { maxSteps: 500, maxNodes: 64, maxDepth: 64 };
