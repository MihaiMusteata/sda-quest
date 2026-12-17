import { defineModule } from '../../types.ts';
import l01 from './01-adauga-inceput.ts';
import l02 from './02-adauga-final.ts';
import l03 from './03-lungime.ts';
import l04 from './04-cauta.ts';
import l05 from './05-sterge-primul.ts';
import l06 from './06-insereaza-dupa.ts';
import l07 from './07-sterge-ultimul.ts';
import l08 from './08-sterge-x.ts';
import l09 from './09-elibereaza.ts';
import l10 from './10-inverseaza.ts';
import l11 from './11-numara-x.ts';

export default defineModule({
  id: 'liste-simple',
  number: 1,
  title: 'Liste simplu înlănțuite',
  description: 'Noduri, pointeri și legături next: inserare, căutare, ștergere, inversare.',
  status: 'available',
  visualizer: 'linked-list',
  // Order here = order on the map and in the level path.
  levels: [l01, l02, l03, l04, l05, l06, l07, l08, l09, l11, l10],
});
