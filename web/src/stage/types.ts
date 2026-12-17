// Visualizer contract. A visualizer knows how to lay out and draw one kind of data
// structure; the StageController handles timing, tweening and the finale.
import type { Snapshot } from '@sda/engine';
import type { VisualizerKind } from '@sda/content';

export interface Target {
  x: number;
  y: number;
  /** opacity (freed nodes fade) */
  o: number;
}

export interface NodePos extends Target {
  /** scale (new nodes grow in) */
  s: number;
}

export type Mark = 'ok' | 'bad' | 'leak';

export interface FinaleFx {
  /** expected values drawn as dashed outlines */
  ghost: number[];
  /** 0..1 rise progress of the outlines */
  gt: number;
  /** marks are visible (after the rise) */
  show: boolean;
  marks: Record<number, Mark>;
  /** node id → expected value ("trebuia X") or 'extra' ("în plus") */
  want: Record<number, number | 'extra'>;
  /** per expected slot: matched or not */
  gstate: ('ok' | 'bad' | '')[];
  /** per expected slot: no node there (draw the missing value) */
  gmiss: boolean[];
  /** current horizontal shake offset for bad nodes */
  shake: number;
}

export interface Frame {
  snap: Snapshot;
  pos: Record<number, NodePos>;
  fx: FinaleFx | null;
  /** number of nodes on the main row/column */
  chainLen: number;
  /** pointer name → palette index 0..6 */
  colorOf: (name: string) => number;
}

export interface Layout {
  targets: Record<number, Target>;
  chainLen: number;
}

export interface Visualizer {
  kind: VisualizerKind;
  /** viewBox size for a whole run (so it does not jump between steps) */
  size(steps: readonly Snapshot[]): { W: number; H: number };
  /** where each node should be; `home` = previous targets (keeps detached nodes in place) */
  layout(s: Snapshot, home: Record<number, Target>): Layout;
  /** start position for a node that just appeared */
  enterFrom(t: Target): NodePos;
  /** expected-result outline position for slot i at rise progress g (0..1) */
  ghostAt(i: number, g: number): { x: number; y: number };
  /** where the dashed NULL box goes after a segfault */
  nullSpot(chainLen: number): { x: number; y: number };
  /** SVG markup for one frame (inside <svg>) */
  render(f: Frame): string;
}
