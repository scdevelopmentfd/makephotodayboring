-- Throwaway-database check for supabase/migrations/20261208120000_init.sql.
-- Supabase provides auth.users and auth.uid(); this harness stubs them, then
-- proves anon and authenticated cannot read or write someone else's rows.

drop schema if exists public cascade;
drop schema if exists private cascade;
drop schema if exists auth cascade;

create schema public;
create schema auth;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end $$;

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema auth to anon, authenticated, service_role;

create table auth.users (
  id uuid primary key,
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

\ir ../supabase/migrations/20261208120000_init.sql
\ir ../supabase/migrations/20261223120000_subscriptions_and_licenses.sql

insert into auth.users (id, email, raw_user_meta_data)
values
  ('11111111-1111-4111-8111-111111111111', 'a@example.com', '{"display_name":"A"}'),
  ('22222222-2222-4222-8222-222222222222', 'b@example.com', '{"display_name":"B"}');

insert into public.entitlements (
  user_id, product_id, access, status, source, starts_at, ends_at
)
select '11111111-1111-4111-8111-111111111111', id, 'course', 'active', 'manual', now(), null
from public.products where slug = 'lazy-mans-guide';

insert into public.entitlements (
  user_id, product_id, access, status, source, starts_at, ends_at
)
select '22222222-2222-4222-8222-222222222222', id, 'course', 'active', 'stripe', now(), null
from public.products where slug = 'lazy-mans-guide';

insert into public.progress (user_id, module_slug, lesson_slug, completed_at)
values (
  '22222222-2222-4222-8222-222222222222',
  'prep-that-prevents-chaos',
  'start-with-clean-data',
  now()
);

insert into public.license_keys (
  user_id, key_prefix, key_hash, key_last4, key_ciphertext, status
) values
  (
    '11111111-1111-4111-8111-111111111111',
    'MPDB-AAAA',
    'hash-a',
    'AAAA',
    'cipher-a',
    'active'
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'MPDB-BBBB',
    'hash-b',
    'BBBB',
    'cipher-b',
    'active'
  );

begin;

select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
set local role authenticated;

do $$
declare
  n int;
begin
  select count(*) into n from public.profiles;
  if n <> 1 then
    raise exception 'user A should see only their profile, saw %', n;
  end if;

  select count(*) into n from public.entitlements;
  if n <> 1 then
    raise exception 'user A should see only their entitlement, saw %', n;
  end if;

  select count(*) into n from public.progress;
  if n <> 0 then
    raise exception 'user A should not see user B progress, saw %', n;
  end if;

  select count(*) into n from public.products;
  if n <> 2 then
    raise exception 'active products should be readable, saw %', n;
  end if;

  select count(*) into n from public.license_keys;
  if n <> 1 then
    raise exception 'user A should see only their active license metadata, saw %', n;
  end if;
  if (select key_last4 from public.license_keys) <> 'AAAA' then
    raise exception 'user A should read their own key_last4';
  end if;

  if not public.has_course_access('11111111-1111-4111-8111-111111111111') then
    raise exception 'user A should have course access';
  end if;
  if public.has_course_access('22222222-2222-4222-8222-222222222222') then
    raise exception 'user A must not read user B access through has_course_access';
  end if;

  update public.profiles set display_name = 'Updated A' where id = '11111111-1111-4111-8111-111111111111';
  if not found then
    raise exception 'user A should be able to rename themselves';
  end if;

  update public.profiles set email = 'stolen@example.com' where id = '11111111-1111-4111-8111-111111111111';
  if (select email from public.profiles where id = '11111111-1111-4111-8111-111111111111') <> 'a@example.com' then
    raise exception 'user A should not be able to change email';
  end if;
end $$;

do $$
begin
  update public.profiles set is_admin = true where id = '11111111-1111-4111-8111-111111111111';
  raise exception 'is_admin update should have been rejected';
exception
  when others then
    if position('is_admin' in SQLERRM) = 0 then
      raise;
    end if;
end $$;

do $$
begin
  insert into public.entitlements (user_id, product_id, access, status, source, ends_at)
  select '11111111-1111-4111-8111-111111111111', id, 'tool', 'active', 'manual', now() + interval '1 day'
  from public.products where slug = 'tool-renewal';
  raise exception 'client insert into entitlements should fail';
exception
  when insufficient_privilege then
    null;
end $$;

do $$
begin
  insert into public.progress (user_id, module_slug, lesson_slug)
  values ('22222222-2222-4222-8222-222222222222', 'prep-that-prevents-chaos', 'confirm-the-job');
  raise exception 'user A should not write user B progress';
exception
  when insufficient_privilege or check_violation then
    null;
end $$;

insert into public.progress (user_id, module_slug, lesson_slug, completed_at)
values (
  '11111111-1111-4111-8111-111111111111',
  'prep-that-prevents-chaos',
  'start-with-clean-data',
  now()
);

do $$
begin
  select 1 from public.stripe_events;
  raise exception 'stripe_events should not be readable';
exception
  when insufficient_privilege then
    null;
end $$;

do $$
begin
  perform key_hash from public.license_keys;
  raise exception 'authenticated users must not read key_hash';
exception
  when insufficient_privilege then
    null;
end $$;

do $$
begin
  insert into public.license_keys (
    user_id, key_prefix, key_hash, key_last4, key_ciphertext, status
  ) values (
    '11111111-1111-4111-8111-111111111111',
    'MPDB-CCCC',
    'hash-c',
    'CCCC',
    'cipher-c',
    'active'
  );
  raise exception 'client insert into license_keys should fail';
exception
  when insufficient_privilege then
    null;
end $$;

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);

do $$
declare
  n int;
begin
  begin
    perform 1 from public.profiles;
    raise exception 'anon should not read profiles';
  exception
    when insufficient_privilege then
      null;
  end;
  begin
    perform 1 from public.entitlements;
    raise exception 'anon should not read entitlements';
  exception
    when insufficient_privilege then
      null;
  end;
  begin
    perform 1 from public.license_keys;
    raise exception 'anon should not read license_keys';
  exception
    when insufficient_privilege then
      null;
  end;
  select count(*) into n from public.products where active;
  if n <> 2 then
    raise exception 'anon should read the two active products, saw %', n;
  end if;
end $$;

rollback;

-- The rollback undid the role checks but not the committed setup above the
-- begin. Confirm both profiles were created by the auth trigger.
do $$
declare
  n int;
begin
  select count(*) into n from public.profiles;
  if n <> 2 then
    raise exception 'auth trigger should have created 2 profiles, saw %', n;
  end if;
  if (select display_name from public.profiles where email = 'a@example.com') <> 'A' then
    raise exception 'display_name should copy from signup metadata';
  end if;
end $$;
