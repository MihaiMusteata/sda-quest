// Vertical stack: the node `top` points to is drawn at the top, `next` links go down.
// Detached / new nodes sit in a column to the right.
import type { Snapshot } from '@sda/engine';
import {
  chainOf,
  DEFS,
  ghostRect,
  nodeCard,
  nullBox,
  path,
  tagDown,
  tagRight,
  tagsByNode,
  type ArrowClass,
} from './svg.ts';
import type { Frame, Layout, NodePos, Target, Visualizer } from './types.ts';

const CX = 250;
const SIDE = CX + 230;
const Y0 = 84;
const VGAP = 92;

export function createStack(): Visualizer {
  const layout = (s: Snapshot, home: Record<number, Target>): Layout => {
    const chain = chainOf(s);
    const inChain = new Set(chain);
    const T: Record<number, Target> = {};
    chain.forEach((id, i) => (T[id] = { x: CX, y: Y0 + i * VGAP, o: 1 }));
    const taken: number[] = [];
    const place = (id: number, y0: number) => {
      let y = y0;
      let guard = 0;
      while (taken.some((t) => Math.abs(t - y) < 70) && guard++ < 20) y += VGAP;
      taken.push(y);
      T[id] = { x: SIDE, y, o: 1 };
    };
    const rest = s.nodes.filter((n) => !inChain.has(n.id));
    rest.filter((n) => home[n.id]?.x === SIDE).forEach((n) => place(n.id, home[n.id]!.y));
    rest
      .filter((n) => home[n.id] && home[n.id]!.x !== SIDE)
      .forEach((n) => place(n.id, home[n.id]!.y));
    rest.filter((n) => !home[n.id]).forEach((n) => place(n.id, Y0));
    for (const n of s.nodes) T[n.id]!.o = n.freed ? 0.32 : 1;
    return { targets: T, chainLen: chain.length };
  };

  const arrow = (a: NodePos, b: NodePos, self: boolean, cls: ArrowClass, op: number) => {
    const sx = a.x + 28.5;
    let d: string;
    if (self)
      d = `M${a.x + 31} ${a.y - 6} C${a.x + 100} ${a.y - 70} ${a.x + 100} ${a.y + 70} ${a.x + 31} ${a.y + 8}`;
    else if (Math.abs(a.x - b.x) < 4 && b.y > a.y) d = `M${sx} ${a.y + 14} L${sx} ${b.y - 30}`;
    else if (Math.abs(a.x - b.x) < 4) {
      // backwards in the same column: arc on the right side
      d = `M${a.x + 44} ${a.y} C${a.x + 130} ${a.y} ${b.x + 130} ${b.y} ${b.x + 50} ${b.y}`;
    } else
      d = `M${a.x + (b.x > a.x ? 46 : 0)} ${a.y} C${(a.x + b.x) / 2 + 40} ${a.y} ${(a.x + b.x) / 2 - 40} ${b.y} ${b.x + (b.x > a.x ? -53 : 53)} ${b.y}`;
    return path(d, cls, op);
  };

  const render = (f: Frame): string => {
    const { snap: s, pos, fx } = f;
    const show = !!fx?.show;
    const mk = show ? fx!.marks : {};
    const freeBelow = (p: NodePos) =>
      !Object.values(pos).some(
        (q) => q !== p && Math.abs(q.x - p.x) < 20 && q.y > p.y && q.y - p.y < VGAP + 10,
      );
    let h = DEFS;
    if (fx) {
      fx.ghost.forEach((v, i) => {
        const g = stack.ghostAt(i, fx.gt);
        h += ghostRect(g.x, g.y, fx.gt, show ? (fx.gstate[i] ?? '') : '', fx.gmiss[i] ? v : null);
      });
    }
    for (const n of s.nodes) {
      const a = pos[n.id];
      if (!a) continue;
      if (n.next === null && !n.freed && freeBelow(a)) {
        const cls: ArrowClass = s.highlight.includes(n.id) ? 'acc' : 'ink';
        const x = a.x + 28.5;
        h +=
          `<g opacity="${a.o}">${path(`M${x} ${a.y + 14} L${x} ${a.y + 40}`, cls)}` +
          `<rect class="np" x="${x - 27}" y="${a.y + 44}" width="54" height="26" rx="13"/><text class="npt" x="${x}" y="${a.y + 61.5}">NULL</text></g>`;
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
    for (const n of s.nodes) {
      const p = pos[n.id];
      if (!p) continue;
      const nullHere = n.next === null && !(!n.freed && freeBelow(p));
      h += nodeCard(
        f,
        n,
        p,
        nullHere ? 'slash' : n.next === 'garbage' ? 'garbage' : n.next === null ? 'none' : 'dot',
      );
    }
    for (const [id, names] of tagsByNode(f)) {
      const p = pos[id];
      if (!p) continue;
      if (p.x > CX + 50) {
        // side column: tags above the node, like the horizontal list
        names.forEach(
          (name, k) => (h += tagDown(name, p.x - 17, p.y - 47 - k * 31, f.colorOf(name), p.o)),
        );
        continue;
      }
      let right = p.x - 56;
      for (const name of names) {
        h += tagRight(name, right, p.y, f.colorOf(name), p.o);
        right -= name.length * 8.6 + 34;
      }
    }
    if (s.kind === 'error' && s.ptrError) {
      const q = s.ptrs.find((z) => z.name === s.ptrError);
      if (q && q.to === null) {
        const spot = stack.nullSpot(f.chainLen);
        h += nullBox(q.name, spot.x, spot.y);
      }
    }
    return h;
  };

  const stack: Visualizer = {
    kind: 'stack',
    size(steps) {
      const m = Math.max(4, ...steps.map((s) => s.nodes.length));
      return { W: 640, H: Y0 + (m - 1) * VGAP + 96 };
    },
    layout,
    enterFrom: (t) => ({ x: t.x + 18, y: t.y, o: 0, s: 0.4 }),
    ghostAt: (i, g) => ({ x: CX - (1 - g) * 140, y: Y0 + i * VGAP }),
    nullSpot: (chainLen) => ({ x: CX, y: Y0 + chainLen * VGAP }),
    render,
  };
  return stack;
}
