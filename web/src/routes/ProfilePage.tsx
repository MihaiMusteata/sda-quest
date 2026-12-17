import { accountLevel } from '@sda/content';
import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { auth, useAuth } from '../auth/store.ts';
import { AccountMenu } from '../components/account/AccountMenu.tsx';
import { TopBar } from '../components/topbar/TopBar.tsx';
import { supabase } from '../lib/supabase.ts';
import { useDocumentTitle } from '../lib/useDocumentTitle.ts';
import { totals } from '../progress/store.ts';
import { useProgress } from '../progress/useProgress.ts';
import { flushQueue, onQueueChange, pendingCount } from '../sync/sync.ts';
import l from './LoginPage.module.css';
import p from './ProfilePage.module.css';
import s from './Page.module.css';

interface MyClass {
  id: string;
  name: string;
}

export default function ProfilePage() {
  useDocumentTitle('Profil · SDA Quest');
  const { session, profile, ready } = useAuth();
  const prog = useProgress();
  const t = totals(prog);
  const lvl = accountLevel(t.xp);
  const pending = useSyncExternalStore(onQueueChange, pendingCount, pendingCount);
  const [name, setName] = useState('');
  const [nameMsg, setNameMsg] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [joinMsg, setJoinMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [classes, setClasses] = useState<MyClass[]>([]);

  useEffect(() => setName(profile?.display_name ?? ''), [profile?.display_name]);

  const loadClasses = async () => {
    if (!supabase || !session) return;
    const { data } = await supabase
      .from('class_members')
      .select('classes(id, name)')
      .eq('user_id', session.user.id);
    setClasses(
      ((data ?? []) as unknown as { classes: MyClass | null }[]).flatMap((r) =>
        r.classes ? [r.classes] : [],
      ),
    );
  };
  useEffect(() => {
    void loadClasses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user.id]);

  if (!ready) return null;
  if (!session) return <Navigate to="/login" replace />;

  const saveName = async (e: FormEvent) => {
    e.preventDefault();
    const v = name.trim().slice(0, 60);
    if (!v) return;
    const { error } = await supabase!
      .from('profiles')
      .update({ display_name: v })
      .eq('id', session.user.id);
    setNameMsg(error ? 'Nu am putut salva numele.' : 'Salvat.');
    if (!error) void auth.loadProfile();
  };
  const join = async (e: FormEvent) => {
    e.preventDefault();
    const { data, error } = await supabase!.rpc('join_class', { p_code: code });
    if (error)
      setJoinMsg({
        ok: false,
        text: 'Cod invalid. Verifică cele 6 caractere primite de la profesor.',
      });
    else {
      const row = (data as { class_name: string }[])[0];
      setJoinMsg({ ok: true, text: `Te-ai alăturat clasei „${row?.class_name}”.` });
      setCode('');
      void loadClasses();
    }
  };

  return (
    <>
      <TopBar account={<AccountMenu />} />
      <main className={s.page}>
        <h1>Profil</h1>
        <p className={s.lead}>{session.user.email}</p>
        <div className={p.grid}>
          <section className={`card ${s.panel}`} aria-labelledby="statsH">
            <h2 id="statsH" className={p.h2}>
              Progres
            </h2>
            <dl className={p.stats}>
              <div>
                <dt>Nivelul contului</dt>
                <dd>{lvl.level}</dd>
              </div>
              <div>
                <dt>XP</dt>
                <dd>{t.xp}</dd>
              </div>
              <div>
                <dt>Stele</dt>
                <dd>
                  {t.stars} / {t.maxStars}
                </dd>
              </div>
              <div>
                <dt>Zile la rând</dt>
                <dd>{t.streak}</dd>
              </div>
            </dl>
            {pending > 0 && (
              <p className={l.note}>
                {pending} {pending === 1 ? 'rezolvare nesincronizată' : 'rezolvări nesincronizate'}.{' '}
                <button type="button" className="btn" onClick={() => void flushQueue()}>
                  Reîncearcă acum
                </button>
              </p>
            )}
          </section>

          <section className={`card ${s.panel}`} aria-labelledby="nameH">
            <h2 id="nameH" className={p.h2}>
              Numele afișat
            </h2>
            <form onSubmit={saveName} className={l.form}>
              <label htmlFor="dn">Așa te vede profesorul în clasă</label>
              <input
                id="dn"
                className={l.input}
                value={name}
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
              />
              <button type="submit" className="btn">
                Salvează
              </button>
              {nameMsg && <span role="status">{nameMsg}</span>}
            </form>
          </section>

          <section className={`card ${s.panel}`} aria-labelledby="classH">
            <h2 id="classH" className={p.h2}>
              Clase
            </h2>
            {classes.length ? (
              <ul className={p.classes}>
                {classes.map((c) => (
                  <li key={c.id}>{c.name}</li>
                ))}
              </ul>
            ) : (
              <p className={p.muted}>Nu ești încă într-o clasă.</p>
            )}
            <form onSubmit={join} className={l.form}>
              <label htmlFor="jc">Cod de clasă</label>
              <input
                id="jc"
                className={`${l.input} ${p.code}`}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                maxLength={6}
                minLength={6}
                required
                autoComplete="off"
                placeholder="ABC234"
              />
              <button type="submit" className="btn primary">
                Intră în clasă
              </button>
            </form>
            {joinMsg && (
              <p className={joinMsg.ok ? l.ok : l.err} role="status">
                {joinMsg.text}
              </p>
            )}
          </section>

          <section className={`card ${s.panel}`} aria-labelledby="accH">
            <h2 id="accH" className={p.h2}>
              Cont
            </h2>
            {(profile?.role === 'teacher' || profile?.role === 'admin') && (
              <p>
                <Link className="btn go" to="/teacher">
                  Panoul profesorului
                </Link>
              </p>
            )}
            <button type="button" className="btn" onClick={() => void auth.signOut()}>
              Ieși din cont
            </button>
          </section>
        </div>
      </main>
    </>
  );
}
