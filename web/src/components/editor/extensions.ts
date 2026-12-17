// CodeMirror extensions: prototype colours, pointer-variable colouring, executing line.
import { syntaxTree, HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { RangeSetBuilder, StateEffect, StateField, type Extension } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from '@codemirror/view';
import { tags as t } from '@lezer/highlight';

// ---- syntax colours (= .c-* classes of the prototype)
export const highlight = syntaxHighlighting(
  HighlightStyle.define([
    { tag: [t.comment, t.lineComment, t.blockComment], color: '#8f8e88', fontStyle: 'italic' },
    {
      tag: [
        t.keyword,
        t.controlKeyword,
        t.operatorKeyword,
        t.definitionKeyword,
        t.modifier,
        t.standard(t.typeName),
        t.bool,
      ],
      color: '#56c8ff',
    },
    { tag: [t.null, t.atom], color: '#ff8f7a' },
    { tag: [t.typeName, t.className], color: '#6ee7b7' },
    { tag: [t.number, t.character], color: '#f5c26b' },
    { tag: [t.string, t.processingInstruction, t.meta], color: '#6ee7b7' },
    { tag: [t.derefOperator, t.punctuation, t.operator], color: '#9a9993' },
  ]),
);

export const editorTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: 'var(--ed-bg)',
      color: 'var(--ed-ink)',
      height: '300px',
      fontSize: '14px',
    },
    '.cm-scroller': { fontFamily: 'var(--font-code)', lineHeight: '22px' },
    '.cm-content': { padding: '12px 0', caretColor: '#fff' },
    '.cm-line': { padding: '0 14px 0 10px' },
    '.cm-gutters': { backgroundColor: 'var(--ed-bg)', color: 'var(--ed-gutter)', border: 'none' },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 12px', minWidth: '44px' },
    '.cm-activeLine': { backgroundColor: 'transparent' },
    '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#8e8d87' },
    '&.cm-focused .cm-cursor': { borderLeftColor: '#fff' },
    '&.cm-focused': { outline: 'none' },
    '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
      backgroundColor: 'rgba(60,200,242,.3) !important',
    },
    '.cm-matchingBracket': {
      backgroundColor: 'rgba(255,255,255,.08)',
      outline: '1px solid #33353e',
    },
    '.cm-exec': { backgroundColor: 'rgba(60,200,242,.13)', boxShadow: 'inset 3px 0 0 #3cc8f2' },
    '.cm-exec-cond': { backgroundColor: 'rgba(245,179,1,.14)', boxShadow: 'inset 3px 0 0 #f5b301' },
    '.cm-exec-err': {
      backgroundColor: 'rgba(255,107,107,.18)',
      boxShadow: 'inset 3px 0 0 #ff6b6b',
    },
    '.v0': { color: 'var(--ev0)', fontWeight: '600' },
    '.v1': { color: 'var(--ev1)', fontWeight: '600' },
    '.v2': { color: 'var(--ev2)', fontWeight: '600' },
    '.v3': { color: 'var(--ev3)', fontWeight: '600' },
    '.v4': { color: 'var(--ev4)', fontWeight: '600' },
    '.v5': { color: 'var(--ev5)', fontWeight: '600' },
    '.c-n': { color: '#ff8f7a' },
    '.c-t': { color: '#6ee7b7' },
  },
  { dark: true },
);

// ---- executing line
export type LineTone = '' | 'cond' | 'err';
export const setExecLine = StateEffect.define<{ n: number; tone: LineTone }>();

export const execLine = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    let d = deco.map(tr.changes);
    for (const e of tr.effects) {
      if (!e.is(setExecLine)) continue;
      const { n, tone } = e.value;
      if (n < 1 || n > tr.state.doc.lines) d = Decoration.none;
      else {
        const line = tr.state.doc.line(n);
        const cls = tone === 'err' ? 'cm-exec-err' : tone === 'cond' ? 'cm-exec-cond' : 'cm-exec';
        d = Decoration.set([Decoration.line({ class: cls }).range(line.from)]);
      }
    }
    if (tr.docChanged) d = Decoration.none;
    return d;
  },
  provide: (f) => EditorView.decorations.from(f),
});

// ---- pointer colours (same as the stage tags) + NULL / malloc / free
export const setColors = StateEffect.define<Record<string, number>>();
const colorsField = StateField.define<Record<string, number>>({
  create: () => ({}),
  update: (v, tr) => tr.effects.reduce((acc, e) => (e.is(setColors) ? e.value : acc), v),
});

const SPECIAL: Record<string, string> = { NULL: 'c-n', malloc: 'c-t', calloc: 'c-t', free: 'c-t' };

function buildIdentDecos(view: EditorView): DecorationSet {
  const colors = view.state.field(colorsField);
  const b = new RangeSetBuilder<Decoration>();
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(view.state).iterate({
      from,
      to,
      enter(node) {
        if (node.name !== 'Identifier') return;
        const name = view.state.doc.sliceString(node.from, node.to);
        const cls = name in colors && colors[name]! <= 5 ? `v${colors[name]}` : SPECIAL[name];
        if (cls) b.add(node.from, node.to, Decoration.mark({ class: cls }));
      },
    });
  }
  return b.finish();
}

const identPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = buildIdentDecos(view);
    }
    update(u: ViewUpdate) {
      const colorsChanged = u.transactions.some((tr) => tr.effects.some((e) => e.is(setColors)));
      if (
        u.docChanged ||
        u.viewportChanged ||
        colorsChanged ||
        syntaxTree(u.startState) !== syntaxTree(u.state)
      ) {
        this.decorations = buildIdentDecos(u.view);
      }
    }
  },
  { decorations: (v) => v.decorations },
);

export const pointerColoring: Extension = [colorsField, identPlugin];
