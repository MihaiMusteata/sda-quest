import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '../../lib/theme.ts';
import s from './StagePanel.module.css';

const COLORS = ['var(--cy)', 'var(--ok)', 'var(--sun)', 'var(--p0)', 'var(--p1)'];

interface Piece {
  left: number;
  delay: number;
  dx: number;
  r: number;
}

/** 44 falling pieces whenever `fire` changes (disabled under prefers-reduced-motion). */
export function Confetti({ fire }: { fire: number }) {
  const [pieces, setPieces] = useState<Piece[]>([]);
  useEffect(() => {
    if (!fire || prefersReducedMotion()) return;
    // decorative randomness only — never part of the engine
    setPieces(
      Array.from({ length: 44 }, () => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.3,
        dx: (Math.random() * 2 - 1) * 120,
        r: Math.random() * 720,
      })),
    );
    const t = setTimeout(() => setPieces([]), 2200);
    return () => clearTimeout(t);
  }, [fire]);
  return (
    <div className={s.conf} aria-hidden="true">
      {pieces.map((p, i) => (
        <i
          key={`${fire}-${i}`}
          style={
            {
              left: `${p.left}%`,
              background: COLORS[i % 5],
              animationDelay: `${p.delay}s`,
              '--dx': `${p.dx}px`,
              '--r': `${p.r}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
