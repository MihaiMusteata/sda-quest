-- Explicit, least-privilege table grants.
-- New hosted Supabase projects no longer grant table privileges to anon / authenticated /
-- service_role by default (the local Docker stack still does). The init migration relied on
-- those defaults, so in production signed-in users could not read their own progress.
-- From here on every privilege is spelled out; RLS policies still filter the rows.

revoke all on public.profiles, public.classes, public.class_members, public.progress,
  public.user_stats, public.attempts, public.heartbeat from anon, authenticated, service_role;

-- reads (rows filtered by the select policies)
grant select on public.profiles, public.classes, public.class_members, public.progress,
  public.user_stats, public.attempts to authenticated;

-- the only client writes: own display name, teacher's classes, removing a class member
grant update (display_name) on public.profiles to authenticated;
grant insert, delete on public.classes to authenticated;
grant update (name) on public.classes to authenticated;
grant delete on public.class_members to authenticated;

-- progress / user_stats / attempts / heartbeat are written only by security-definer RPCs
-- (log_attempt, award, keep_alive), so service_role needs no table privileges.
