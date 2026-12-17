import { accountLevel, type Level, type Module } from '@sda/content';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { setTheme, useTheme } from '../../lib/theme.ts';
import { totals } from '../../progress/store.ts';
import { useProgress } from '../../progress/useProgress.ts';
import { FlameIcon, MapIcon, MoonIcon, StarIcon, SunIcon } from '../Icons.tsx';
import { LevelPath } from './LevelPath.tsx';
import { ImportBanner } from '../account/ImportBanner.tsx';
import s from './TopBar.module.css';

interface Props {
  module?: Module;
  level?: Level;
  /** account menu (rendered by the app shell; differs for guests and signed-in users) */
  account?: ReactNode;
}

export function TopBar({ module, level, account }: Props) {
  const p = useProgress();
  const t = totals(p);
  const xp = accountLevel(t.xp);
  const theme = useTheme();
  return (
    <>
      <header className={s.top}>
        <Link to="/" className={s.brand} aria-label="SDA Quest — acasă">
          <img src="/mascot/icon.webp" alt="" width={40} height={40} />
          SDA Quest <span className={s.lang}>C / C++</span>
        </Link>
        {module && level ? (
          <LevelPath module={module} current={level} />
        ) : (
          <span className={s.spacer} />
        )}
        <div className={s.hud}>
          <span className={`${s.hc} ${s.fl}`} title="Zile la rând">
            <FlameIcon />
            <span>
              {t.streak} {t.streak === 1 ? 'zi' : 'zile'}
              <span className="sr-only"> la rând</span>
            </span>
          </span>
          <span className={`${s.hc} ${s.sr}`} title="Stele">
            <StarIcon />
            <span>
              {t.stars} / {t.maxStars}
              <span className="sr-only"> stele</span>
            </span>
          </span>
          <span className={`${s.hc} ${s.xp}`} title={`Nivelul contului: ${xp.level}`}>
            <span className={s.shield} aria-label={`Nivelul contului ${xp.level}`}>
              {xp.level}
            </span>
            <span className={s.xb}>
              <span
                className={s.bar}
                role="progressbar"
                aria-label="XP în nivelul curent"
                aria-valuemin={0}
                aria-valuemax={200}
                aria-valuenow={xp.inLevel}
              >
                <span className={s.fill} style={{ width: `${xp.pct}%` }} />
              </span>
              <span className={s.xpTxt}>{xp.inLevel} / 200 XP</span>
            </span>
          </span>
          <div className={s.thm} role="group" aria-label="Temă">
            <button
              type="button"
              aria-pressed={theme === 'light'}
              aria-label="Light (temă luminoasă)"
              onClick={() => setTheme('light')}
            >
              <SunIcon />
              <span aria-hidden="true">Light</span>
            </button>
            <button
              type="button"
              aria-pressed={theme === 'dark'}
              aria-label="Dark (temă întunecată)"
              onClick={() => setTheme('dark')}
            >
              <MoonIcon />
              <span aria-hidden="true">Dark</span>
            </button>
          </div>
          <Link className={`btn ${s.mapBtn}`} to="/map" aria-label="Harta nivelurilor">
            <MapIcon />
            <span className={s.mapLabel}>Harta nivelurilor</span>
          </Link>
          {account}
        </div>
      </header>
      <ImportBanner />
    </>
  );
}
