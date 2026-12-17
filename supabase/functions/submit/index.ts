// Edge Function `submit`: the only writer of attempts / progress / user_stats.
// Re-runs the student's code with the same engine as the browser, so XP and stars
// cannot be forged from the console.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { judge, parseBody, starsForAttempt, today } from './logic.ts';

const RATE_LIMIT_PER_MIN = 30;
const URL_ = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(URL_, SERVICE, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(async (req) => {
  const cors = corsHeaders(req.headers.get('origin'));
  const json = (status: number, data: unknown) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });

  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'method not allowed' });

  // --- who is calling
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: 'missing token' });
  const { data: auth, error: authErr } = await admin.auth.getUser(token);
  if (authErr || !auth.user) return json(401, { error: 'invalid token' });
  const userId = auth.user.id;

  // --- input
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json(400, { error: 'invalid JSON' });
  }
  const body = parseBody(raw);
  if (typeof body === 'string') return json(400, { error: body });

  // --- rate limit (stateless: count this user's attempts in the last minute)
  const { data: recent, error: rlErr } = await admin.rpc('recent_attempts', {
    p_user: userId,
    p_seconds: 60,
  });
  if (rlErr) return json(500, { error: 'db error' });
  if ((recent as number) >= RATE_LIMIT_PER_MIN) {
    return json(429, { error: 'Prea multe trimiteri. Încearcă din nou peste un minut.' });
  }

  // --- judge (deterministic engine)
  const j = judge(body);
  if (!j) return json(404, { error: 'unknown level' });

  const { data: attemptNo, error: logErr } = await admin.rpc('log_attempt', {
    p_user: userId,
    p_level: body.levelId,
    p_code: body.code,
    p_verdict: j.verdict.verdict,
    p_error_kind: j.verdict.errorKind,
    p_error_line: j.verdict.errorLine,
    p_hints: body.hintsUsed,
    p_solution: body.solutionShown,
  });
  if (logErr) return json(500, { error: 'db error' });

  const stars = j.ok ? starsForAttempt(attemptNo as number, body) : 0;
  const { data: aw, error: awErr } = await admin.rpc('award', {
    p_user: userId,
    p_level: body.levelId,
    p_stars: stars,
    p_level_xp: j.level.xp,
    p_attempt: attemptNo,
    p_today: today(body.timeZone),
  });
  if (awErr || !aw?.[0]) return json(500, { error: 'db error' });
  const a = aw[0];

  return json(200, {
    ok: j.ok,
    verdict: j.verdict.verdict,
    errorKind: j.verdict.errorKind,
    errorLine: j.verdict.errorLine,
    failedCase: j.failedCase,
    attempt: attemptNo,
    stars,
    prevStars: a.prev_stars,
    bestStars: a.new_stars,
    gain: a.gain,
    xp: a.xp,
    streak: a.streak,
    lastActiveDay: a.last_active_day,
  });
});
