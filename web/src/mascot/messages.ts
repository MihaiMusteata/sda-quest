// Everything the mascot says. Edit freely: plain text with **bold** and `code`.
// Tone: dry, encouraging, never childish. Keep messages short (one or two lines).

export type Pose = 'idle' | 'laptop' | 'ok' | 'bad' | 'hint' | 'point';

export const MASCOT_MESSAGES = {
  intro: 'Citește sarcina, scrie funcția, apoi apasă **Rulează codul**.',
  introDemoWrong:
    'Codul din editor e o încercare greșită de exemplu. Apasă **Rulează codul** și vezi unde greșește.',
  introBoss: 'Nivel boss. Ia-o pas cu pas și urmărește fiecare pointer.',
  /** per-level intro overrides, by "module/level" key */
  introByLevel: {
    'liste-simple/inverseaza': 'Nivel boss. Trei pointeri, zero noduri noi. Poți.',
    'stive-cozi/dequeue': 'Nivel boss. Doi pointeri de ținut în frâu: `front` și `rear`.',
  } as Record<string, string>,

  running: 'Rulez codul tău pas cu pas…',
  demo: 'Uite cum arată soluția corectă. Fii atent la ordinea legăturilor.',
  demoEnd: 'Așa arată rezultatul corect. Acum e rândul tău.',
  solutionShown: 'Soluția e în editor. Rul-o și urmărește fiecare pas.',

  compileError: (line: number) => `Compilatorul nu e de acord cu linia ${line}.`,
  segfault: 'Segmentation fault. Un pointer a ajuns pe NULL și l-ai folosit.',
  infiniteLoop: 'Bucla asta nu se mai termină.',
  useAfterFree: 'Ai folosit un nod după ce l-ai eliberat. Memoria aia nu mai e a ta.',
  doubleFree: 'Același nod, eliberat de două ori. Compilatorul ar fi fost mai puțin politicos.',
  uninit: 'Un pointer neinițializat indică oriunde. Dă-i o valoare înainte să-l folosești.',
  runtimeError: 'Programul s-a oprit cu o eroare.',

  leakOnly: 'Lista e bună, dar ai lăsat noduri pierdute în memorie.',
  garbageNext: 'Ultimul nod indică spre o adresă la întâmplare. Lipsește ceva…',
  cycle: 'Lista ta se învârte în cerc. Verifică ordinea legăturilor.',
  wrongReturn: 'Lista e cum trebuie, dar valoarea returnată nu.',
  wrongPointer: 'Aproape. Unul dintre pointerii de la final indică în altă parte.',
  hiddenCase: 'Pe exemplul ăsta merge. Pe un caz-limită, nu.',
  wrongList: 'Aproape. Uită-te la nodurile marcate cu roșu.',

  success3: 'Din prima, fără indicii. Respect.',
  success2: 'Bun! Data viitoare o iei din prima.',
  success1: 'Gata. Acum încearcă și fără ajutor.',
  successAgain: 'Rezolvat din nou. Stelele rămân cele mai bune obținute.',

  unsynced: 'Nu ajung la server acum. Progresul e salvat local și îl trimit mai târziu.',
};
