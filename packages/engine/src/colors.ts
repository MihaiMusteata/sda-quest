// Pointer colour assignment, shared by the editor and the stage so that a pointer
// has the same colour in the code and on its tag. Index 0 is the main list pointer
// (head/top/front), 1..5 follow declaration order (cycling), 6 is the fallback.
import { tokenize, type Token } from './lexer.ts';
import { NODE_TYPE_NAMES } from './structs.ts';

export const POINTER_PALETTE_SIZE = 5;

export function pointerColors(code: string): Record<string, number> {
  const map: Record<string, number> = { head: 0, lista: 0 };
  let toks: Token[];
  try {
    toks = tokenize(code);
  } catch {
    return map;
  }
  let k = 0;
  let firstParamDone = false;
  let depth = 0; // paren depth
  let braces = 0; // parameter lists are parens outside any function body
  const assign = (name: string, main: boolean) => {
    if (name in map && !(main && name !== 'head')) return;
    if (main) map[name] = 0;
    else {
      map[name] = (k % POINTER_PALETTE_SIZE) + 1;
      k++;
    }
  };
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]!;
    if (t.v === '(') {
      if (depth === 0 && braces === 0) firstParamDone = false; // a new function's parameter list
      depth++;
    }
    if (t.v === ')') depth--;
    if (t.v === '{') braces++;
    if (t.v === '}') braces--;
    const isNodeType =
      (t.t === 'id' && NODE_TYPE_NAMES.includes(t.v)) ||
      (t.v === 'auto' && toks[i + 1]?.t === 'id');
    if (!isNodeType) continue;
    let j = i + 1;
    let stars = 0;
    while (toks[j]?.v === '*' || toks[j]?.v === '&' || toks[j]?.v === 'const') {
      if (toks[j]!.v === '*') stars++;
      j++;
    }
    const n = toks[j];
    if (n?.t !== 'id' || (stars === 0 && t.v !== 'auto')) continue;
    if (toks[j + 1]?.v === '(') continue; // function name (return type Node*)
    const inParams = depth > 0 && braces === 0;
    const main = inParams && !firstParamDone;
    if (inParams) firstParamDone = true;
    assign(n.v, main);
    // `Node *a, *b;`
    if (depth === 0) {
      let m = j + 1;
      let d = 0;
      while (m < toks.length && !(toks[m]!.v === ';' && d === 0)) {
        if (toks[m]!.v === '(') d++;
        if (toks[m]!.v === ')') d--;
        if (d === 0 && toks[m]!.v === ',') {
          let q = m + 1;
          while (toks[q]?.v === '*') q++;
          if (toks[q]?.t === 'id') assign(toks[q]!.v, false);
        }
        m++;
      }
    }
  }
  // Node** params are shown as "*name" on the stage
  for (const name of Object.keys(map)) if (!name.startsWith('*')) map['*' + name] ??= map[name]!;
  return map;
}
