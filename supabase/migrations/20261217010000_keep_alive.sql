-- Keep-alive for Supabase Free (projects pause after 7 days without database activity).
-- The scheduled GitHub workflow calls keep_alive() twice a week with the service key.
-- It performs a real write, since read-only pings have been reported not to count.
create table public.heartbeat (
  id smallint primary key default 1 check (id = 1),
  beat_at timestamptz not null default now(),
  beats bigint not null default 0
);
alter table public.heartbeat enable row level security;
revoke all on public.heartbeat from anon, authenticated;

create function public.keep_alive() returns timestamptz
language sql security definer set search_path = '' as $$
  insert into public.heartbeat (id, beat_at, beats) values (1, now(), 1)
  on conflict (id) do update set beat_at = now(), beats = public.heartbeat.beats + 1
  returning beat_at;
$$;
revoke execute on function public.keep_alive() from public, anon, authenticated;
grant execute on function public.keep_alive() to service_role;
