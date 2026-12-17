import { availableModules, levelKey } from '@sda/content';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AccountMenu } from '../components/account/AccountMenu.tsx';
import { TopBar } from '../components/topbar/TopBar.tsx';
import { useDocumentTitle } from '../lib/useDocumentTitle.ts';
import { classErrors, classProgress, getClass, removeMember } from '../teacher/api.ts';
import {
  buildMatrix,
  downloadCsv,
  errorsByLevel,
  toCsv,
  topErrors,
  type LevelErrors,
  type StudentRow,
} from '../teacher/report.ts';
import { RequireTeacher } from '../teacher/RequireTeacher.tsx';
import t from '../teacher/Teacher.module.css';
import s from './Page.module.css';

function Bars({ items }: { items: { label: string; attempts: number; students?: number }[] }) {
  const max = Math.max(1, ...items.map((i) => i.attempts));
  return (
    <ul className={t.bars}>
      {items.map((i) => (
        <li key={i.label}>
          <span>{i.label}</span>
          <span className={t.num}>
            {i.attempts}
            {i.students !== undefined ? ` · ${i.students} stud.` : ''}
          </span>
          <span className={t.bar} aria-hidden="true">
            <span style={{ width: `${(i.attempts / max) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Report({ id }: { id: string }) {
  const [cls, setCls] = useState<{ name: string; join_code: string } | null | undefined>(undefined);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [errors, setErrors] = useState<LevelErrors[]>([]);
  const [top, setTop] = useState<ReturnType<typeof topErrors>>([]);
  const [err, setErr] = useState<string | null>(null);
  const modules = availableModules();

  const load = useCallback(async () => {
    try {
      const [c, p, e] = await Promise.all([getClass(id), classProgress(id), classErrors(id)]);
      setCls(c);
      setStudents(buildMatrix(p));
      setErrors(errorsByLevel(e));
      setTop(topErrors(e));
    } catch {
      setErr('Nu am putut încărca raportul. Verifică conexiunea.');
    }
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  if (err) return <p className={t.err}>{err}</p>;
  if (cls === undefined) return <p aria-busy="true">Se încarcă…</p>;
  if (cls === null) return <p className={s.lead}>Clasa nu există sau nu este a ta.</p>;

  return (
    <>
      <div className={t.row}>
        <h1>{cls.name}</h1>
        <div className={t.actions}>
          <span className={t.code}>{cls.join_code}</span>
          <button
            type="button"
            className="btn"
            disabled={!students.length}
            onClick={() =>
              downloadCsv(`${cls.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.csv`, toCsv(students))
            }
          >
            Export CSV
          </button>
        </div>
      </div>
      <p className={s.lead}>
        {students.length} {students.length === 1 ? 'student' : 'studenți'} · codul de înscriere se
        introduce în pagina de profil.
      </p>

      <section className={t.section} aria-labelledby="mxH">
        <h2 id="mxH">Studenți × niveluri</h2>
        {students.length === 0 ? (
          <p className={`card ${t.empty}`}>Niciun student încă. Dă-le codul {cls.join_code}.</p>
        ) : (
          <div
            className={t.tableWrap}
            tabIndex={0}
            role="region"
            aria-label="Tabel progres (derulează orizontal)"
          >
            <table className={t.table}>
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  <th scope="col">XP</th>
                  <th scope="col">Stele</th>
                  {modules.flatMap((m) =>
                    m.levels.map((l, i) => (
                      <th
                        key={levelKey(l)}
                        scope="col"
                        className={i === 0 ? t.mod : ''}
                        title={`${m.title}: ${l.title}`}
                      >
                        M{m.number}.{i + 1}
                      </th>
                    )),
                  )}
                  <th scope="col">
                    <span className="sr-only">Acțiuni</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {students.map((st) => (
                  <tr key={st.userId}>
                    <th scope="row">{st.name}</th>
                    <td>{st.xp}</td>
                    <td>{st.totalStars}</td>
                    {modules.flatMap((m) =>
                      m.levels.map((l, i) => {
                        const c = st.cells[levelKey(l)];
                        return (
                          <td key={levelKey(l)} className={i === 0 ? t.mod : ''}>
                            {c && c.stars > 0 ? (
                              <span className={t.stars} aria-label={`${c.stars} stele`}>
                                {'★'.repeat(c.stars)}
                                <span className={t.zero}>{'★'.repeat(3 - c.stars)}</span>
                              </span>
                            ) : c ? (
                              <span className={t.tried}>—</span>
                            ) : (
                              <span className={t.zero}>·</span>
                            )}
                            {c && <span className={t.att}>{c.attempts} înc.</span>}
                          </td>
                        );
                      }),
                    )}
                    <td>
                      <button
                        type="button"
                        className={t.linkBtn}
                        onClick={async () => {
                          if (!window.confirm(`Scoți pe ${st.name} din clasă?`)) return;
                          await removeMember(id, st.userId);
                          await load();
                        }}
                      >
                        Scoate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className={t.meta}>
          ★ = stele obținute · „—” = încercat, nerezolvat · „înc.” = încercări trimise
        </p>
      </section>

      <section className={t.section} aria-labelledby="erH">
        <h2 id="erH">Greșelile cele mai dese</h2>
        {top.length === 0 ? (
          <p className={`card ${t.empty}`}>Nicio greșeală înregistrată încă.</p>
        ) : (
          <>
            <div className={`card ${t.errCard}`}>
              <h3>În toată clasa</h3>
              <Bars items={top} />
            </div>
            <div className={`${t.errGrid} ${t.section}`}>
              {errors.map((e) => (
                <div key={levelKey(e.level)} className={`card ${t.errCard}`}>
                  <h3>
                    <Link to={`/learn/${e.level.moduleId}/${e.level.id}`}>{e.level.title}</Link>{' '}
                    <span className={t.meta}>
                      · {e.total} {e.total === 1 ? 'încercare greșită' : 'încercări greșite'}
                    </span>
                  </h3>
                  <Bars items={e.kinds.slice(0, 4)} />
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </>
  );
}

export default function TeacherClassPage() {
  const { id = '' } = useParams();
  useDocumentTitle('Clasa · SDA Quest');
  return (
    <>
      <TopBar account={<AccountMenu />} />
      <main className={s.page} style={{ maxWidth: 1400 }}>
        <p>
          <Link to="/teacher">← Toate clasele</Link>
        </p>
        <RequireTeacher>
          <Report id={id} />
        </RequireTeacher>
      </main>
    </>
  );
}
