import type { Snapshot } from '@sda/engine';
import type { KeyboardEvent, MouseEvent } from 'react';
import { FirstIcon, LastIcon, PauseIcon, PlayIcon, PrevIcon } from '../Icons.tsx';
import s from './Timeline.module.css';

interface Props {
  steps: Snapshot[];
  i: number;
  playing: boolean;
  demo: boolean;
  onSeek: (k: number) => void;
  onFirst: () => void;
  onPrev: () => void;
  onToggle: () => void;
  onNext: () => void;
  onLast: () => void;
}

export function Timeline({
  steps,
  i,
  playing,
  demo,
  onSeek,
  onFirst,
  onPrev,
  onToggle,
  onNext,
  onLast,
}: Props) {
  const n = steps.length;
  const cur = steps[i];
  const click = (e: MouseEvent<HTMLDivElement>) => {
    if (!n) return;
    const r = e.currentTarget.getBoundingClientRect();
    onSeek(Math.round(((e.clientX - r.left) / r.width) * (n - 1)));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!n) return;
    const map: Record<string, number> = {
      ArrowLeft: i - 1,
      ArrowRight: i + 1,
      Home: 0,
      End: n - 1,
    };
    if (e.key in map) {
      e.preventDefault();
      onSeek(map[e.key]!);
    }
  };
  return (
    <div className={s.tlw}>
      <div
        className={s.trk}
        onClick={click}
        onKeyDown={key}
        role="slider"
        tabIndex={n ? 0 : -1}
        aria-label="Pașii execuției"
        aria-valuemin={0}
        aria-valuemax={Math.max(0, n - 1)}
        aria-valuenow={i}
        aria-valuetext={n ? `Pasul ${i} din ${n - 1}` : 'Niciun pas'}
      >
        {steps.map((st, k) => (
          <span
            key={k}
            className={[s.tk, s[st.kind], k === i && s.now, k < i && s.past]
              .filter(Boolean)
              .join(' ')}
          />
        ))}
      </div>
      <div className={s.tlm}>
        <span>
          <span className={s.stepNo}>{n ? `Pasul ${i} din ${n - 1}` : 'Pasul 0'}</span> ·{' '}
          <span>
            {cur && cur.line > 0
              ? `${demo ? 'soluția corectă · ' : ''}linia ${cur.line}`
              : 'starea inițială'}
          </span>
        </span>
        <div className={s.pl2}>
          <button type="button" className="btn" aria-label="La început" onClick={onFirst}>
            <FirstIcon />
          </button>
          <button type="button" className="btn" aria-label="Pasul anterior" onClick={onPrev}>
            <PrevIcon />
          </button>
          <button
            type="button"
            className={`btn ${s.play}`}
            aria-label={playing ? 'Pauză' : 'Redă'}
            onClick={onToggle}
          >
            {playing ? <PauseIcon /> : <PlayIcon />}
          </button>
          <button type="button" className="btn" aria-label="Pasul următor" onClick={onNext}>
            <PlayIcon />
          </button>
          <button type="button" className="btn" aria-label="La final" onClick={onLast}>
            <LastIcon />
          </button>
        </div>
      </div>
    </div>
  );
}
