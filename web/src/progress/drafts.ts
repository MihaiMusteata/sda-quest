// Per-level code drafts in localStorage (saved while typing, debounced by the caller).
const KEY = 'sdaquest.drafts';

function read(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

export const drafts = {
  get: (levelKey: string): string | undefined => read()[levelKey],
  set(levelKey: string, code: string) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...read(), [levelKey]: code }));
    } catch {
      /* ignore */
    }
  },
  remove(levelKey: string) {
    const d = read();
    delete d[levelKey];
    try {
      localStorage.setItem(KEY, JSON.stringify(d));
    } catch {
      /* ignore */
    }
  },
};
