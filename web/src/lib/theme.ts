// Light/dark theme. No stored choice → follow the system. The bootstrap script in
// index.html applies a stored choice before first paint.
import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';
const KEY = 'sdaquest.theme';
const mq = () =>
  typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
const listeners = new Set<() => void>();

export function currentTheme(): Theme {
  const t = document.documentElement.dataset.theme;
  if (t === 'dark' || t === 'light') return t;
  return mq()?.matches ? 'dark' : 'light';
}

export function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const m = mq();
  m?.addEventListener('change', fn);
  return () => {
    listeners.delete(fn);
    m?.removeEventListener('change', fn);
  };
}

export const useTheme = () => useSyncExternalStore(subscribe, currentTheme, () => 'light' as Theme);

export const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
