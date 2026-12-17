// Horizontal singly linked list — port of makeStage() from the prototype.
// Main row: nodes reachable from head. Top row: new / detached nodes.
import type { Snapshot } from '@sda/engine';
import {
  chainOf,
  DEFS,
  ghostRect,
  nodeCard,
  nullBox,
  path,
  tagDown,
  tagsByNode,
  type ArrowClass,
} from './svg.ts';
import type { Frame, Layout, NodePos, Target, Visualizer } from './types.ts';

export const ROW = 225;
export const TOP = 95;
export const X0 = 80;
export const GAP = 150;
export const H = 355;

/** `queue` reuses the horizontal layout; front/rear are ordinary pointer tags. */
export function createLinkedList(kind: 'linked-list' | 'queue' = 'linked-list'): Visualizer {
  const layout = (s: Snapshot, home: Record<number, Target>): Layout => {
    const chain = chainOf(s);
    const inChain = new Set(chain);
    const T: Record<number, Target> = {};
    chain.forEach((id, i) => (T[id] = { x: X0 + i * GAP, y: ROW, o: 1 }));
    const taken: number[] = [];
    const place = (id: number, x0: number) => {
      let x = x0;
      let guard = 0;
      while (taken.some((t) => Math.abs(t - x) < 110) && guard++ < 20) x += GAP;
      taken.push(x);
      T[id] = { x, y: TOP, o: 1 };
    };
    const rest = s.nodes.filter((n) => !inChain.has(n.id));
    // nodes already on the top row keep their spot, then nodes leaving the list, then new ones
    rest.filter((n) => home[n.id]?.y === TOP).forEach((n) => place(n.id, home[n.id]!.x));
    rest
      .filter((n) => home[n.id] && home[n.id]!.y !== TOP)
      .forEach((n) => place(n.id, home[n.id]!.x));
    rest.filter((n) => !home[n.id]).forEach((n) => place(n.id, X0));
    for (const n of s.nodes) T[n.id]!.o = n.freed ? 0.32 : 1;
    return { targets: T, chainLen: chain.length };
  };

  const arrow = (a: NodePos, b: NodePos, self: boolean, cls: ArrowClass, op: number) => {
    const sx = a.x + 31;
    const sy = a.y;
    let d: string;
    if (self)
      d = `M${sx} ${sy - 6} C${sx + 60} ${sy - 95} ${a.x - 95} ${sy - 95} ${a.x - 52} ${sy - 6}`;
    else {
      const tx = b.x - 53;
      const ty = b.y;
      if (Math.abs(sy - ty) < 4 && tx > sx) d = `M${sx} ${sy} L${tx} ${ty}`;
      else {
        // same row but backwards → arc under the row; different rows → S-curve
        const dy = Math.abs(sy - ty) < 4 ? 100 : 0;
        d = `M${sx} ${sy} C${sx + 75} ${sy + dy} ${tx - 75} ${ty + dy} ${tx} ${ty}`;
      }
    }
    return path(d, cls, op);
  };

  const render = (f: Frame): string => {
    const { snap: s, pos, fx } = f;
    const show = !!fx?.show;
    const mk = show ? fx!.marks : {};
    const freeRight = (p: NodePos) =>
      !Object.values(pos).some(
        (q) => q !== p && Math.abs(q.y - p.y) < 20 && q.x > p.x && q.x - p.x < GAP + 20,
      );
    let h = DEFS;

    if (fx) {
      fx.ghost.forEach((v, i) => {
        const g = linked.ghostAt(i, fx.gt);
        h += ghostRect(g.x, g.y, fx.gt, show ? (fx.gstate[i] ?? '') : '', fx.gmiss[i] ? v : null);
      });
    }

    // arrows
    for (const n of s.nodes) {
      const a = pos[n.id];
      if (!a) continue;
      if (n.next === null && !n.freed && freeRight(a)) {
        const cls: ArrowClass = s.highlight.includes(n.id) ? 'acc' : 'ink';
        h +=
          `<g opacity="${a.o}">${path(`M${a.x + 31} ${a.y} L${a.x + 66} ${a.y}`, cls)}` +
          `<rect class="np" x="${a.x + 70}" y="${a.y - 13}" width="54" height="26" rx="13"/><text class="npt" x="${a.x + 97}" y="${a.y + 4.5}">NULL</text></g>`;
        continue;
      }
      if (typeof n.next !== 'number') continue;
      const b = pos[n.next];
      if (!b) continue;
      const cls: ArrowClass =
        s.kind === 'error' && s.highlight.includes(n.id)
          ? 'bad'
          : show && mk[n.id] === 'ok'
            ? 'ok'
            : s.highlight.includes(n.id) && !n.freed
              ? 'acc'
              : 'ink';
      h += arrow(a, b, n.id === n.next, cls, Math.min(a.o, b.o));
    }

    // nodes
    for (const n of s.nodes) {
      const p = pos[n.id];
      if (!p) continue;
      const nullHere = n.next === null && !(!n.freed && freeRight(p));
      h += nodeCard(
        f,
        n,
        p,
        nullHere ? 'slash' : n.next === 'garbage' ? 'garbage' : n.next === null ? 'none' : 'dot',
      );
    }

    // pointer tags, stacked above the node
    for (const [id, names] of tagsByNode(f)) {
      const p = pos[id];
      if (!p) continue;
      names.forEach(
        (name, k) => (h += tagDown(name, p.x - 17, p.y - 47 - k * 31, f.colorOf(name), p.o)),
      );
    }

    // segfault on a NULL pointer: red tag + dashed NULL box after the last node
    if (s.kind === 'error' && s.ptrError) {
      const q = s.ptrs.find((z) => z.name === s.ptrError);
      if (q && q.to === null) {
        const spot = linked.nullSpot(f.chainLen);
        h += nullBox(q.name, spot.x, spot.y);
      }
    }
    return h;
  };

  const linked: Visualizer = {
    kind,
    size(steps) {
      const m = Math.max(4, ...steps.map((s) => s.nodes.length));
      return { W: Math.max(780, X0 + (m - 1) * GAP + 150), H };
    },
    layout,
    enterFrom: (t) => ({ x: t.x, y: t.y - 18, o: 0, s: 0.4 }),
    ghostAt: (i, g) => ({ x: X0 + i * GAP, y: ROW + (1 - g) * 120 }),
    nullSpot: (chainLen) => ({ x: X0 + chainLen * GAP + 10, y: ROW }),
    render,
  };
  return linked;
}
