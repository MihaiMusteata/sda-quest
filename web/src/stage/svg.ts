// Shared SVG building blocks (markers, nodes, pointer tags). Class names are styled
// in stage.css. Every dynamic string goes through esc().
import type { Frame, NodePos } from './types.ts';
import type { NodeSnap } from '@sda/engine';

export const esc = (s: unknown) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

export type ArrowClass = 'ink' | 'acc' | 'bad' | 'ok';

export const DEFS =
  '<defs>' +
  (['ink', 'acc', 'bad', 'ok'] as const)
    .map(
      (c) =>
        `<marker id="m-${c}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="mk-${c}"/></marker>`,
    )
    .join('') +
  '</defs>';

export const path = (d: string, cls: ArrowClass, op = 1) =>
  `<path class="ar ar-${cls}" opacity="${op}" d="${d}" marker-end="url(#m-${cls})"/>`;

/** Node state class: hl (current), bad (error), ok/leak (finale), freed. */
export function nodeClass(f: Frame, n: NodeSnap): string {
  const s = f.snap;
  const mk = f.fx?.show ? f.fx.marks : {};
  let st = '';
  if (s.highlight.includes(n.id)) st = s.kind === 'error' ? 'bad' : 'hl';
  if (mk[n.id]) st = mk[n.id]!;
  if (n.freed) st += ' freed';
  return st;
}

/** The node card: value part + next slot. `slot` = what the next slot shows. */
export function nodeCard(
  f: Frame,
  n: NodeSnap,
  p: NodePos,
  slot: 'dot' | 'slash' | 'garbage' | 'none',
): string {
  const fx = f.fx;
  const mark = fx?.show ? fx.marks[n.id] : undefined;
  const shake = fx?.show && (mark === 'bad' || mark === 'leak') ? fx.shake : 0;
  const want = fx?.show ? fx.want[n.id] : undefined;
  const label = `nodul ${n.data ?? '?'}${n.freed ? ', eliberat' : ''}`;
  return (
    `<g class="nd ${nodeClass(f, n)}" transform="translate(${p.x + shake} ${p.y}) scale(${p.s})" opacity="${p.o}" aria-label="${esc(label)}">` +
    '<rect class="sh" x="-48" y="-21" width="96" height="48" rx="12"/>' +
    '<rect class="nb" x="-48" y="-24" width="96" height="48" rx="12"/>' +
    '<rect class="ps" x="14" y="-18" width="29" height="36" rx="7"/>' +
    `<text class="nv" x="-17" y="7.5">${n.data === null ? '?' : esc(n.data)}</text>` +
    (slot === 'slash'
      ? '<line class="slash" x1="20" y1="13" x2="37" y2="-13"/>'
      : slot === 'garbage'
        ? '<text class="ng" x="28.5" y="7">?</text>'
        : slot === 'dot'
          ? '<circle class="dot" cx="28.5" cy="0" r="4.5"/>'
          : '') +
    (n.freed ? '<text class="lab" x="0" y="44">eliberat</text>' : '') +
    (mark === 'leak' ? '<text class="lab lb" x="0" y="46">memory leak</text>' : '') +
    (want !== undefined
      ? `<text class="lab lb" x="0" y="54">${want === 'extra' ? 'în plus' : 'trebuia ' + esc(want)}</text>`
      : '') +
    '</g>'
  );
}

/** A pointer tag with a notch pointing down at (x, y+19). */
export function tagDown(name: string, x: number, y: number, color: number, op = 1): string {
  const w = name.length * 8.6 + 26;
  return (
    `<g class="tag p${color}" opacity="${op}"><path d="M${x - w / 2} ${y - 12}h${w}a4 4 0 0 1 4 4v15a4 4 0 0 1-4 4H${x + 6}l-6 7-6-7H${x - w / 2}a4 4 0 0 1-4-4v-15a4 4 0 0 1 4-4z"/>` +
    `<text x="${x}" y="${y + 4}">${esc(name)}</text></g>`
  );
}

/** A pointer tag with a notch pointing right at (x+…, y). Used by the vertical stack. */
export function tagRight(name: string, xRight: number, y: number, color: number, op = 1): string {
  const w = name.length * 8.6 + 22;
  const x0 = xRight - 7 - w;
  return (
    `<g class="tag p${color}" opacity="${op}"><path d="M${x0 + 4} ${y - 12}h${w - 4}a4 4 0 0 1 4 4v4l7 4-7 4v4a4 4 0 0 1-4 4H${x0 + 4}a4 4 0 0 1-4-4v-15a4 4 0 0 1 4-4z"/>` +
    `<text x="${x0 + w / 2 + 2}" y="${y + 4.5}">${esc(name)}</text></g>`
  );
}

/** Red tag + dashed NULL box for a segfault on a NULL pointer. */
export function nullBox(name: string, x: number, y: number): string {
  return (
    `<g class="tag bad"><rect x="${x - 32}" y="${y - 60}" width="64" height="24" rx="5"/><text x="${x}" y="${y - 43.5}">${esc(name)}</text></g>` +
    `<line class="stem" x1="${x}" y1="${y - 36}" x2="${x}" y2="${y - 20}" marker-end="url(#m-bad)"/>` +
    `<g class="nullbox"><rect x="${x - 34}" y="${y - 16}" width="68" height="32" rx="16"/><text x="${x}" y="${y + 5}">NULL</text></g>`
  );
}

export function ghostRect(
  x: number,
  y: number,
  op: number,
  state: string,
  missing: number | null,
): string {
  return (
    `<g class="ghost ${state}" transform="translate(${x} ${y})" opacity="${op}"><rect x="-58" y="-33" width="116" height="66" rx="16"/>` +
    (missing !== null ? `<text class="gv" x="-19" y="7">${esc(missing)}</text>` : '') +
    '</g>'
  );
}

/** Groups pointer views by the node they target (stacked tags). */
export function tagsByNode(f: Frame): Map<number, string[]> {
  const g = new Map<number, string[]>();
  for (const p of f.snap.ptrs) {
    if (typeof p.to !== 'number') continue;
    const arr = g.get(p.to) ?? [];
    arr.push(p.name);
    g.set(p.to, arr);
  }
  return g;
}

/** Follows `next` from head: ids on the main row, stops on cycles. */
export function chainOf(s: { head: number | null; nodes: readonly NodeSnap[] }): number[] {
  const by = new Map(s.nodes.map((n) => [n.id, n]));
  const chain: number[] = [];
  const seen = new Set<number>();
  let c: number | null | 'garbage' = s.head;
  while (typeof c === 'number' && by.has(c) && !seen.has(c)) {
    seen.add(c);
    chain.push(c);
    c = by.get(c)!.next;
  }
  return chain;
}
