// Node struct definitions. To support a new structure (e.g. doubly linked lists),
// add a StructDef here and reference it from the level (`struct: 'doubly'`).
// Field names in student code are normalised through the alias lists.

export type FieldKind = 'int' | 'ptr';

export interface FieldDef {
  /** canonical name used in the AST, memory and snapshots */
  name: string;
  kind: FieldKind;
  aliases: readonly string[];
}

export interface StructDef {
  id: StructId;
  /** how the struct is printed above the editor */
  display: string;
  fields: readonly FieldDef[];
}

export type StructId = 'singly' | 'doubly';

const DATA: FieldDef = {
  name: 'data',
  kind: 'int',
  aliases: ['data', 'val', 'info', 'valoare', 'key', 'value', 'inf', 'x'],
};
const NEXT: FieldDef = {
  name: 'next',
  kind: 'ptr',
  aliases: ['next', 'urm', 'urmator', 'link', 'leg', 'nxt'],
};
const PREV: FieldDef = {
  name: 'prev',
  kind: 'ptr',
  aliases: ['prev', 'ant', 'anterior', 'prec', 'precedent'],
};

export const STRUCTS: Record<StructId, StructDef> = {
  singly: { id: 'singly', display: 'struct Node { int data; Node* next; };', fields: [DATA, NEXT] },
  doubly: {
    id: 'doubly',
    display: 'struct Node { int data; Node* next; Node* prev; };',
    fields: [DATA, NEXT, PREV],
  },
};

/** Type names accepted for the node struct (students sometimes write Nod / node). */
export const NODE_TYPE_NAMES: readonly string[] = ['Node', 'Nod', 'nod', 'node', 'NodeT'];

export function findField(def: StructDef, written: string): FieldDef | undefined {
  return def.fields.find((f) => f.aliases.includes(written));
}

export function fieldList(def: StructDef): string {
  const names = def.fields.map((f) => f.name);
  return names.length > 1
    ? `${names.slice(0, -1).join(', ')} și ${names[names.length - 1]}`
    : (names[0] ?? '');
}
