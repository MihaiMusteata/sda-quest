// deno test supabase/functions/submit  (after `pnpm vendor:functions`)
import { judge, parseBody, starsForAttempt } from './logic.ts';

const eq = (a: unknown, b: unknown, msg: string) => {
  if (JSON.stringify(a) !== JSON.stringify(b))
    throw new Error(`${msg}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);
};

Deno.test('parseBody validates input', () => {
  eq(typeof parseBody(null), 'string', 'null');
  eq(typeof parseBody({ levelId: '../etc', code: '' }), 'string', 'bad level id');
  eq(typeof parseBody({ levelId: 'a/b', code: 'x'.repeat(20001) }), 'string', 'code too long');
  eq(typeof parseBody({ levelId: 'a/b', code: '', importStars: 5 }), 'string', 'bad importStars');
  eq(
    parseBody({ levelId: 'a/b', code: 'c', hintsUsed: 1, solutionShown: true }),
    {
      levelId: 'a/b',
      code: 'c',
      hintsUsed: 1,
      solutionShown: true,
    },
    'valid',
  );
});

Deno.test('judge re-runs the engine (a forged "ok" without correct code fails)', () => {
  const wrong = judge({
    levelId: 'liste-simple/adauga-inceput',
    code: 'void f(Node*& head, int val) {}',
    hintsUsed: 0,
    solutionShown: false,
  });
  eq(wrong?.ok, false, 'empty function is wrong');
  const right = judge({
    levelId: 'liste-simple/adauga-inceput',
    code: 'void f(Node*& head, int val) { head = new Node{val, head}; }',
    hintsUsed: 0,
    solutionShown: false,
  });
  eq(right?.ok, true, 'correct function is ok');
  eq(
    judge({ levelId: 'nu/exista', code: '', hintsUsed: 0, solutionShown: false }),
    null,
    'unknown level',
  );
});

Deno.test('stars: import never exceeds the guest stars', () => {
  eq(
    starsForAttempt(1, { levelId: 'a/b', code: '', hintsUsed: 0, solutionShown: false }),
    3,
    '3 stars',
  );
  eq(
    starsForAttempt(1, {
      levelId: 'a/b',
      code: '',
      hintsUsed: 0,
      solutionShown: false,
      importStars: 2,
    }),
    2,
    'capped',
  );
});
