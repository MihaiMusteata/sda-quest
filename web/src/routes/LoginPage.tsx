import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { AccountMenu } from '../components/account/AccountMenu.tsx';
import { TopBar } from '../components/topbar/TopBar.tsx';
import { useAuth } from '../auth/store.ts';
import { supabase } from '../lib/supabase.ts';
import { useDocumentTitle } from '../lib/useDocumentTitle.ts';
import s from './Page.module.css';
import l from './LoginPage.module.css';

export default function LoginPage() {
  useDocumentTitle('Autentificare · SDA Quest');
  const { session } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (session) return <Navigate to="/profile" replace />;

  const redirectTo = `${location.origin}/profile`;
  const oauth = async (provider: 'github' | 'google') => {
    setErr(null);
    const { error } = await supabase!.auth.signInWithOAuth({ provider, options: { redirectTo } });
    if (error) setErr('Autentificarea nu a pornit. Încearcă din nou.');
  };
  const magic = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    const { error } = await supabase!.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: redirectTo },
    });
    setBusy(false);
    if (error)
      setErr(
        error.status === 429
          ? 'Prea multe cereri. Mai încearcă peste câteva minute.'
          : 'Nu am putut trimite emailul. Verifică adresa.',
      );
    else setSent(true);
  };

  return (
    <>
      <TopBar account={<AccountMenu />} />
      <main className={s.page}>
        <div className={`card ${l.box}`}>
          <img src="/mascot/point.webp" alt="" width={86} height={138} className={l.img} />
          <h1>Intră în cont</h1>
          <p className={s.lead}>
            Contul îți sincronizează stelele, XP-ul și seria de zile pe orice dispozitiv și te poate
            înscrie într-o clasă. Poți juca și fără cont.
          </p>
          {!supabase ? (
            <p className={l.note}>
              Conturile nu sunt configurate în această instalare. Progresul rămâne salvat local.
            </p>
          ) : sent ? (
            <p className={l.ok} role="status">
              Ți-am trimis un link pe <b>{email}</b>. Deschide-l pe acest dispozitiv ca să intri în
              cont.
            </p>
          ) : (
            <>
              <div className={l.providers}>
                <button type="button" className="btn" onClick={() => void oauth('github')}>
                  Continuă cu GitHub
                </button>
                <button type="button" className="btn" onClick={() => void oauth('google')}>
                  Continuă cu Google
                </button>
              </div>
              <div className={l.or}>
                <span>sau primește un link pe email</span>
              </div>
              <form onSubmit={magic} className={l.form}>
                <label htmlFor="email">Adresa de email</label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nume@student.ro"
                />
                <button type="submit" className="btn primary" disabled={busy}>
                  {busy ? 'Se trimite…' : 'Trimite linkul'}
                </button>
              </form>
            </>
          )}
          {err && (
            <p className={l.err} role="alert">
              {err}
            </p>
          )}
        </div>
      </main>
    </>
  );
}
