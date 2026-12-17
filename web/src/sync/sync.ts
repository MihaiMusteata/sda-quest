// Server sync: submissions to the Edge Function `submit`, a persistent retry queue
// for when the server is unreachable ("nesincronizat"), loading authoritative
// progress after sign-in, and importing guest progress.
import { getLevelByKey } from '@sda/content';
import { auth } from '../auth/store.ts';
import { functionsUrl, supabase } from '../lib/supabase.ts';
import { progress, timeZone } from '../progress/store.ts';
import type { AttemptInfo, AttemptOutcome } from '../session/LevelSession.ts';

export interface SubmitPayload {
  levelId: string;
  code: string;
  hintsUsed: number;
  solutionShown: boolean;
  timeZone: string;
  importStars?: number;
}

export interface SubmitResponse {
  ok: boolean;
  verdict: string;
  stars: number;
  bestStars: number;
  gain: number;
  xp: number;
  streak: number;
  lastActiveDay: string | null;
  attempt: number;
}

const QUEUE_KEY = 'sdaquest.queue';
type Queued = SubmitPayload & { userId: string };

const readQueue = (): Queued[] => {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]') as Queued[];
  } catch {
    return [];
  }
};
const writeQueue = (q: Queued[]) => {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-50)));
  } catch {
    /* ignore */
  }
  queueListeners.forEach((l) => l());
};
const queueListeners = new Set<() => void>();
export const pendingCount = () => readQueue().length;
export const onQueueChange = (fn: () => void) => {
  queueListeners.add(fn);
  return () => queueListeners.delete(fn);
};

class HttpError extends Error {
  constructor(
    readonly status: number,
    msg: string,
  ) {
    super(msg);
  }
}

async function post(p: SubmitPayload): Promise<SubmitResponse> {
  const session = auth.get().session;
  if (!functionsUrl || !session) throw new HttpError(401, 'not signed in');
  const res = await fetch(`${functionsUrl}/submit`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(p),
  });
  if (!res.ok) throw new HttpError(res.status, await res.text());
  return (await res.json()) as SubmitResponse;
}

/** Applies the server's answer for one level to the local store. */
function applyResponse(levelId: string, r: SubmitResponse) {
  progress.applyServer({
    xp: r.xp,
    streak: r.streak,
    lastDay: r.lastActiveDay,
    levels: { [levelId]: { stars: r.bestStars, attempts: r.attempt } },
  });
}

const retryable = (e: unknown) =>
  !(e instanceof HttpError) || e.status >= 500 || e.status === 429 || e.status === 0;

/** LevelSession hook: every counted run is submitted when signed in. */
export async function submitAttempt(a: AttemptInfo): Promise<AttemptOutcome> {
  const session = auth.get().session;
  if (!supabase || !session) return { sync: 'local' };
  const payload: SubmitPayload = {
    levelId: a.levelKey,
    code: a.code,
    hintsUsed: a.hintsUsed,
    solutionShown: a.solutionShown,
    timeZone: timeZone(),
  };
  try {
    const r = await post(payload);
    applyResponse(a.levelKey, r);
    return r.ok ? { sync: 'synced', stars: r.stars, gain: r.gain } : { sync: 'synced' };
  } catch (e) {
    if (retryable(e)) {
      writeQueue([...readQueue(), { ...payload, userId: session.user.id }]);
      return { sync: 'unsynced' };
    }
    return { sync: 'local' };
  }
}

let flushing = false;
/** Re-sends queued submissions (on sign-in, on `online`, periodically). */
export async function flushQueue(): Promise<number> {
  const session = auth.get().session;
  if (flushing || !session) return 0;
  flushing = true;
  let sent = 0;
  try {
    let q = readQueue();
    for (const item of q.filter((x) => x.userId === session.user.id)) {
      try {
        const { userId: _u, ...payload } = item;
        applyResponse(item.levelId, await post(payload));
        sent++;
      } catch (e) {
        if (retryable(e)) break; // still offline — keep the rest
      }
      q = q.filter((x) => x !== item);
      writeQueue(q);
    }
  } finally {
    flushing = false;
  }
  return sent;
}

