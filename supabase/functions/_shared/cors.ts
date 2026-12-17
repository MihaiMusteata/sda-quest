// CORS for the browser app. ALLOWED_ORIGINS (comma separated, `*` wildcards allowed,
// e.g. "https://sda-quest.pages.dev,https://*.sda-quest.pages.dev") restricts origins.
// Unset or "*" = any origin (local development).
const patterns = (Deno.env.get('ALLOWED_ORIGINS') ?? '*')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const toRegex = (p: string) =>
  new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+') + '$', 'i');
const regexes = patterns.filter((p) => p !== '*').map(toRegex);

export function originAllowed(origin: string | null): boolean {
  if (patterns.includes('*')) return true;
  return !!origin && regexes.some((r) => r.test(origin));
}

export function corsHeaders(origin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': originAllowed(origin) ? (origin ?? '*') : 'null',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}
