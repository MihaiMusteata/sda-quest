// Typed AST for the supported C/C++ subset. Every node carries its 1-based source line.

export type BaseType = 'int' | 'bool' | 'void' | 'node' | 'auto';

export interface TypeRef {
  base: BaseType;
  /** number of `*` */
  ptr: number;
  /** declared with `&` (C++ reference) */
  ref: boolean;
}

export type BinOp =
  '||' | '&&' | '==' | '!=' | '<' | '>' | '<=' | '>=' | '+' | '-' | '*' | '/' | '%';

export type AssignOp = '=' | '+=' | '-=' | '*=' | '/=' | '%=';

export type Expr =
  | { k: 'num'; v: number; line: number }
  | { k: 'null'; line: number }
  | { k: 'var'; name: string; line: number }
  | { k: 'field'; e: Expr; f: string; raw: string; line: number }
  | { k: 'deref'; e: Expr; line: number }
  | { k: 'addr'; e: Expr; line: number }
  | {
      k: 'alloc';
      how: 'new' | 'malloc' | 'calloc';
      mode: 'garbage' | 'zero' | 'init';
      init: Expr[];
      line: number;
    }
  | { k: 'unary'; op: '!' | '-'; e: Expr; line: number }
  | { k: 'bin'; op: BinOp; l: Expr; r: Expr; line: number }
  | { k: 'assign'; op: AssignOp; l: Expr; r: Expr; line: number }
  | { k: 'incdec'; op: '++' | '--'; prefix: boolean; e: Expr; line: number }
  | { k: 'ternary'; c: Expr; a: Expr; b: Expr; line: number }
  | { k: 'call'; name: string; args: Expr[]; line: number };

export interface VarDecl {
  name: string;
  type: TypeRef;
  init: Expr | null;
  line: number;
}

export type Stmt =
  | { k: 'block'; body: Stmt[]; line: number }
  | { k: 'empty'; line: number }
  | { k: 'output'; line: number }
  | { k: 'decl'; vars: VarDecl[]; line: number }
  | { k: 'expr'; e: Expr; line: number }
  | { k: 'if'; c: Expr; then: Stmt; else: Stmt | null; line: number }
  | { k: 'while'; c: Expr; body: Stmt; line: number }
  | { k: 'dowhile'; body: Stmt; c: Expr; line: number; condLine: number }
  | { k: 'for'; init: Stmt | null; c: Expr | null; step: Expr | null; body: Stmt; line: number }
  | { k: 'return'; e: Expr | null; line: number }
  | { k: 'free'; e: Expr; how: 'delete' | 'free'; line: number }
  | { k: 'break'; line: number }
  | { k: 'continue'; line: number };

export interface Param {
  name: string;
  type: TypeRef;
  line: number;
}

export interface FuncDef {
  name: string;
  ret: TypeRef;
  params: Param[];
  body: Extract<Stmt, { k: 'block' }>;
  line: number;
}

export interface Program {
  funcs: FuncDef[];
}

/** Source-like text of an expression, used in captions and error messages. */
export function exprText(e: Expr): string {
  switch (e.k) {
    case 'num':
      return String(e.v);
    case 'null':
      return 'NULL';
    case 'var':
      return e.name;
    case 'field':
      return e.e.k === 'deref' ? `(${exprText(e.e)})->${e.raw}` : `${exprText(e.e)}->${e.raw}`;
    case 'deref':
      return `*${exprText(e.e)}`;
    case 'addr':
      return `&${exprText(e.e)}`;
    case 'alloc':
      return e.how === 'new' ? 'new Node' : `${e.how}(…)`;
    case 'unary':
      return `${e.op}${exprText(e.e)}`;
    case 'bin':
      return `${exprText(e.l)} ${e.op} ${exprText(e.r)}`;
    case 'assign':
      return `${exprText(e.l)} ${e.op} ${exprText(e.r)}`;
    case 'incdec':
      return e.prefix ? `${e.op}${exprText(e.e)}` : `${exprText(e.e)}${e.op}`;
    case 'ternary':
      return `${exprText(e.c)} ? ${exprText(e.a)} : ${exprText(e.b)}`;
    case 'call':
      return `${e.name}(${e.args.map(exprText).join(', ')})`;
  }
}
