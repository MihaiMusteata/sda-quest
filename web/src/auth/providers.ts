// Which OAuth providers to offer on the login page. Read at runtime from the public
// GoTrue settings endpoint, so enabling a provider in Supabase needs no redeploy.
export type OAuthProvider = 'github' | 'google';

export const OAUTH_PROVIDERS: readonly OAuthProvider[] = ['github', 'google'];

/** Pure: the providers our UI supports that the settings response marks as enabled. */
export function enabledProviders(settings: unknown): OAuthProvider[] {
  const ext = (settings as { external?: Record<string, unknown> } | null)?.external;
  if (!ext || typeof ext !== 'object') return [...OAUTH_PROVIDERS];
  return OAUTH_PROVIDERS.filter((p) => ext[p] === true);
}

/** Fetches the enabled providers; on any error offers all of them (never hides sign-in). */
export async function fetchProviders(url: string, key: string): Promise<OAuthProvider[]> {
  try {
    const r = await fetch(`${url.replace(/\/$/, '')}/auth/v1/settings`, {
      headers: { apikey: key },
    });
    return r.ok ? enabledProviders(await r.json()) : [...OAUTH_PROVIDERS];
  } catch {
    return [...OAUTH_PROVIDERS];
  }
}
