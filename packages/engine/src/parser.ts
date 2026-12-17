import type {
  AssignOp,
  BaseType,
  BinOp,
  Expr,
  FuncDef,
  Param,
  Program,
  Stmt,
  TypeRef,
  VarDecl,
} from './ast.ts';
import { exprText } from './ast.ts';
import { EngineError } from './errors.ts';
import { tokenize, type Token } from './lexer.ts';
import { fieldList, findField, NODE_TYPE_NAMES, type StructDef } from './structs.ts';

const INT_WORDS = ['int', 'long', 'short', 'char', 'unsigned', 'signed', 'size_t'];
const QUALIFIERS = ['const', 'static', 'inline', 'register', 'volatile'];
const TYPE_WORDS = new Set([
  ...INT_WORDS,
  ...QUALIFIERS,
  'bool',
  'void',
  'auto',
  'struct',
  ...NODE_TYPE_NAMES,
]);
const OUTPUT_WORDS = new Set([
  'cout',
  'cerr',
  'printf',
  'puts',
  'putchar',
  'std',
  'endl',
  'scanf',
  'cin',
]);
const KEYWORDS = new Set([
  'if',
  'else',
  'while',
  'for',
  'do',
  'return',
  'break',
  'continue',
  'new',
  'delete',
  'sizeof',
  'struct',
]);

const BIN_LEVELS: BinOp[][] = [
  ['||'],
  ['&&'],
  ['==', '!='],
  ['<', '>', '<=', '>='],
  ['+', '-'],
  ['*', '/', '%'],
];

