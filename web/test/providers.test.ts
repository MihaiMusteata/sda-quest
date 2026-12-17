import { afterEach, describe, expect, it, vi } from 'vitest';
import { enabledProviders, fetchProviders } from '../src/auth/providers.ts';

describe('enabledProviders', () => {
  it('keeps only enabled providers the UI supports, in UI order', () => {
    expect(
      enabledProviders({ external: { google: true, email: true, github: true, x: true } }),
    ).toEqual(['github', 'google']);
    expect(enabledProviders({ external: { github: true, google: false } })).toEqual(['github']);
    expect(enabledProviders({ external: {} })).toEqual([]);
  });
  it('falls back to all providers on an unexpected shape', () => {
    expect(enabledProviders(null)).toEqual(['github', 'google']);
    expect(enabledProviders({})).toEqual(['github', 'google']);
  });
});

describe('fetchProviders', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('reads /auth/v1/settings with the publishable key', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ external: { github: true } })));
    vi.stubGlobal('fetch', f);
    expect(await fetchProviders('https://x.supabase.co/', 'pk')).toEqual(['github']);
    expect(f).toHaveBeenCalledWith('https://x.supabase.co/auth/v1/settings', {
      headers: { apikey: 'pk' },
    });
  });
  it('offers every provider when the request fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new Error('offline'))),
    );
    expect(await fetchProviders('https://x', 'pk')).toEqual(['github', 'google']);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 500 })),
    );
    expect(await fetchProviders('https://x', 'pk')).toEqual(['github', 'google']);
  });
});
