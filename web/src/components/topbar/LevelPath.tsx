import { levelKey, type Level, type Module } from '@sda/content';
import { Link } from 'react-router-dom';
import { useProgress } from '../../progress/useProgress.ts';
import { StarIcon } from '../Icons.tsx';
import s from './LevelPath.module.css';

/** Connected circles for the levels of the current module. */
export function LevelPath({ module, current }: { module: Module; current: Level }) {
  const p = useProgress();
  return (
    <nav className={s.path} aria-label="Niveluri">
      {module.levels.map((l, i) => {
        const done = (p.levels[levelKey(l)]?.stars ?? 0) > 0;
        const cur = l.id === current.id;
        const cls = [s.pip, done && s.done, cur && s.cur, l.boss && s.boss]
          .filter(Boolean)
          .join(' ');
        return (
          <Link
            key={l.id}
            to={`/learn/${module.id}/${l.id}`}
            className={cls}
            aria-label={`Nivelul ${i + 1}: ${l.title}${done ? ', rezolvat' : ''}`}
            aria-current={cur ? 'step' : undefined}
          >
            <span className={s.pc}>{done ? <StarIcon /> : l.boss ? 'B' : i + 1}</span>
            <span className={s.pl}>{cur ? l.title : `Nivel ${i + 1}`}</span>
          </Link>
        );
      })}
    </nav>
  );
}
