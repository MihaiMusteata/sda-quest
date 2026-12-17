import { Link } from 'react-router-dom';
import { AccountMenu } from '../components/account/AccountMenu.tsx';
import { TopBar } from '../components/topbar/TopBar.tsx';
import { useDocumentTitle } from '../lib/useDocumentTitle.ts';
import s from './Page.module.css';

export default function NotFound() {
  useDocumentTitle('Pagina nu există · SDA Quest');
  return (
    <>
      <TopBar account={<AccountMenu />} />
      <main className={s.page} style={{ textAlign: 'center' }}>
        <img src="/mascot/bad.webp" alt="" width={115} height={138} />
        <h1>404 — pointerul ăsta indică nicăieri</h1>
        <p className={s.lead} style={{ margin: '0 auto 20px' }}>
          Pagina pe care o cauți nu există sau a fost mutată.
        </p>
        <Link className="btn go" to="/">
          Înapoi acasă
        </Link>
      </main>
    </>
  );
}
