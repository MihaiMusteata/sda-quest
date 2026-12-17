import { STRUCTS } from '@sda/engine';
import type { SessionState } from '../../session/LevelSession.ts';
import { FileIcon, PlayIcon } from '../Icons.tsx';
import { CodeEditor } from './CodeEditor.tsx';
import s from './EditorPanel.module.css';

interface Props {
  state: SessionState;
  onChange: (code: string) => void;
  onRun: () => void;
  onReset: () => void;
  onSpeed: (v: number) => void;
}

export function EditorPanel({ state, onChange, onRun, onReset, onSpeed }: Props) {
  const struct = STRUCTS[state.level.struct ?? 'singly'].display;
  const [pre, name, post] = ['struct ', 'Node', struct.slice('struct Node'.length)];
  const running = state.playing && !state.demo;
  return (
    <section className={`card ${s.ed}`} aria-label="Editor de cod">
      <div className={s.tabs}>
        <span className={s.tab}>
          <FileIcon />
          main.cpp · C++
        </span>
        <small>Ctrl + Enter rulează</small>
      </div>
      <pre className={s.struct} aria-label="Structura nodului">
        {pre}
        <b>{name}</b>
        {post}
      </pre>
      <CodeEditor
        code={state.code}
        onChange={onChange}
        onRun={onRun}
        line={state.line}
        colors={state.colors}
      />
      <div
        className={`${s.strip} ${state.strip.tone ? s[state.strip.tone] : ''}`}
        role="status"
        aria-live="polite"
      >
        <span>{state.strip.text}</span>
      </div>
      <div className={s.ctr}>
        <button
          type="button"
          className={`btn ${s.run} ${running || state.busy ? s.busy : ''}`}
          onClick={onRun}
          aria-keyshortcuts="Control+Enter"
        >
          <PlayIcon />
          Rulează codul
        </button>
        <button type="button" className="btn" onClick={onReset}>
          Reset
        </button>
        <select
          aria-label="Viteza animației"
          value={state.speed}
          onChange={(e) => onSpeed(Number(e.target.value))}
        >
          <option value={0.5}>0,5×</option>
          <option value={1}>1×</option>
          <option value={2}>2×</option>
        </select>
      </div>
    </section>
  );
}
