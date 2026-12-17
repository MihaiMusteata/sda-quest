import { EngineError } from './errors.ts';

export type TokenType = 'id' | 'num' | 'str' | 'op' | 'eof';

export interface Token {
  t: TokenType;
  v: string;
  /** numeric value for `num` tokens */
  n?: number;
  line: number;
}

// Longest operators first so that "->" wins over "-".
const OPS = [
  '<<=',
  '>>=',
  '->',
  '==',
  '!=',
  '<=',
  '>=',
  '&&',
  '||',
  '++',
  '--',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '<<',
  '>>',
  '::',
  '=',
  '<',
  '>',
  '!',
  '+',
  '-',
  '*',
  '&',
  '(',
  ')',
  '{',
  '}',
  ';',
  ',',
  '/',
  '%',
  '.',
  '[',
  ']',
  '?',
  ':',
  '~',
  '^',
  '|',
];

const isIdStart = (c: string) => /[A-Za-z_]/.test(c);
const isIdChar = (c: string) => /[A-Za-z0-9_]/.test(c);
const isDigit = (c: string) => c >= '0' && c <= '9';

/** Splits source into tokens. Comments and preprocessor lines are dropped. */
export function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  let line = 1;
  while (i < src.length) {
    const c = src[i]!;
    if (c === '\n') {
      line++;
      i++;
      continue;
    }
    if (c === ' ' || c === '\t' || c === '\r' || c === '\f' || c === '\v' || c === ' ') {
      i++;
      continue;
    }
    if (src.startsWith('//', i)) {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if (src.startsWith('/*', i)) {
      const j = src.indexOf('*/', i + 2);
      const end = j < 0 ? src.length : j + 2;
      for (let k = i; k < end; k++) if (src[k] === '\n') line++;
      i = end;
      continue;
    }
    if (c === '#') {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if (c === '"') {
      let j = i + 1;
      while (j < src.length && src[j] !== '"' && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      out.push({ t: 'str', v: src.slice(i, j + 1), line });
      i = j + 1;
      continue;
    }
    if (c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== "'" && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      const body = src.slice(i + 1, j);
      const ch = body.startsWith('\\')
        ? (({ n: 10, t: 9, '0': 0 } as Record<string, number>)[body[1] ?? ''] ?? body.charCodeAt(1))
        : body.charCodeAt(0);
      out.push({ t: 'num', v: src.slice(i, j + 1), n: Number.isNaN(ch) ? 0 : ch, line });
      i = j + 1;
      continue;
    }
    if (isIdStart(c)) {
      let j = i;
      while (j < src.length && isIdChar(src[j]!)) j++;
      out.push({ t: 'id', v: src.slice(i, j), line });
      i = j;
      continue;
    }
    if (isDigit(c)) {
      let j = i;
      while (j < src.length && isDigit(src[j]!)) j++;
      if (src[j] === '.' && isDigit(src[j + 1] ?? '')) {
        throw new EngineError(
          'unsupported',
          'Numerele zecimale nu sunt suportate aici — folosește doar numere întregi',
          line,
        );
      }
      const text = src.slice(i, j);
      out.push({ t: 'num', v: text, n: Number(text), line });
      i = j;
      continue;
    }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (op) {
      out.push({ t: 'op', v: op, line });
      i += op.length;
      continue;
    }
    throw new EngineError('unknown_char', `Caracter necunoscut „${c}”`, line);
  }
  out.push({ t: 'eof', v: '', line });
  return out;
}
