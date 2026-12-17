-- SDA Quest — initial schema.
-- Clients (anon / authenticated) can only READ their own rows (and teachers their
-- students' rows). progress, user_stats and attempts are written exclusively by the
-- Edge Function `submit` using the service role, through the functions below.

-- ------------------------------------------------------------------ profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      nullif(new.raw_user_meta_data ->> 'user_name', ''),
      split_part(coalesce(new.email, 'student'), '@', 1)
    ), 60)
  )
  on conflict (id) do nothing;
  insert into public.user_stats (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end $$;

-- ------------------------------------------------------------------ classes
create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  join_code text not null unique check (join_code ~ '^[A-Z2-9]{6}$'),
  created_at timestamptz not null default now()
);
create index classes_teacher_idx on public.classes (teacher_id);

create table public.class_members (
  class_id uuid not null references public.classes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index class_members_user_idx on public.class_members (user_id);

-- ------------------------------------------------------------------ progress & stats
create table public.progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  level_id text not null check (level_id ~ '^[a-z0-9-]+/[a-z0-9-]+$'),
  stars smallint not null check (stars between 0 and 3),
  best_attempts integer not null check (best_attempts >= 1),
  completed_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, level_id)
);

create table public.user_stats (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  xp integer not null default 0 check (xp >= 0),
  streak integer not null default 0 check (streak >= 0),
  last_active_day date,
  updated_at timestamptz not null default now()
);

create table public.attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  level_id text not null,
  code text not null check (char_length(code) <= 20000),
  verdict text not null check (verdict in ('ok', 'wrong_list', 'leak', 'runtime_error', 'compile_error', 'eval_error')),
  error_kind text,
  error_line integer,
  hints_used smallint not null default 0,
  solution_shown boolean not null default false,
  stars smallint,
  created_at timestamptz not null default now()
);
create index attempts_user_level_idx on public.attempts (user_id, level_id);
create index attempts_user_time_idx on public.attempts (user_id, created_at desc);
create index attempts_level_kind_idx on public.attempts (level_id, error_kind);

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------------ helpers
create function public.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('teacher', 'admin'));
$$;

-- true when the current user teaches a class that `student` belongs to
create function public.teaches(student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.class_members m join public.classes c on c.id = m.class_id
    where m.user_id = student and c.teacher_id = auth.uid()
  );
$$;

create function public.is_class_member(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.class_members where class_id = p_class and user_id = auth.uid());
$$;

-- ------------------------------------------------------------------ RLS
alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.progress enable row level security;
alter table public.user_stats enable row level security;
alter table public.attempts enable row level security;

create policy "own profile or my students" on public.profiles for select to authenticated
  using (id = auth.uid() or public.teaches(id));
-- only display_name is updatable (column grant below); role changes need an admin
create policy "update own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "teacher or member reads class" on public.classes for select to authenticated
  using (teacher_id = auth.uid() or public.is_class_member(id));
create policy "teacher creates class" on public.classes for insert to authenticated
  with check (teacher_id = auth.uid() and public.is_teacher());
create policy "teacher renames class" on public.classes for update to authenticated
  using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
create policy "teacher deletes class" on public.classes for delete to authenticated
  using (teacher_id = auth.uid());

create policy "member or teacher reads membership" on public.class_members for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid()));
create policy "leave or remove from class" on public.class_members for delete to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid()));
-- joining goes through join_class() (students cannot see a class before joining)

create policy "own or my students' progress" on public.progress for select to authenticated
  using (user_id = auth.uid() or public.teaches(user_id));
create policy "own or my students' stats" on public.user_stats for select to authenticated
  using (user_id = auth.uid() or public.teaches(user_id));
create policy "own or my students' attempts" on public.attempts for select to authenticated
  using (user_id = auth.uid() or public.teaches(user_id));
-- No insert/update/delete policies on progress, user_stats, attempts: only the service role writes.

revoke all on public.profiles, public.classes, public.class_members, public.progress, public.user_stats, public.attempts from anon;
revoke insert, update, delete on public.progress, public.user_stats, public.attempts from authenticated;
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;
revoke update on public.classes from authenticated;
grant update (name) on public.classes to authenticated;

-- ------------------------------------------------------------------ classes RPC
create function public.new_join_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- no I, O, 0, 1
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.classes where join_code = code);
  end loop;
  return code;
end $$;

alter table public.classes alter column join_code set default public.new_join_code();

create function public.join_class(p_code text) returns table (class_id uuid, class_name text)
language plpgsql security definer set search_path = '' as $$
declare
  c public.classes;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into c from public.classes where join_code = upper(trim(p_code));
  if not found then raise exception 'cod invalid' using errcode = 'P0002'; end if;
  insert into public.class_members (class_id, user_id) values (c.id, auth.uid()) on conflict do nothing;
  return query select c.id, c.name;
end $$;

