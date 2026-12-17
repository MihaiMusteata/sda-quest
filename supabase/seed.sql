-- Local development seed (supabase db reset). Never applied to production.
-- Creates a teacher (profesor@example.com) and a student (student@example.com),
-- both with password "parola123", and a class with join code DEMO23.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token,
  email_change_token_new, email_change)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated',
   'profesor@example.com', crypt('parola123', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"full_name":"Prof. Ionescu"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222', 'authenticated', 'authenticated',
   'student@example.com', crypt('parola123', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"full_name":"Ana Popescu"}', now(), now(), '', '', '', '');

insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at, last_sign_in_at)
select gen_random_uuid(), id, id::text, jsonb_build_object('sub', id::text, 'email', email), 'email', now(), now(), now()
from auth.users where id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');

update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
insert into public.classes (id, name, teacher_id, join_code)
values ('33333333-3333-3333-3333-333333333333', 'SDA — grupa demo', '11111111-1111-1111-1111-111111111111', 'DEMO23');
insert into public.class_members (class_id, user_id)
values ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222');
