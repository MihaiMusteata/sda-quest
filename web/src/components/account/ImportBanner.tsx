import { useState, useSyncExternalStore } from 'react';
import { importGuestProgress, importOfferStore } from '../../sync/sync.ts';
import s from './ImportBanner.module.css';

/** After sign-in: offers to import levels solved as a guest (re-verified by the server). */
export function ImportBanner() {
  const offer = useSyncExternalStore(
    importOfferStore.subscribe,
    importOfferStore.get,
    importOfferStore.get,
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!offer.length && !msg) return null;
  if (msg) {
    return (
      <div className={s.banner} role="status">
        <span>{msg}</span>
        <button type="button" className="btn" onClick={() => setMsg(null)}>
          OK
        </button>
      </div>
    );
  }
  const n = offer.length;
  return (
    <div className={s.banner} role="region" aria-label="Importă progresul">
      <span>
        Ai rezolvat {n} {n === 1 ? 'nivel' : 'niveluri'} ca invitat pe acest dispozitiv. Le importăm
        în cont? Serverul reverifică fiecare soluție.
      </span>
      <div className={s.actions}>
        <button
          type="button"
          className="btn go"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const r = await importGuestProgress(offer);
            importOfferStore.set([]);
            setBusy(false);
            const lv = (k: number) => `${k} ${k === 1 ? 'nivel' : 'niveluri'}`;
            setMsg(
              r.failed
                ? `Am importat ${lv(r.ok)}. ${lv(r.failed)} nu au trecut verificarea sau serverul nu a răspuns.`
                : `Am importat ${lv(r.ok)}.`,
            );
          }}
        >
          {busy ? 'Import…' : 'Importă'}
        </button>
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={() => importOfferStore.set([])}
        >
          Nu acum
        </button>
      </div>
    </div>
  );
}
