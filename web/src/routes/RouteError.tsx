import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom';
import NotFound from './NotFound.tsx';
import s from './Page.module.css';

/** Shown when a page fails to load (e.g. a new deploy replaced an old JS chunk, or offline). */
export default function RouteError() {
  const err = useRouteError();
  if (isRouteErrorResponse(err) && err.status === 404) return <NotFound />;
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;
  return (
    <main className={s.page} style={{ textAlign: 'center' }}>
      <img src="/mascot/bad.webp" alt="" width={115} height={138} />
      <h1>{offline ? 'Nu ai conexiune la internet' : 'Ceva n-a mers cum trebuie'}</h1>
      <p className={s.lead} style={{ margin: '0 auto 20px' }}>
        {offline
          ? 'Pagina nu s-a putut încărca. Progresul tău e salvat local; reîncearcă după ce revii online.'
          : 'Probabil a apărut o versiune nouă a site-ului. Reîncarcă pagina.'}
      </p>
      <button type="button" className="btn go" onClick={() => location.reload()}>
        Reîncarcă pagina
      </button>{' '}
      <Link className="btn" to="/">
        Acasă
      </Link>
    </main>
  );
}