create function public.regenerate_join_code(p_class uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare code text;
begin
  code := public.new_join_code();
  update public.classes set join_code = code where id = p_class and teacher_id = auth.uid();
  if not found then raise exception 'not your class' using errcode = '42501'; end if;
  return code;
end $$;

-- ------------------------------------------------------------------ teacher reports
create function public.class_progress(p_class uuid)
returns table (user_id uuid, display_name text, level_id text, stars smallint, attempts bigint, xp integer)
language sql stable security definer set search_path = '' as $$
  select m.user_id, p.display_name, a.level_id, coalesce(pr.stars, 0)::smallint, count(a.id), coalesce(s.xp, 0)
  from public.class_members m
  join public.classes c on c.id = m.class_id and c.teacher_id = auth.uid()
  join public.profiles p on p.id = m.user_id
  left join public.user_stats s on s.user_id = m.user_id
  left join public.attempts a on a.user_id = m.user_id
  left join public.progress pr on pr.user_id = m.user_id and pr.level_id = a.level_id
  where m.class_id = p_class
  group by m.user_id, p.display_name, a.level_id, pr.stars, s.xp;
$$;

create function public.class_error_stats(p_class uuid)
returns table (level_id text, error_kind text, attempts bigint, students bigint)
language sql stable security definer set search_path = '' as $$
  select a.level_id, a.error_kind, count(*), count(distinct a.user_id)
  from public.attempts a
  join public.class_members m on m.user_id = a.user_id and m.class_id = p_class
  join public.classes c on c.id = m.class_id and c.teacher_id = auth.uid()
  where a.verdict <> 'ok' and a.error_kind is not null
  group by a.level_id, a.error_kind
  order by count(*) desc;
$$;

-- ------------------------------------------------------------------ submission (service role only)
-- Logs an attempt and returns its number for this user+level (1 = first attempt).
create function public.log_attempt(
  p_user uuid, p_level text, p_code text, p_verdict text, p_error_kind text, p_error_line integer,
  p_hints smallint, p_solution boolean
) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  perform pg_advisory_xact_lock(hashtext(p_user::text || p_level));
  insert into public.attempts (user_id, level_id, code, verdict, error_kind, error_line, hints_used, solution_shown)
  values (p_user, p_level, p_code, p_verdict, p_error_kind, p_error_line, p_hints, p_solution);
  select count(*) into n from public.attempts where user_id = p_user and level_id = p_level;
  return n;
end $$;

-- Atomically applies stars (0 = just activity), XP and the day streak.
-- XP rule mirrors xpGain() in packages/content/src/rules.ts: round(xp * (new - prev) / 3).
-- Streak rule mirrors nextStreak(): same day = keep, next day = +1, otherwise 1.
create function public.award(
  p_user uuid, p_level text, p_stars smallint, p_level_xp integer, p_attempt integer, p_today date
) returns table (prev_stars smallint, new_stars smallint, gain integer, xp integer, streak integer, last_active_day date)
language plpgsql security definer set search_path = '' as $$
declare
  prev smallint := 0;
  g integer := 0;
  st public.user_stats;
begin
  insert into public.user_stats (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into st from public.user_stats where user_id = p_user for update;
  select pr.stars into prev from public.progress pr where pr.user_id = p_user and pr.level_id = p_level for update;
  prev := coalesce(prev, 0);
  if p_stars > 0 then
    g := round(p_level_xp * greatest(0, p_stars - prev) / 3.0);
    insert into public.progress (user_id, level_id, stars, best_attempts)
    values (p_user, p_level, p_stars, p_attempt)
    on conflict (user_id, level_id) do update
      set stars = greatest(public.progress.stars, excluded.stars),
          best_attempts = case when excluded.stars > public.progress.stars then excluded.best_attempts else public.progress.best_attempts end,
          updated_at = now();
  end if;
  update public.user_stats u set
    xp = u.xp + g,
    streak = case
      when u.last_active_day = p_today then greatest(u.streak, 1)
      when u.last_active_day = p_today - 1 then u.streak + 1
      else 1 end,
    last_active_day = p_today,
    updated_at = now()
  where u.user_id = p_user
  returning * into st;
  return query select prev, greatest(prev, p_stars)::smallint, g, st.xp, st.streak, st.last_active_day;
end $$;

-- Recent attempts by a user (rate limiting)
create function public.recent_attempts(p_user uuid, p_seconds integer) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.attempts where user_id = p_user and created_at > now() - make_interval(secs => p_seconds);
$$;

-- Admin helper: promote an account to teacher (run in the SQL editor as postgres).
create function public.promote_teacher(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set role = 'teacher'
  where id = (select id from auth.users where lower(email) = lower(p_email));
  if not found then raise exception 'no user with email %', p_email; end if;
end $$;

-- lock down function execution
revoke execute on all functions in schema public from public, anon;
grant execute on function public.join_class(text), public.regenerate_join_code(uuid),
  public.class_progress(uuid), public.class_error_stats(uuid),
  public.is_teacher(), public.teaches(uuid), public.is_class_member(uuid), public.new_join_code() to authenticated;
revoke execute on function public.log_attempt(uuid, text, text, text, text, integer, smallint, boolean),
  public.award(uuid, text, smallint, integer, integer, date), public.recent_attempts(uuid, integer),
  public.promote_teacher(text) from authenticated;
grant execute on function public.log_attempt(uuid, text, text, text, text, integer, smallint, boolean),
  public.award(uuid, text, smallint, integer, integer, date), public.recent_attempts(uuid, integer) to service_role;
