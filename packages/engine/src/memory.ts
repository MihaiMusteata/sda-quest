// Heap of struct nodes. Ids are assigned sequentially (deterministic).
import { EngineError } from './errors.ts';
import type { StructDef } from './structs.ts';

/** A pointer field: node id, NULL, or an uninitialised (garbage) address. */
export type Link = number | null | 'garbage';

export interface HeapNode {
  id: number;
  /** int fields; `null` = uninitialised */
  ints: Record<string, number | null>;
  /** pointer fields */
  links: Record<string, Link>;
  freed: boolean;
}

/** Immutable, serialisable view of a node (part of a Snapshot). */
export interface NodeSnap {
  id: number;
  /** `null` when uninitialised (shown as "?") */
  data: number | null;
  next: Link;
  /** only for structs with a prev field */
  prev?: Link;
  freed: boolean;
}

export type AllocMode = 'garbage' | 'zero';

export class Heap {
  private readonly nodes = new Map<number, HeapNode>();
  private nextId = 1;
  private allocated = 0;

  constructor(
    readonly struct: StructDef,
    private readonly maxNodes: number,
  ) {}

  /** Creates a node. `counted` = allocated by the student's program (subject to the limit). */
  alloc(mode: AllocMode, line: number, counted = true): HeapNode {
    if (counted && ++this.allocated > this.maxNodes) {
      throw new EngineError(
        'memory_limit',
        `Programul a alocat prea multe noduri (peste ${this.maxNodes}) — verifică bucla care face new`,
        line,
      );
    }
    const n: HeapNode = { id: this.nextId++, ints: {}, links: {}, freed: false };
    for (const f of this.struct.fields) {
      if (f.kind === 'int') n.ints[f.name] = mode === 'zero' ? 0 : null;
      else n.links[f.name] = mode === 'zero' ? null : 'garbage';
    }
    this.nodes.set(n.id, n);
    return n;
  }

  get(id: number): HeapNode {
    const n = this.nodes.get(id);
    if (!n) throw new Error(`internal: node ${id} does not exist`);
    return n;
  }

  all(): HeapNode[] {
    return [...this.nodes.values()];
  }

  /** The value printed for a node in captions ("nodul 5"). */
  label(id: number): string {
    const d = this.get(id).ints.data;
    return d === null || d === undefined ? '?' : String(d);
  }

  snapshot(): NodeSnap[] {
    return this.all().map((n) => {
      const s: NodeSnap = {
        id: n.id,
        data: n.ints.data ?? null,
        next: n.links.next ?? null,
        freed: n.freed,
      };
      if ('prev' in n.links) s.prev = n.links.prev ?? null;
      return s;
    });
  }
}