/** Loads authoritative progress (signed-in users) into the local store. */
export async function loadServerProgress(): Promise<void> {
  if (!supabase) return;
  const uid = auth.get().session?.user.id;
  if (!uid) return;
  const [p, s, a] = await Promise.all([
    supabase.from('progress').select('level_id, stars').eq('user_id', uid),
    supabase
      .from('user_stats')
      .select('xp, streak, last_active_day')
      .eq('user_id', uid)
      .maybeSingle(),
    supabase.from('attempts').select('level_id').eq('user_id', uid),
  ]);
  if (p.error || s.error) return;
  const attempts: Record<string, number> = {};
  for (const r of a.data ?? []) attempts[r.level_id] = (attempts[r.level_id] ?? 0) + 1;
  const levels: Record<string, { stars: number; attempts: number }> = {};
  for (const r of p.data ?? [])
    levels[r.level_id] = { stars: r.stars, attempts: attempts[r.level_id] ?? 0 };
  for (const [k, n] of Object.entries(attempts)) levels[k] ??= { stars: 0, attempts: n };
  progress.applyServer({
    xp: s.data?.xp ?? 0,
    streak: s.data?.streak ?? 0,
    lastDay: s.data?.last_active_day ?? null,
    levels,
  });
}

// ---------------------------------------------------------------- guest import
export interface ImportCandidate {
  key: string;
  title: string;
  stars: number;
  code: string;
  hints: number;
  solutionShown: boolean;
}

/** Levels solved as a guest with more stars than the server knows about. */
export async function importCandidates(): Promise<ImportCandidate[]> {
  if (!supabase) return [];
  const uid = auth.get().session?.user.id;
  if (!uid) return [];
  const local = progress.solvedLocally();
  if (!local.length) return [];
  const { data } = await supabase.from('progress').select('level_id, stars').eq('user_id', uid);
  const server = new Map((data ?? []).map((r) => [r.level_id as string, r.stars as number]));
  return local
    .filter((l) => l.stars > (server.get(l.key) ?? 0) && getLevelByKey(l.key))
    .map((l) => ({
      key: l.key,
      title: getLevelByKey(l.key)!.title,
      stars: l.stars,
      code: l.bestCode!,
      hints: l.hints,
      solutionShown: l.solutionShown,
    }));
}

/** Re-verifies each guest level on the server (stars capped at the local ones). */
export async function importGuestProgress(
  items: ImportCandidate[],
): Promise<{ ok: number; failed: number }> {
  let ok = 0;
  let failed = 0;
  for (const it of items) {
    try {
      const r = await post({
        levelId: it.key,
        code: it.code,
        hintsUsed: it.hints,
        solutionShown: it.solutionShown,
        timeZone: timeZone(),
        importStars: it.stars,
      });
      if (r.ok) ok++;
      else failed++;
    } catch {
      failed++;
    }
  }
  await loadServerProgress();
  return { ok, failed };
}

/** Wires sync to auth and connectivity. Call once at startup. */
export function startSync() {
  auth.onSignIn(() => {
    void (async () => {
      await flushQueue();
      // keep candidates before server values overwrite local progress
      importOfferStore.set(await importCandidates());
      await loadServerProgress();
    })();
  });
  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => void flushQueue());
    setInterval(() => {
      if (readQueue().length) void flushQueue();
    }, 60_000);
  }
}

// pending import offer (shown as a banner)
let offer: ImportCandidate[] = [];
const offerListeners = new Set<() => void>();
export const importOfferStore = {
  get: () => offer,
  set(v: ImportCandidate[]) {
    offer = v;
    offerListeners.forEach((l) => l());
  },
  subscribe(fn: () => void) {
    offerListeners.add(fn);
    return () => offerListeners.delete(fn);
  },
};
