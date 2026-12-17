// Error model. Every error carries a stable `kind` (stored in attempts.error_kind
// and aggregated on the teacher dashboard), a Romanian message and a 1-based line.

export type CompileErrorKind =
  | 'unknown_char'
  | 'syntax'
  | 'missing_semicolon'
  | 'missing_brace'
  | 'unknown_symbol'
  | 'unknown_field'
  | 'dot_instead_of_arrow'
  | 'signature'
  | 'unsupported';

export type RuntimeErrorKind =
  | 'segfault'
  | 'uninit_pointer'
  | 'uninit_value'
  | 'garbage_compare'
  | 'use_after_free'
  | 'double_free'
  | 'infinite_loop'
  | 'stack_overflow'
  | 'memory_limit'
  | 'type_error'
  | 'div_zero';

/** Problems found when evaluating the final state (no exception was thrown). */
export type EvalErrorKind = 'cycle' | 'freed_in_list' | 'garbage_next';

/** Result-level problems (the program ran, but the answer is wrong). */
export type ResultKind = 'wrong_list' | 'wrong_return' | 'wrong_pointer' | 'leak';

export type ErrorKind = CompileErrorKind | RuntimeErrorKind | EvalErrorKind | ResultKind;

export type ErrorPhase = 'compile' | 'runtime';

export interface EngineErrorInfo {
  kind: CompileErrorKind | RuntimeErrorKind;
  phase: ErrorPhase;
  message: string;
  line: number;
  /** Source text of the pointer that caused a segfault / bad dereference (e.g. "p"). */
  ptr?: string;
  /** Node ids involved (highlighted on the stage). */
  nodes?: number[];
}

export class EngineError extends Error {
  readonly kind: CompileErrorKind | RuntimeErrorKind;
  readonly phase: ErrorPhase;
  readonly line: number;
  readonly ptr: string | undefined;
  readonly nodes: number[];

  constructor(
    kind: CompileErrorKind | RuntimeErrorKind,
    message: string,
    line: number,
    extra: { ptr?: string; nodes?: number[] } = {},
  ) {
    super(message);
    this.name = 'EngineError';
    this.kind = kind;
    this.phase = COMPILE_KINDS.has(kind) ? 'compile' : 'runtime';
    this.line = line;
    this.ptr = extra.ptr;
    this.nodes = extra.nodes ?? [];
  }

  toInfo(): EngineErrorInfo {
    const info: EngineErrorInfo = {
      kind: this.kind,
      phase: this.phase,
      message: this.message,
      line: this.line,
    };
    if (this.ptr !== undefined) info.ptr = this.ptr;
    if (this.nodes.length) info.nodes = [...this.nodes];
    return info;
  }
}

const COMPILE_KINDS: ReadonlySet<string> = new Set<CompileErrorKind>([
  'unknown_char',
  'syntax',
  'missing_semicolon',
  'missing_brace',
  'unknown_symbol',
  'unknown_field',
  'dot_instead_of_arrow',
  'signature',
  'unsupported',
]);

export const isCompileKind = (k: string): k is CompileErrorKind => COMPILE_KINDS.has(k);

/** Short Romanian labels, used by the teacher dashboard ("most frequent errors"). */
export const ERROR_KIND_LABELS: Record<ErrorKind, string> = {
  unknown_char: 'Caracter necunoscut',
  syntax: 'Eroare de sintaxă',
  missing_semicolon: 'Lipsește „;”',
  missing_brace: 'Lipsește o acoladă',
  unknown_symbol: 'Simbol nedeclarat',
  unknown_field: 'Câmp inexistent',
  dot_instead_of_arrow: '„.” în loc de „->”',
  signature: 'Semnătura funcției schimbată',
  unsupported: 'Construcție nesuportată',
  segfault: 'Segmentation fault (NULL)',
  uninit_pointer: 'Pointer neinițializat',
  uninit_value: 'Valoare neinițializată',
  garbage_compare: 'Comparație cu next neinițializat',
  use_after_free: 'Use after free',
  double_free: 'Double free',
  infinite_loop: 'Buclă infinită',
  stack_overflow: 'Recursivitate fără oprire',
  memory_limit: 'Prea multe noduri alocate',
  type_error: 'Tipuri incompatibile',
  div_zero: 'Împărțire la zero',
  cycle: 'Ciclu în listă',
  freed_in_list: 'Nod eliberat rămas în listă',
  garbage_next: 'next neinițializat la final',
  wrong_list: 'Lista finală greșită',
  wrong_return: 'Valoare returnată greșită',
  wrong_pointer: 'Pointer final greșit',
  leak: 'Memory leak',
};
