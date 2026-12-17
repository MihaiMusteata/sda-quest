// zod schema for content. Used by tests/CI only (not shipped to the browser).
import { z } from 'zod';
import type { Level, Module } from './types.ts';

const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'folosește doar litere mici, cifre și „-”');

/** Restricted Markdown: **bold**, `code`, paragraphs. No HTML, balanced markers. */
export const restrictedMarkdown = z
  .string()
  .min(1)
  .refine((s) => !/<\/?[a-zA-Z][^>]*>/.test(s), 'HTML nu este permis — folosește **bold** și `cod`')
  .refine((s) => (s.match(/`/g)?.length ?? 0) % 2 === 0, 'un `cod` nu este închis')
  .refine(
    (s) => (s.replace(/`[^`]*`/g, '').match(/\*\*/g)?.length ?? 0) % 2 === 0,
    'un **bold** nu este închis',
  );

const int = z.number().int().min(-999).max(9999);

const paramSpec = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('list'), name: z.string().min(1) }),
  z.object({
    kind: z.literal('ptr'),
    name: z.string().min(1),
    at: z.union([z.number().int().min(0), z.literal('last'), z.null()]),
  }),
  z.object({ kind: z.literal('int'), name: z.string().min(1), value: int }),
]);

const returnSpec = z.discriminatedUnion('type', [
  z.object({ type: z.literal('void') }),
  z.object({ type: z.literal('int'), expect: int }),
  z.object({ type: z.literal('bool'), expect: z.boolean() }),
  z.object({ type: z.literal('ptr'), expect: z.number().int().min(0).nullable() }),
]);

const extraCase = z.object({
  note: z.string().min(3),
  list: z.array(int).max(12),
  args: z.record(z.string(), int).optional(),
  expect: z.array(int).max(16),
  returnExpect: z.union([int, z.boolean(), z.null()]).optional(),
});

export const levelSchema = z
  .object({
    id: slug,
    moduleId: slug,
    title: z.string().min(3).max(40),
    difficulty: z.enum(['usor', 'mediu', 'boss']),
    xp: z.number().int().min(10).max(500).multipleOf(10),
    text: restrictedMarkdown,
    params: z.array(paramSpec).min(1),
    list: z.array(int).max(8, 'cel mult 8 noduri, ca să încapă pe scenă'),
    expect: z.array(int).max(10),
    returns: returnSpec.optional(),
    expectPtrs: z
      .record(z.string(), z.union([z.number().int().min(0), z.literal('last'), z.null()]))
      .optional(),
    starter: z.string().min(10),
    ref: z.string().min(10),
    hints: z.array(restrictedMarkdown).min(2).max(5),
    demoWrong: z.string().optional(),
    boss: z.boolean().optional(),
    fn: z.string().optional(),
    struct: z.enum(['singly', 'doubly']).optional(),
    visualizer: z.enum(['linked-list', 'stack', 'queue']).optional(),
    cases: z.array(extraCase).max(6).optional(),
  })
  .strict()
  .refine((l) => l.params[0]?.kind === 'list', {
    message: 'primul parametru trebuie să fie lista (kind: "list")',
  })
  .refine((l) => (l.difficulty === 'boss') === !!l.boss, {
    message: 'difficulty "boss" și boss: true merg împreună',
  })
  .refine(
    (l) =>
      !l.cases?.some((c) =>
        Object.keys(c.args ?? {}).some(
          (k) => !l.params.some((p) => p.kind === 'int' && p.name === k),
        ),
      ),
    {
      message: 'cases[].args poate folosi doar parametrii int ai nivelului',
    },
  )
  .refine(
    (l) =>
      !l.cases?.some(
        (c) => !!(l.returns && l.returns.type !== 'void') !== (c.returnExpect !== undefined),
      ),
    {
      message: 'cases[].returnExpect este obligatoriu exact când nivelul returnează o valoare',
    },
  );

export const moduleSchema = z
  .object({
    id: slug,
    number: z.number().int().min(1),
    title: z.string().min(3),
    description: z.string().min(3),
    status: z.enum(['available', 'soon']),
    visualizer: z.enum(['linked-list', 'stack', 'queue']),
    levels: z.array(levelSchema),
  })
  .strict()
  .refine((m) => m.status === 'soon' || m.levels.length > 0, {
    message: 'un modul disponibil are cel puțin un nivel',
  })
  .refine((m) => m.levels.every((l) => l.moduleId === m.id), {
    message: 'fiecare nivel are moduleId = id-ul modulului',
  })
  .refine((m) => new Set(m.levels.map((l) => l.id)).size === m.levels.length, {
    message: 'id-urile nivelurilor trebuie să fie unice',
  });

// Compile-time check that the schema and the TS types agree.
type Assert<T extends true> = T;
export type _LevelMatches = Assert<z.infer<typeof levelSchema> extends Level ? true : false>;
export type _ModuleMatches = Assert<z.infer<typeof moduleSchema> extends Module ? true : false>;
