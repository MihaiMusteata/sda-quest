// Static checks run after parsing and before execution, so that mistakes in code
// that never executes are still reported (as a real compiler would).
import type { Expr, FuncDef, Program, Stmt, TypeRef } from './ast.ts';
import { EngineError } from './errors.ts';
import type { EngineLevel } from './types.ts';

const BUILTIN_CALLS = new Set<string>([]);

/** Picks the function that the level runs. */
export function entryFunction(prog: Program, level: EngineLevel): FuncDef {
  if (level.fn) {
    const named = prog.funcs.find((f) => f.name === level.fn);
    if (named) return named;
  }
  return prog.funcs[prog.funcs.length - 1]!;
}

const typeName = (t: TypeRef) =>
  (t.base === 'node' ? 'Node' : t.base) + '*'.repeat(t.ptr) + (t.ref ? '&' : '');

/** Verifies the entry function still matches the signature given in the task. */
export function checkSignature(fn: FuncDef, level: EngineLevel): void {
  const specs = level.params;
  if (fn.params.length !== specs.length) {
    throw new EngineError(
      'signature',
      `Funcția trebuie să aibă ${specs.length} ${specs.length === 1 ? 'parametru' : 'parametri'}, ca în semnătura inițială`,
      fn.line,
    );
  }
  fn.params.forEach((p, i) => {
    const s = specs[i]!;
    const isPtr = (p.type.base === 'node' || p.type.base === 'auto') && p.type.ptr >= 1;
    if (s.kind !== 'int' && !isPtr) {
      throw new EngineError(
        'signature',
        `Parametrul „${p.name}” trebuie să fie un pointer la nod (Node*), nu ${typeName(p.type)}`,
        p.line,
      );
    }
    if (s.kind === 'int' && (p.type.ptr > 0 || p.type.base === 'node')) {
      throw new EngineError(
        'signature',
        `Parametrul „${p.name}” trebuie să fie de tip int`,
        p.line,
      );
    }
  });
  const want = level.returns?.type ?? 'void';
  const got = fn.ret;
  const gotKind =
    got.base === 'void' ? 'void' : got.ptr > 0 ? 'ptr' : got.base === 'node' ? 'ptr' : 'num';
  const wantKind = want === 'void' ? 'void' : want === 'ptr' ? 'ptr' : 'num';
  if (gotKind !== wantKind) {
    const label = { void: 'void', int: 'int', bool: 'bool', ptr: 'Node*' }[want];
    throw new EngineError(
      'signature',
      `Funcția „${fn.name}” trebuie să returneze ${label}, ca în semnătura inițială`,
      fn.line,
    );
  }
}

/** Undeclared variables / functions, wrong argument counts, break outside loops. */
export function checkProgram(prog: Program): void {
  const funcs = new Map(prog.funcs.map((f) => [f.name, f]));
  for (const fn of prog.funcs) {
    const scopes: Set<string>[] = [new Set(fn.params.map((p) => p.name))];
    const declared = (n: string) => scopes.some((s) => s.has(n));
    let loops = 0;

    const ex = (e: Expr | null): void => {
      if (!e) return;
      switch (e.k) {
        case 'num':
        case 'null':
          return;
        case 'var':
          if (!declared(e.name)) {
            throw new EngineError('unknown_symbol', `„${e.name}” nu este declarat`, e.line);
          }
          return;
        case 'field':
        case 'deref':
        case 'addr':
        case 'unary':
        case 'incdec':
          ex(e.e);
          return;
        case 'alloc':
          e.init.forEach(ex);
          return;
        case 'bin':
        case 'assign':
          ex(e.l);
          ex(e.r);
          return;
        case 'ternary':
          ex(e.c);
          ex(e.a);
          ex(e.b);
          return;
        case 'call': {
          const f = funcs.get(e.name);
          if (!f && !BUILTIN_CALLS.has(e.name)) {
            throw new EngineError('unknown_symbol', `Funcția „${e.name}” nu există`, e.line);
          }
          if (f && f.params.length !== e.args.length) {
            throw new EngineError(
              'syntax',
              `Funcția „${e.name}” primește ${f.params.length} argumente, nu ${e.args.length}`,
              e.line,
            );
          }
          e.args.forEach(ex);
          return;
        }
      }
    };

    const st = (s: Stmt | null): void => {
      if (!s) return;
      switch (s.k) {
        case 'block':
          scopes.push(new Set());
          s.body.forEach(st);
          scopes.pop();
          return;
        case 'empty':
        case 'output':
          return;
        case 'decl':
          for (const v of s.vars) {
            ex(v.init);
            scopes[scopes.length - 1]!.add(v.name);
          }
          return;
        case 'expr':
          ex(s.e);
          return;
        case 'if':
          ex(s.c);
          st(s.then);
          st(s.else);
          return;
        case 'while':
          ex(s.c);
          loops++;
          st(s.body);
          loops--;
          return;
        case 'dowhile':
          loops++;
          st(s.body);
          loops--;
          ex(s.c);
          return;
        case 'for':
          scopes.push(new Set());
          st(s.init);
          ex(s.c);
          ex(s.step);
          loops++;
          st(s.body);
          loops--;
          scopes.pop();
          return;
        case 'return':
          ex(s.e);
          if (s.e && fn.ret.base === 'void' && fn.ret.ptr === 0) {
            throw new EngineError(
              'syntax',
              `Funcția „${fn.name}” este void, deci nu poate returna o valoare`,
              s.line,
            );
          }
          return;
        case 'free':
          ex(s.e);
          return;
        case 'break':
        case 'continue':
          if (!loops) {
            throw new EngineError('syntax', `„${s.k}” poate fi folosit doar într-o buclă`, s.line);
          }
          return;
      }
    };
    st(fn.body);
  }
}
