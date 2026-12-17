import { Link } from 'react-router-dom';
import type { ResultView } from '../../session/LevelSession.ts';
import { StarIcon } from '../Icons.tsx';
import { Md } from '../Markdown.tsx';
import s from './ResultCard.module.css';

const SYNC_LABEL = {
  local: 'Salvat local (mod invitat)',
  pending: 'Se sincronizează…',
  synced: 'Sincronizat',
  unsynced: 'Nesincronizat — reîncerc automat',
} as const;

interface Props {
  result: ResultView;
  onStepByStep: () => void;
  onHint: () => void;
  hintsLeft: boolean;
}

export function ResultCard({ result, onStepByStep, onHint, hintsLeft }: Props) {
  if (result.ok) {
    const next = result.next;
    return (
      <div className={`${s.res} ${s.ok}`} role="status">
        <div className={s.rh}>
          <span className={s.stars} aria-label={`${result.stars} din 3 stele`}>
            {[1, 2, 3].map((i) => (
              <StarIcon key={i} className={i <= result.stars ? s.on : ''} />
            ))}
          </span>
          <div className={s.body}>
            <h3>Nivel completat</h3>
            <p>
              {result.gain
                ? `+${result.gain} XP`
                : 'Ai mai rezolvat nivelul — XP-ul nou vine doar pentru stele în plus.'}
            </p>
            <span className={`${s.sync} ${result.sync === 'unsynced' ? s.unsynced : ''}`}>
              {SYNC_LABEL[result.sync]}
            </span>
          </div>
          <div className={s.rb}>
            {next ? (
              <Link className="btn go" to={`/learn/${next.moduleId}/${next.id}`}>
                Nivelul următor
              </Link>
            ) : (
              <span className={s.soon}>
                Ai terminat toate nivelurile disponibile. Urmează altele în curând.
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className={`${s.res} ${s.bad}`} role="alert">
      <div className={s.rh}>
        <div className={s.body}>
          {result.reasons.map((r, i) => (
            <div key={i}>
              <h3>{r.title}</h3>
              <p>{r.md ? <Md text={r.body} /> : r.body}</p>
            </div>
          ))}
        </div>
        <div className={s.rb}>
          <button type="button" className="btn" onClick={onStepByStep}>
            Pas cu pas
          </button>
          {hintsLeft && (
            <button type="button" className="btn" onClick={onHint}>
              Indiciu
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
