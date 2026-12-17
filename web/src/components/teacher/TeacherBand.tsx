import { MODULES } from '@sda/content';
import { Link } from 'react-router-dom';
import s from './TeacherBand.module.css';

/** "Pentru profesor" band at the bottom of the level page (as in the prototype). */
export function TeacherBand({ currentModule }: { currentModule?: string }) {
  return (
    <section className={s.teach} aria-labelledby="tH">
      <div className={s.tw}>
        <div>
          <h2 id="tH">Pentru profesor: un nivel nou este un singur obiect de date</h2>
          <p>
            Codul studentului rulează pe o listă din memorie, iar fiecare pas e înregistrat.
            Animația, verificarea și marcarea greșelilor se fac automat.
          </p>
          <ol>
            <li>Scrii lista de pornire și rezultatul așteptat.</li>
            <li>Scrii soluția de referință — din ea se face demonstrația.</li>
            <li>Adaugi 2–3 indicii, de la vag la concret.</li>
          </ol>
          <p>
            Ai o clasă? <Link to="/teacher">Deschide panoul profesorului</Link>.
          </p>
          <ul className={s.road} aria-label="Module planificate">
            {MODULES.map((m) => (
              <li key={m.id} className={m.id === currentModule ? s.on : ''}>
                {m.title}
              </li>
            ))}
          </ul>
        </div>
        <pre aria-label="Exemplu de nivel">
          {'{\n  title:  '}
          <i>{"'Inserează după x'"}</i>
          {',\n  difficulty: '}
          <i>{"'mediu'"}</i>
          {',  xp: 80,\n  list:   [3, 5, 8],\n  params: [{ kind: '}
          <i>{"'list'"}</i>
          {", name: 'head' },\n           { kind: "}
          <i>{"'int'"}</i>
          {", name: 'x',   value: 5 },\n           { kind: "}
          <i>{"'int'"}</i>
          {", name: 'val', value: 7 }],\n  expect: [3, 5, 7, 8],\n  starter: "}
          <i>{"'void insereazaDupa(Node*& head, int x, int val) { … }'"}</i>
          {',\n  ref:     '}
          <i>{"'… soluția profesorului …'"}</i>
          {',\n  hints:  ['}
          <i>{"'Caută întâi nodul p cu p->data == x.'"}</i>
          {', …]\n}'}
        </pre>
      </div>
    </section>
  );
}
