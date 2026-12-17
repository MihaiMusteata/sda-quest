// Auth state (session + profile) as a tiny external store.
import type { Session } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { supabase } from '../lib/supabase.ts';
import { progress } from '../progress/store.ts';

export interface Profile {
  id: string;
  display_name: string;
  role: 'student' | 'teacher' | 'admin';
}

export interface AuthState {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
}

let state: AuthState = { ready: !supabase, session: null, profile: null };
const listeners = new Set<() => void>();
const set = (p: Partial<AuthState>) => {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
};
const signInHandlers = new Set<(s: Session) => void>();

export const auth = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  /** called once per sign-in (also on page load with an existing session) */
  onSignIn(fn: (s: Session) => void) {
    signInHandlers.add(fn);
    return () => signInHandlers.delete(fn);
  },
  async loadProfile() {
    if (!supabase || !state.session) return;
    const { data } = await supabase
      .from('profiles')
      .select('id, display_name, role')
      .eq('id', state.session.user.id)
      .single();
    if (data) set({ profile: data as Profile });
  },
  async signOut() {
    await supabase?.auth.signOut();
    set({ session: null, profile: null });
    // the local copy belonged to the account; start a clean guest session
    progress.reset();
  },
};

if (supabase) {
  let lastUser: string | null = null;
  supabase.auth.onAuthStateChange((_event, session) => {
    set({ session, ready: true, ...(session ? {} : { profile: null }) });
    const uid = session?.user.id ?? null;
    if (session && uid !== lastUser) {
      lastUser = uid;
      // defer: Supabase recommends not awaiting other calls inside the callback
      setTimeout(() => {
        void auth.loadProfile();
        signInHandlers.forEach((h) => h(session));
      }, 0);
    }
    if (!session) lastUser = null;
  });
}

export const useAuth = () => useSyncExternalStore(auth.subscribe, auth.get, auth.get);