/** Parses a whole translation unit (one or more function definitions). */
export function parse(src: string, struct: StructDef): Program {
  const T = tokenize(src);
  let p = 0;

  const peek = (o = 0): Token => T[Math.min(p + o, T.length - 1)]!;
  const is = (v: string, o = 0) => {
    const t = peek(o);
    return (t.t === 'op' || t.t === 'id') && t.v === v;
  };
  const next = (): Token => T[p < T.length - 1 ? p++ : p]!;
  const prevLine = () => (p > 0 ? T[p - 1]!.line : 1);
  const show = (t: Token) => (t.t === 'eof' ? 'sfârșitul codului' : t.v);
  const expect = (v: string): Token => {
    if (is(v)) return next();
    const found = peek();
    if (v === ';') {
      throw new EngineError(
        'missing_semicolon',
        `Lipsește „;” (am găsit „${show(found)}”)`,
        prevLine(),
      );
    }
    if (found.t === 'eof' && v === '}') {
      throw new EngineError('missing_brace', 'Lipsește acolada de închidere „}”', found.line);
    }
    throw new EngineError('syntax', `Se aștepta „${v}”, dar am găsit „${show(found)}”`, found.line);
  };

  const funcs: FuncDef[] = [];
  while (peek().t !== 'eof') topLevel();
  if (!funcs.length) {
    throw new EngineError(
      'syntax',
      'Nu am găsit nicio funcție. Scrie codul în interiorul funcției din enunț.',
      peek().line,
    );
  }
  return { funcs };

  // ---------------------------------------------------------------- top level
  function topLevel(): void {
    const t = peek();
    if (is('}')) throw new EngineError('syntax', 'Acoladă „}” în plus', t.line);
    if (is(';')) {
      next();
      return;
    }
    if (is('using') || is('namespace')) {
      skipStatement();
      return;
    }
    if (is('typedef')) {
      skipStatement();
      return;
    }
    if (is('struct') && peek(1).t === 'id' && is('{', 2)) {
      // struct Node { ... };  — the student re-declared the struct: ignore it.
      next();
      next();
      skipBalanced('{', '}');
      if (is(';')) next();
      return;
    }
    if (is('template') || is('class')) {
      throw new EngineError('unsupported', `„${t.v}” nu este suportat aici`, t.line);
    }
    if (t.t !== 'id' || !TYPE_WORDS.has(t.v)) {
      throw new EngineError('syntax', `Nu înțeleg „${show(t)}” în afara unei funcții`, t.line);
    }
    funcDef();
  }

  function skipStatement(): void {
    let depth = 0;
    for (;;) {
      const t = next();
      if (t.t === 'eof') throw new EngineError('missing_semicolon', 'Lipsește „;”', t.line);
      if (t.v === '{') depth++;
      if (t.v === '}') depth--;
      if (t.v === ';' && depth <= 0) return;
    }
  }

  function skipBalanced(open: string, close: string): void {
    const start = expect(open).line;
    let depth = 1;
    while (depth) {
      const t = next();
      if (t.t === 'eof') {
        throw new EngineError(
          open === '{' ? 'missing_brace' : 'syntax',
          `Lipsește „${close}” (deschis pe linia ${start})`,
          t.line,
        );
      }
      if (t.v === open) depth++;
      if (t.v === close) depth--;
    }
  }

  function funcDef(): void {
    const line = peek().line;
    const ret = typeRef(false);
    const nameTok = next();
    if (nameTok.t !== 'id') {
      throw new EngineError(
        'syntax',
        `Se aștepta numele funcției, dar am găsit „${show(nameTok)}”`,
        nameTok.line,
      );
    }
    expect('(');
    const params: Param[] = [];
    if (is('void') && is(')', 1)) next();
    while (!is(')')) {
      if (peek().t === 'eof')
        throw new EngineError('syntax', 'Lipsește „)” după parametri', peek().line);
      const pl = peek().line;
      if (peek().t !== 'id' || !TYPE_WORDS.has(peek().v)) {
        throw new EngineError('syntax', `Tip necunoscut pentru parametru: „${show(peek())}”`, pl);
      }
      const type = typeRef(true);
      const n = next();
      if (n.t !== 'id') throw new EngineError('syntax', 'Se aștepta numele parametrului', n.line);
      if (is('['))
        throw new EngineError('unsupported', 'Vectorii nu sunt suportați aici', peek().line);
      params.push({ name: n.v, type, line: pl });
      if (is(',')) next();
      else if (!is(')'))
        throw new EngineError(
          'syntax',
          `Se aștepta „,” sau „)”, dar am găsit „${show(peek())}”`,
          peek().line,
        );
    }
    next();
    if (is(';')) {
      next(); // forward declaration
      return;
    }
    if (!is('{')) {
      throw new EngineError(
        'syntax',
        `Lipsește corpul funcției { … } (am găsit „${show(peek())}”)`,
        peek().line,
      );
    }
    const body = block();
    funcs.push({ name: nameTok.v, ret, params, body, line });
  }

  // ---------------------------------------------------------------- types
  function isTypeStart(o = 0): boolean {
    const t = peek(o);
    if (t.t !== 'id' || !TYPE_WORDS.has(t.v)) return false;
    if (t.v === 'struct' || QUALIFIERS.includes(t.v)) return true;
    const n = peek(o + 1);
    return n.v === '*' || n.v === '&' || n.t === 'id';
  }

  /** Parses `[const] [struct] Base [*]* [&]` — the pointer part only if `withPtr`. */
  function typeRef(allowRef: boolean): TypeRef {
    while (peek().t === 'id' && QUALIFIERS.includes(peek().v)) next();
    const t = next();
    let base: BaseType;
    if (t.v === 'struct') {
      const n = next();
      if (!NODE_TYPE_NAMES.includes(n.v)) {
        throw new EngineError(
          'unknown_symbol',
          `Structura „${n.v}” nu există — folosește Node`,
          n.line,
        );
      }
      base = 'node';
    } else if (NODE_TYPE_NAMES.includes(t.v)) base = 'node';
    else if (INT_WORDS.includes(t.v)) {
      base = 'int';
      while (peek().t === 'id' && INT_WORDS.includes(peek().v)) next(); // unsigned long long …
    } else if (t.v === 'bool') base = 'bool';
    else if (t.v === 'void') base = 'void';
    else if (t.v === 'auto') base = 'auto';
    else throw new EngineError('syntax', `Tip necunoscut: „${show(t)}”`, t.line);
    while (peek().t === 'id' && QUALIFIERS.includes(peek().v)) next();
    let ptr = 0;
    while (is('*')) {
      next();
      ptr++;
      while (is('const')) next();
    }
    let ref = false;
    if (is('&')) {
      if (!allowRef) {
        // reference return types / locals are not modelled
        throw new EngineError(
          'unsupported',
          'Referințele sunt suportate doar la parametri',
          peek().line,
        );
      }
      next();
      ref = true;
    }
    if ((base === 'int' || base === 'bool') && ptr > 0) {
      throw new EngineError(
        'unsupported',
        'Pointerii la int nu sunt suportați aici — lucrează cu Node*',
        t.line,
      );
    }
    if (base === 'node' && ptr === 0) {
      throw new EngineError(
        'unsupported',
        'Lucrează cu pointeri la noduri: Node* (nu Node)',
        t.line,
      );
    }
    if (ptr > 2)
      throw new EngineError('unsupported', 'Sunt suportați cel mult doi „*” (Node**)', t.line);
    return { base, ptr, ref };
  }

  // ---------------------------------------------------------------- statements
  function block(): Extract<Stmt, { k: 'block' }> {
    const line = expect('{').line;
    const body: Stmt[] = [];
    while (!is('}')) {
      if (peek().t === 'eof') {
        throw new EngineError('missing_brace', 'Lipsește acolada de închidere „}”', peek().line);
      }
      body.push(stmt());
    }
    next();
    return { k: 'block', body, line };
  }

  function stmt(): Stmt {
    const t = peek();
    const line = t.line;
    if (is('{')) return block();
    if (is(';')) {
      next();
      return { k: 'empty', line };
    }
    if (is('if')) {
      next();
      expect('(');
      const c = expr();
      expect(')');
      const then = stmt();
      let els: Stmt | null = null;
      if (is('else')) {
        next();
        els = stmt();
      }
      return { k: 'if', c, then, else: els, line };
    }
    if (is('while')) {
      next();
      expect('(');
      const c = expr();
      expect(')');
      return { k: 'while', c, body: stmt(), line };
    }
    if (is('do')) {
      next();
      const body = stmt();
      const condLine = expect('while').line;
      expect('(');
      const c = expr();
      expect(')');
      expect(';');
      return { k: 'dowhile', body, c, line, condLine };
    }
    if (is('for')) {
      next();
      expect('(');
      let init: Stmt | null = null;
      if (!is(';')) init = isTypeStart() ? decl() : { k: 'expr', e: expr(), line };
      expect(';');
      const c = is(';') ? null : expr();
      expect(';');
      const step = is(')') ? null : expr();
      expect(')');
      return { k: 'for', init, c, step, body: stmt(), line };
    }
    if (is('return')) {
      next();
      const e = is(';') ? null : expr();
      expect(';');
      return { k: 'return', e, line };
    }
    if (is('break') || is('continue')) {
      next();
      expect(';');
      return { k: t.v as 'break' | 'continue', line };
    }
    if (is('free')) {
      next();
      expect('(');
      const e = expr();
      expect(')');
      expect(';');
      return { k: 'free', e, how: 'free', line };
    }
    if (is('delete')) {
      next();
      if (is('['))
        throw new EngineError(
          'unsupported',
          'delete[] este pentru vectori; pentru un nod folosește delete p;',
          line,
        );
      const e = expr();
      expect(';');
      return { k: 'free', e, how: 'delete', line };
    }
    if (t.t === 'id' && OUTPUT_WORDS.has(t.v)) {
      skipStatement();
      return { k: 'output', line };
    }
    if (is('goto') || is('switch')) {
      throw new EngineError('unsupported', `„${t.v}” nu este suportat aici`, line);
    }
    if (isTypeStart()) {
      const d = decl();
      expect(';');
      return d;
    }
    const e = expr();
    expect(';');
    return { k: 'expr', e, line };
  }

  function decl(): Extract<Stmt, { k: 'decl' }> {
    const line = peek().line;
    const first = typeRef(false);
    const vars: VarDecl[] = [];
    let type = first;
    for (;;) {
      const n = next();
      if (n.t !== 'id' || KEYWORDS.has(n.v)) {
        throw new EngineError(
          'syntax',
          `Se aștepta numele variabilei, dar am găsit „${show(n)}”`,
          n.line,
        );
      }
      if (is('['))
        throw new EngineError('unsupported', 'Vectorii nu sunt suportați aici', peek().line);
      if (is('(')) {
        throw new EngineError(
          'unsupported',
          'Funcțiile se definesc în afara altor funcții',
          n.line,
        );
      }
      let init: Expr | null = null;
      if (is('=')) {
        next();
        init = assign();
      }
      if (type.base === 'void')
        throw new EngineError('syntax', 'O variabilă nu poate fi de tip void', n.line);
      vars.push({ name: n.v, type, init, line: n.line });
      if (!is(',')) break;
      next();
      // `Node *a, *b;` — each declarator has its own stars
      let ptr = 0;
      while (is('*')) {
        next();
        ptr++;
      }
      type = { base: first.base, ptr, ref: false };
      if (type.base === 'node' && ptr === 0) {
        throw new EngineError(
          'unsupported',
          `Lucrează cu pointeri: pune „*” și înainte de „${peek().v}”`,
          peek().line,
        );
      }
    }
    return { k: 'decl', vars, line };
  }

  // ---------------------------------------------------------------- expressions
  function expr(): Expr {
    return assign();
  }

  function assign(): Expr {
    const l = ternary();
    const t = peek();
    if (t.t === 'op' && ['=', '+=', '-=', '*=', '/=', '%='].includes(t.v)) {
      next();
      return { k: 'assign', op: t.v as AssignOp, l, r: assign(), line: t.line };
    }
    return l;
  }

  function ternary(): Expr {
    const c = bin(0);
    if (is('?')) {
      const line = next().line;
      const a = assign();
      expect(':');
      const b = assign();
      return { k: 'ternary', c, a, b, line };
    }
    return c;
  }

  function bin(level: number): Expr {
    const ops = BIN_LEVELS[level];
    if (!ops) return unary();
    let l = bin(level + 1);
    while (peek().t === 'op' && (ops as string[]).includes(peek().v)) {
      const t = next();
      l = { k: 'bin', op: t.v as BinOp, l, r: bin(level + 1), line: t.line };
    }
    return l;
  }

  function isCast(): boolean {
    const a = peek(1);
    if (a.t !== 'id' || !TYPE_WORDS.has(a.v)) return false;
    let k = 2;
    if (a.v === 'struct') k = 3;
    while (peek(k).v === '*') k++;
    return peek(k).v === ')';
  }

  function unary(): Expr {
    const t = peek();
    const line = t.line;
    if (is('!')) {
      next();
      return { k: 'unary', op: '!', e: unary(), line };
    }
    if (is('-')) {
      next();
      return { k: 'unary', op: '-', e: unary(), line };
    }
    if (is('+')) {
      next();
      return unary();
    }
    if (is('*')) {
      next();
      return { k: 'deref', e: unary(), line };
    }
    if (is('&')) {
      next();
      return { k: 'addr', e: unary(), line };
    }
    if (is('++') || is('--')) {
      next();
      return { k: 'incdec', op: t.v as '++' | '--', prefix: true, e: unary(), line };
    }
    if (is('(') && isCast()) {
      next();
      while (!is(')')) next();
      next();
      return unary();
    }
    return postfix();
  }

  function postfix(): Expr {
    let e = primary();
    for (;;) {
      if (is('->') || is('.')) {
        const op = next();
        const f = next();
        if (f.t !== 'id')
          throw new EngineError('syntax', `Se aștepta un câmp după „${op.v}”`, f.line);
        const def = findField(struct, f.v);
        if (op.v === '.') {
          if (e.k !== 'deref') {
            throw new EngineError(
              'dot_instead_of_arrow',
              `Pentru pointeri folosește „->”, nu „.” (ex: ${exprText(e)}->${f.v})`,
              op.line,
            );
          }
          e = e.e;
        }
        if (!def) {
          throw new EngineError(
            'unknown_field',
            `Structura Node nu are câmpul „${f.v}” (are doar ${fieldList(struct)})`,
            f.line,
          );
        }
        e = { k: 'field', e, f: def.name, raw: f.v, line: op.line };
        continue;
      }
      if (is('++') || is('--')) {
        const t = next();
        e = { k: 'incdec', op: t.v as '++' | '--', prefix: false, e, line: t.line };
        continue;
      }
      if (is('['))
        throw new EngineError(
          'unsupported',
          'Indexarea cu [ ] nu este suportată aici',
          peek().line,
        );
      break;
    }
    return e;
  }

  function primary(): Expr {
    const t = next();
    const line = t.line;
    if (t.t === 'num') return { k: 'num', v: t.n ?? 0, line };
    if (t.t === 'id') {
      if (t.v === 'NULL' || t.v === 'nullptr') return { k: 'null', line };
      if (t.v === 'true') return { k: 'num', v: 1, line };
      if (t.v === 'false') return { k: 'num', v: 0, line };
      if (t.v === 'new') return newExpr(line);
      if (t.v === 'malloc' || t.v === 'calloc') {
        skipBalanced('(', ')');
        return {
          k: 'alloc',
          how: t.v,
          mode: t.v === 'calloc' ? 'zero' : 'garbage',
          init: [],
          line,
        };
      }
      if (t.v === 'sizeof') {
        skipBalanced('(', ')');
        return { k: 'num', v: 16, line };
      }
      if (KEYWORDS.has(t.v) || TYPE_WORDS.has(t.v)) {
        throw new EngineError('syntax', `Nu înțeleg „${t.v}” în acest loc`, line);
      }
      if (is('(')) {
        next();
        const args: Expr[] = [];
        while (!is(')')) {
          if (peek().t === 'eof') throw new EngineError('syntax', 'Lipsește „)”', peek().line);
          args.push(assign());
          if (is(',')) next();
          else if (!is(')'))
            throw new EngineError(
              'syntax',
              `Se aștepta „,” sau „)”, dar am găsit „${show(peek())}”`,
              peek().line,
            );
        }
        next();
        return { k: 'call', name: t.v, args, line };
      }
      return { k: 'var', name: t.v, line };
    }
    if (t.v === '(') {
      const e = expr();
      expect(')');
      return e;
    }
    throw new EngineError('syntax', `Nu înțeleg „${show(t)}” în acest loc`, line);
  }

  function newExpr(line: number): Expr {
    if (is('struct')) next();
    const ty = next();
    if (!NODE_TYPE_NAMES.includes(ty.v)) {
      throw new EngineError('unknown_symbol', `Tip necunoscut după new: „${show(ty)}”`, ty.line);
    }
    if (is('(') || is('{')) {
      const close = is('(') ? ')' : '}';
      next();
      const init: Expr[] = [];
      while (!is(close)) {
        if (peek().t === 'eof') throw new EngineError('syntax', `Lipsește „${close}”`, peek().line);
        init.push(assign());
        if (is(',')) next();
      }
      next();
      return { k: 'alloc', how: 'new', mode: init.length ? 'init' : 'zero', init, line };
    }
    if (is('['))
      throw new EngineError('unsupported', 'Vectorii de noduri nu sunt suportați aici', line);
    return { k: 'alloc', how: 'new', mode: 'garbage', init: [], line };
  }
}
