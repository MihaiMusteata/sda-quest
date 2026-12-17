import { DIFFICULTY_LABEL, levelKey, MODULES } from '@sda/content';
import { Link } from 'react-router-dom';
import { AccountMenu } from '../components/account/AccountMenu.tsx';
import { LockIcon } from '../components/Icons.tsx';
import { TopBar } from '../components/topbar/TopBar.tsx';
import { useDocumentTitle } from '../lib/useDocumentTitle.ts';
import { useProgress } from '../progress/useProgress.ts';
import m from './MapPage.module.css';
import s from './Page.module.css';

export default function MapPage() {
  useDocumentTitle('Harta nivelurilor · SDA Quest');
  const p = useProgress();
  return (
    <>
      <TopBar account={<AccountMenu />} />
      <main className={s.page}>
        <h1>Harta nivelurilor</h1>
        <p className={s.lead}>Modulele urmează cursul de SDA. Fiecare nivel dă până la 3 stele.</p>
        <ul className={m.list}>
          {MODULES.map((mod) =>
            mod.status === 'available' ? (
              <li key={mod.id} className={m.mod}>
                <div>
                  <span className={m.mn}>Modulul {mod.number}</span>
                  <h2>{mod.title}</h2>
                  <p className={m.desc}>{mod.description}</p>
                </div>
                <ol className={m.lvls}>
                  {mod.levels.map((l, i) => {
                    const stars = p.levels[levelKey(l)]?.stars ?? 0;
                    return (
                      <li key={l.id}>
                        <Link
                          to={`/learn/${mod.id}/${l.id}`}
                          className={[m.lv, stars && m.done, l.boss && m.boss]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          <span className={m.ln}>{l.boss ? 'B' : i + 1}</span>
                          <span className={m.lt}>
                            {l.title}
                            <small>
                              {DIFFICULTY_LABEL[l.difficulty]} · {l.xp} XP
                            </small>
                          </span>
                          <span className={m.ls} aria-label={`${stars} din 3 stele`}>
                            {[1, 2, 3].map((k) => (
                              <i key={k} className={k <= stars ? m.on : ''} />
                            ))}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </li>
            ) : (
              <li key={mod.id} className={`${m.mod} ${m.lock}`}>
                <div>
                  <span className={m.mn}>Modulul {mod.number}</span>
                  <h2>{mod.title}</h2>
                </div>
                <span className={m.soon}>
                  <LockIcon />
                  în curând
                </span>
              </li>
            ),
          )}
        </ul>
      </main>
    </>
  );
}
