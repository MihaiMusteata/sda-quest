import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { cpp } from '@codemirror/lang-cpp';
import { bracketMatching, indentUnit } from '@codemirror/language';
import { EditorState, Prec } from '@codemirror/state';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { useEffect, useRef } from 'react';
import {
  editorTheme,
  execLine,
  highlight,
  pointerColoring,
  setColors,
  setExecLine,
  type LineTone,
} from './extensions.ts';

interface Props {
  code: string;
  onChange: (code: string) => void;
  onRun: () => void;
  line: { n: number; tone: LineTone };
  colors: Record<string, number>;
}

export function CodeEditor({ code, onChange, onRun, line, colors }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const cb = useRef({ onChange, onRun });
  cb.current = { onChange, onRun };

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: code,
        extensions: [
          Prec.highest(
            keymap.of([
              {
                key: 'Mod-Enter',
                run: () => {
                  cb.current.onRun();
                  return true;
                },
              },
            ]),
          ),
          lineNumbers(),
          history(),
          bracketMatching(),
          indentUnit.of('    '),
          EditorState.tabSize.of(4),
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          cpp(),
          highlight,
          editorTheme,
          execLine,
          pointerColoring,
          EditorView.contentAttributes.of({
            'aria-label': 'Codul funcției',
            spellcheck: 'false',
            autocapitalize: 'off',
          }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) cb.current.onChange(u.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = v;
    return () => {
      v.destroy();
      view.current = null;
    };
    // created once; later changes flow through the effects below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // external code changes (reset, show solution, level change)
  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== code) {
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: code } });
    }
  }, [code]);

  useEffect(() => {
    view.current?.dispatch({ effects: setColors.of(colors) });
  }, [colors]);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const effects = [setExecLine.of(line)];
    if (line.n >= 1 && line.n <= v.state.doc.lines) {
      effects.push(
        EditorView.scrollIntoView(v.state.doc.line(line.n).from, { y: 'nearest' }) as never,
      );
    }
    v.dispatch({ effects });
  }, [line]);

  return <div ref={host} className="cm-host" />;
}
