import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/store.ts';
import { AccountMenu } from '../components/account/AccountMenu.tsx';
import { TopBar } from '../components/topbar/TopBar.tsx';
import { useDocumentTitle } from '../lib/useDocumentTitle.ts';
import {
  createClass,
  deleteClass,
  myClasses,
  regenerateCode,
  type ClassRow,
} from '../teacher/api.ts';
import { RequireTeacher } from '../teacher/RequireTeacher.tsx';
import t from '../teacher/Teacher.module.css';
import s from './Page.module.css';

function Classes() {
  const { session } = useAuth();
  const uid = session!.user.id;
  const [classes, setClasses] = useState<ClassRow[] | null>(null);
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setClasses(await myClasses(uid));
    } catch {
      setErr('Nu am putut încărca clasele. Verifică conexiunea.');
    }
  }, [uid]);
  useEffect(() => {
    void load();
  }, [load]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await createClass(name.trim(), uid);
      setName('');
      await load();
    } catch {
      setErr('Nu am putut crea clasa.');
    }
  };

  return (
    <>
      {err && (
        <p className={t.err} role="alert">
          {err}
        </p>
      )}
      {classes === null ? (
        <p aria-busy="true">Se încarcă…</p>
      ) : classes.length === 0 ? (
        <p className={s.lead}>Nu ai încă nicio clasă. Creează una și dă codul studenților.</p>
      ) : (
        <ul className={t.classes}>
          {classes.map((c) => (
            <li key={c.id} className="card">
              <div className={t.row}>
                <div>
                  <h2>
                    <Link to={`/teacher/class/${c.id}`}>{c.name}</Link>
                  </h2>
                  <span className={t.meta}>
                    {c.members} {c.members === 1 ? 'student' : 'studenți'}
                  </span>
                </div>
                <div className={t.actions}>
                  <span
                    className={t.code}
                    aria-label={`Cod de înscriere ${c.join_code.split('').join(' ')}`}
                  >
                    {c.join_code}
                  </span>
                  <button
                    type="button"
                    className="btn"
                    onClick={async () => {
                      if (
                        !confirmAction(
                          `Generez un cod nou pentru „${c.name}”? Codul vechi nu va mai funcționa.`,
                        )
                      )
                        return;
                      await regenerateCode(c.id);
                      await load();
                    }}
                  >
                    Cod nou
                  </button>
                  <Link className="btn go" to={`/teacher/class/${c.id}`}>
                    Vezi progresul
                  </Link>
                  <button
                    type="button"
                    className={t.linkBtn}
                    onClick={async () => {
                      if (
                        !confirmAction(
                          `Ștergi clasa „${c.name}”? Progresul studenților rămâne în conturile lor.`,
                        )
                      )
                        return;
                      await deleteClass(c.id);
                      await load();
                    }}
                  >
                    Șterge
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form className={`card ${s.panel} ${t.form}`} onSubmit={create}>
        <label>
          Clasă nouă
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            placeholder="SDA — grupa 1021"
          />
        </label>
        <button type="submit" className="btn primary">
          Creează clasa
        </button>
      </form>
    </>
  );
}

// Native confirm keeps the dashboard dependency-free; destructive actions only.
const confirmAction = (msg: string) => window.confirm(msg);

export default function TeacherPage() {
  useDocumentTitle('Panoul profesorului · SDA Quest');
  return (
    <>
      <TopBar account={<AccountMenu />} />
      <main className={s.page}>
        <h1>Panoul profesorului</h1>
        <p className={s.lead}>
          Creează o clasă, dă codul studenților (îl introduc în pagina lor de profil) și
          urmărește-le progresul și greșelile cele mai dese.
        </p>
        <RequireTeacher>
          <Classes />
        </RequireTeacher>
      </main>
    </>
  );
}
