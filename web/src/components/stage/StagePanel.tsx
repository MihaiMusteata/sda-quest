import { levelKey, visualizerOf, type Level } from '@sda/content';
import { Fragment, useLayoutEffect, useRef } from 'react';
import { prefersReducedMotion } from '../../lib/theme.ts';
import type { LevelSession, SessionState } from '../../session/LevelSession.ts';
import { getVisualizer } from '../../stage/registry.ts';
import { StageController } from '../../stage/StageController.ts';
import { PlayIcon } from '../Icons.tsx';
import { Confetti } from './Confetti.tsx';
import { ResultCard } from './ResultCard.tsx';
import s from './StagePanel.module.css';
import { Timeline } from './Timeline.tsx';

function Expected({ level, state }: { level: Level; state: ('ok' | 'bad')[] | null }) {
  const r = level.returns;
  return (
    <div className={s.exp}>
      <b>Rezultat așteptat</b>
      <span className={s.chain}>
        {level.expect.map((v, i) => (
          <Fragment key={i}>
            <span className={`${s.ec} ${state ? s[state[i] ?? 'bad'] : ''}`}>{v}</span>
            <span className={s.ea} aria-hidden="true" />
          </Fragment>
        ))}
        <span className={`${s.ec} ${s.nul}`}>NULL</span>
      </span>
      {r && r.type !== 'void' && (
        <span className={s.ret}>
          · return{' '}
          {r.type === 'bool'
            ? String(r.expect)
            : r.type === 'ptr'
              ? r.expect === null
                ? 'NULL'
                : `→ ${level.expect[r.expect]}`
              : r.expect}
        </span>
      )}
    </div>
  );
}

export function StagePanel({ session, state }: { session: LevelSession; state: SessionState }) {
  const svg = useRef<SVGSVGElement>(null);
  const ctrl = useRef<StageController | null>(null);
  const kind = visualizerOf(state.level);
  const key = levelKey(state.level);

  // one controller per mounted svg; visualizer follows the level. Layout effect so the
  // viewBox is set before the first paint (no layout shift).
  useLayoutEffect(() => {
    const c = new StageController(
      svg.current!,
      getVisualizer(kind),
      session.colorOf,
      prefersReducedMotion,
    );
    ctrl.current = c;
    session.attachStage(c);
    return () => {
      session.detachStage();
      c.destroy();
      ctrl.current = null;
    };
    // re-create when the level (and possibly its visualizer) changes
  }, [session, kind, key]);

  const cur = state.current;
  const size = ctrl.current?.size() ?? { W: 780, H: 355 };
  const { callout } = state;
  // on phones the stage scrolls horizontally (and clips), so the callout sits under the board
  const compact =
    !!callout && typeof matchMedia === 'function' && matchMedia('(max-width: 700px)').matches;
  const colorOf = session.colorOf;
  const steps = state.steps;
  const head = steps.length ? `· pasul ${state.i} din ${steps.length - 1}` : '';
  const val = (id: number) => cur.nodes.find((n) => n.id === id)?.data ?? '?';

  return (
    <section className={`card ${s.stg}`} aria-label="Vizualizarea execuției">
      <div className={s.sh}>
        <h2>
          Vizualizare execuție <span>{head}</span>
        </h2>
        <button type="button" className={`btn ${s.demo}`} onClick={() => void session.demo()}>
          <PlayIcon />
          Vezi demonstrația
        </button>
      </div>
      <div className={s.board}>
        <Expected level={state.level} state={state.expState} />
        <div className={s.scroller}>
          <div className={s.svgWrap}>
            <svg
              ref={svg}
              className={`stage-svg ${s.svg}`}
              role="img"
              aria-label={`Lista înlănțuită: ${cur.head == null ? 'goală' : 'vezi explicația de mai jos'}`}
            />
            {callout && !compact && (
              <div
                className={s.callout}
                role="alert"
                style={{
                  left: `${Math.min(Math.max((callout.x / size.W) * 100, 14), 86)}%`,
                  top: `${((callout.y + 62) / size.H) * 100}%`,
                }}
              >
                <b aria-hidden="true">!</b>
                <span>{callout.text}</span>
              </div>
            )}
          </div>
        </div>
        {callout && compact && (
          <div className={`${s.callout} ${s.calloutBlock}`} role="alert">
            <b aria-hidden="true">!</b>
            <span>{callout.text}</span>
          </div>
        )}
      </div>
      <Timeline
        steps={steps}
        i={state.i}
        playing={state.playing}
        demo={state.demo}
        onSeek={(k) => session.seek(k)}
        onFirst={() => session.first()}
        onPrev={() => void session.step(-1)}
        onToggle={() => session.togglePlay()}
        onNext={() => void session.step(1)}
        onLast={() => void session.last()}
      />
      <div
        className={`${s.cap} ${state.caption.tone ? s[state.caption.tone] : ''}`}
        aria-live="polite"
      >
        <b>Explicație:</b>
        <span>{state.caption.text}</span>
      </div>
      <div className={s.vars} aria-label="Variabile">
        {cur.ptrs
          .filter((p) => p.to !== 'ref' || p.ref)
          .map((p) => (
            <span
              key={`p-${p.name}`}
              className={`${s.chip} ${s[`p${colorOf(p.name)}`] ?? ''} ${cur.ptrError === p.name ? s.bad : ''}`}
            >
              <i />
              <b>{p.name}</b> →{' '}
              {p.to === null
                ? 'NULL'
                : p.to === 'garbage'
                  ? '?'
                  : p.to === 'ref'
                    ? `&${p.ref}`
                    : val(p.to)}
            </span>
          ))}
        {cur.ints.map((v) => (
          <span key={`i-${v.name}`} className={`${s.chip} ${s.int}`}>
            <b>{v.name}</b> = {v.v ?? '?'}
          </span>
        ))}
      </div>
      {state.result && (
        <ResultCard
          result={state.result}
          onStepByStep={() => session.stepByStep()}
          onHint={() => session.giveHint()}
          hintsLeft={state.hints < state.level.hints.length}
        />
      )}
      <Confetti fire={state.confetti} />
    </section>
  );
}
