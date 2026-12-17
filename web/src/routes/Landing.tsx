import { allLevels, levelKey } from '@sda/content';
import { Link } from 'react-router-dom';
import { AccountMenu } from '../components/account/AccountMenu.tsx';
import { TopBar } from '../components/topbar/TopBar.tsx';
import { useDocumentTitle } from '../lib/useDocumentTitle.ts';
import { useProgress } from '../progress/useProgress.ts';
import s from './Landing.module.css';

export default function Landing() {
  useDocumentTitle('SDA Quest — structuri de date în C/C++, pas cu pas');
  const p = useProgress();
  const levels = allLevels();
  const next = levels.find((l) => !p.levels[levelKey(l)]?.stars) ?? levels[0]!;
  const started = Object.keys(p.levels).length > 0;
  return (
    <>
      <TopBar account={<AccountMenu />} />
      <main>
        <section className={s.hero}>
          <div>
            <h1>Scrii cod C/C++. Vezi exact ce face listei.</h1>
            <p>
              Fiecare nivel îți dă o listă înlănțuită și o sarcină. Rulezi funcția ta și urmărești
              animat fiecare pointer; greșelile apar cu roșu peste rezultatul așteptat.
            </p>
            <div className={s.cta}>
              <Link className="btn go" to={`/learn/${next.moduleId}/${next.id}`}>
                {started ? 'Continuă' : 'Începe'}
              </Link>
              <Link className="btn" to="/map">
                Harta nivelurilor
              </Link>
            </div>
          </div>
          <div className={s.art}>
            <div className={s.bubble}>Fără instalări. Merge direct în browser, și ca invitat.</div>
            <img
              src="/mascot/laptop.webp"
              alt="Mascota: iepurele programator, la laptop"
              width={206}
              height={280}
            />
          </div>
        </section>
        <ul className={s.points}>
          <li className="card">
            <h2>Animație din codul tău</h2>
            <p>
              Nu o soluție gata făcută: vezi ce face exact funcția pe care ai scris-o, pas cu pas.
            </p>
          </li>
          <li className="card">
            <h2>Greșelile, explicate</h2>
            <p>Segmentation fault, memory leak, next neinițializat — cu linia și nodul vinovat.</p>
          </li>
          <li className="card">
            <h2>Stele, XP și serii</h2>
            <p>
              Trei stele din prima încercare fără indicii. Progresul se sincronizează când îți faci
              cont.
            </p>
          </li>
        </ul>
      </main>
    </>
  );
}
