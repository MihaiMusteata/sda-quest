import { useSyncExternalStore } from 'react';
import { progress, type ProgressState } from './store.ts';

export const useProgress = (): ProgressState =>
  useSyncExternalStore(progress.subscribe, progress.get, progress.get);
