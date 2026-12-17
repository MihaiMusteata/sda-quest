import { DIFFICULTY_LABEL, getModule, levelNumber, type Level } from '@sda/content';
import { Fragment } from 'react';
import type { SessionState } from '../../session/LevelSession.ts';
import { Md, MdBlocks } from '../Markdown.tsx';
import { Mascot } from './Mascot.tsx';
import s from './TaskCard.module.css';

function Chain({ values, goal }: { values: number[]; goal?: boolean }) {
  if (!values.length) return <span className={s.empty}>NULL</span>;
  return (
    <>
      {values.map((v, i) => (
        <Fragment key={i}>
          {i > 0 && (
            <span className={s.sa} aria-hidden="true">
              →
            </span>
          )}
          <span className={`${s.sc} ${goal ? s.g : ''}`}>{v}</span>
        </Fragment>
      ))}
    </>
  );
}

function returnLabel(l: Level) {
  const r = l.returns;
  if (!r || r.type === 'void') return null;
  if (r.type === 'int') return `returnează ${r.expect}`;
  if (r.type === 'bool') return `returnează ${r.expect ? 'true' : 'false'}`;
  return r.expect === null ? 'returnează NULL' : `returnează nodul ${l.expect[r.expect]}`;
}

interface Props {
  state: SessionState;
  onHint: () => void;
  onSolution: () => void;
}

export function TaskCard({ state, onHint, onSolution }: Props) {
  const l = state.level;
  const mod = getModule(l.moduleId);
  const n = state.hints;
  const ret = returnLabel(l);
  const diffCls = l.difficulty === 'mediu' ? s.mediu : l.difficulty === 'boss' ? s.boss : '';
  return (
    <section className={`card ${s.task}`} aria-labelledby="lvTitle">
      <div className={s.crumb}>
        Nivelul {levelNumber(l)} · {mod?.title}
      </div>
      <div className={s.th}>
        <h1 id="lvTitle">{l.title}</h1>
        <span className={`${s.diff} ${diffCls}`}>
          {DIFFICULTY_LABEL[l.difficulty]} · {l.xp} XP
        </span>
      </div>
      <MdBlocks text={l.text} className={s.text} />
      <div className={s.scop} aria-label="Lista de pornire și scopul">
        <span className={s.sl}>Start</span>
        <Chain values={l.list} />
        <span className={s.sl}>Scop</span>
        <Chain values={l.expect} goal />
        {ret && <span className={s.ret}>· {ret}</span>}
      </div>
      <Mascot pose={state.mascot.pose} text={state.mascot.text} seq={state.mascot.seq} />
      <div className={s.hrow}>
        <button type="button" className="btn" onClick={onHint} disabled={n >= l.hints.length}>
          {n >= l.hints.length ? 'Nu mai sunt indicii' : `Indiciu ${n}/${l.hints.length}`}
        </button>
        {state.attempts >= 2 && !state.solutionShown && (
          <button type="button" className="btn" onClick={onSolution}>
            Arată soluția · max 1 stea
          </button>
        )}
      </div>
      {n > 0 && (
        <ol className={s.hints} aria-label="Indicii">
          {l.hints.slice(0, n).map((h, i) => (
            <li key={i}>
              <span aria-hidden="true">{i + 1}</span>
              <p>
                <Md text={h} />
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
