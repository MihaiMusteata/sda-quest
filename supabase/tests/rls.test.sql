-- pgTAP: run with `supabase test db`. Uses the users/class from seed.sql.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- privileges are explicit (new hosted projects grant nothing by default)
select table_privs_are('public', 'progress', 'authenticated', array['SELECT'], 'authenticated only reads progress');
select table_privs_are('public', 'user_stats', 'authenticated', array['SELECT'], 'authenticated only reads user_stats');
select table_privs_are('public', 'attempts', 'authenticated', array['SELECT'], 'authenticated only reads attempts');
select table_privs_are('public', 'profiles', 'authenticated', array['SELECT'], 'authenticated reads profiles (display_name via column grant)');
select table_privs_are('public', 'classes', 'authenticated', array['SELECT', 'INSERT', 'DELETE'], 'authenticated class privileges');
select table_privs_are('public', 'class_members', 'authenticated', array['SELECT', 'DELETE'], 'authenticated membership privileges');
select table_privs_are('public', 'progress', 'anon', array[]::text[], 'anon has no table privileges');
select table_privs_are('public', 'heartbeat', 'service_role', array[]::text[], 'heartbeat only via keep_alive()');

-- a second student who is NOT in the class
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '44444444-4444-4444-4444-444444444444', 'authenticated', 'authenticated',
        'altul@example.com', '', now(), '{}', '{}', now(), now());

select is((select display_name from public.profiles where id = '44444444-4444-4444-4444-444444444444'), 'altul',
  'profile is created on sign-up from the email');

-- service role records progress for the seeded student
select public.log_attempt('22222222-2222-2222-2222-222222222222', 'liste-simple/lungime', 'int f(){}', 'wrong_list', 'wrong_return', null, 0::smallint, false);
select is((select gain from public.award('22222222-2222-2222-2222-222222222222', 'liste-simple/lungime', 3::smallint, 40, 2, current_date)), 40,
  'award gives xp for new stars');
select is((select gain from public.award('22222222-2222-2222-2222-222222222222', 'liste-simple/lungime', 2::smallint, 40, 3, current_date)), 0,
  'award gives no xp for fewer stars');
select is((select stars from public.progress where user_id = '22222222-2222-2222-2222-222222222222' and level_id = 'liste-simple/lungime'), 3::smallint,
  'progress keeps the best stars');
select is((select streak from public.award('44444444-4444-4444-4444-444444444444', 'x/y', 0::smallint, 0, 1, current_date - 1)), 1, 'streak starts at 1');
select is((select streak from public.award('44444444-4444-4444-4444-444444444444', 'x/y', 0::smallint, 0, 1, current_date)), 2, 'next day → +1');
select is((select streak from public.award('44444444-4444-4444-4444-444444444444', 'x/y', 0::smallint, 0, 1, current_date + 5)), 1, 'gap → 1');

-- as the OTHER student
set local role authenticated;
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select is((select count(*) from public.progress where user_id = '22222222-2222-2222-2222-222222222222'), 0::bigint,
  'a student cannot read another student''s progress');
select is((select count(*) from public.profiles), 1::bigint, 'a student sees only their own profile');
select throws_ok($$ insert into public.classes (name, teacher_id) values ('x', '44444444-4444-4444-4444-444444444444') $$,
  '42501', null, 'a student cannot create a class');
select throws_ok($$ select public.award('44444444-4444-4444-4444-444444444444', 'a/b', 3::smallint, 999, 1, current_date) $$,
  '42501', null, 'a student cannot call award()');
select is((select class_name from public.join_class('demo23')), 'SDA — grupa demo', 'join_class works with a lowercase code');

-- as the TEACHER
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*) from public.progress where user_id = '22222222-2222-2222-2222-222222222222' and level_id = 'liste-simple/lungime'), 1::bigint,
  'the teacher reads progress of class members');
select is((select count(*) from public.class_members where class_id = '33333333-3333-3333-3333-333333333333'), 2::bigint,
  'the teacher sees all members');
select is((select attempts from public.class_error_stats('33333333-3333-3333-3333-333333333333') where error_kind = 'wrong_return'), 1::bigint,
  'class_error_stats aggregates error kinds');
select lives_ok($$ insert into public.classes (name, teacher_id) values ('Grupa 2', '11111111-1111-1111-1111-111111111111') $$,
  'a teacher creates a class (join code generated)');

select * from finish();
rollback;
