// Supabase client. When the env vars are missing the app runs in guest-only mode.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true },
      })
    : null;

export const functionsUrl = url ? `${url.replace(/\/$/, '')}/functions/v1` : null;

/** Project URL + publishable key (public values), for the few raw fetches the app makes. */
export const supabaseConfig = url && key ? { url, key } : null;
