import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/store.ts';
import { UserIcon } from '../Icons.tsx';
import s from './AccountMenu.module.css';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';

/** Guest: link to /login. Signed in: initials linking to /profile. */
export function AccountMenu() {
  const { session, profile } = useAuth();
  if (!session) {
    return (
      <Link className={`btn ${s.btn}`} to="/login" aria-label="Autentificare">
        <UserIcon width={18} />
        <span className={s.label}>Cont</span>
      </Link>
    );
  }
  const name = profile?.display_name || session.user.email || 'Cont';
  return (
    <Link className={`btn ${s.btn}`} to="/profile" aria-label={`Profilul meu (${name})`}>
      <span className={s.avatar} aria-hidden="true">
        {initials(name)}
      </span>
    </Link>
  );
}
