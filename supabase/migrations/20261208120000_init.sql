-- The Lazy Man's Guide: profiles, products, entitlements, progress.
-- Apply with the Supabase CLI (`supabase db push`) or the SQL editor.
-- This file assumes Supabase's auth schema (auth.users, auth.uid()).
--
-- Access model (decided 2026-12-08):
--   * A course purchase writes two entitlement rows that share one payment:
--     course (ends_at null = lifetime) and tool (ends_at = start + 12 months).
--   * A tool renewal writes one tool row. It starts when the current tool
--     window ends, or now if the tool has lapsed. It does not touch the course.
--   * A lapsed tool stays status = 'active' with ends_at in the past. Access
--     is derived from the timestamp so we don't need a cron to flip status.
--   * A full refund or a dispute sets status = 'revoked' on every row that
--     shares that payment intent. A later renewal has its own payment and stays.
--
-- Row Level Security is enabled (not FORCE). Supabase's Data API roles are
-- anon and authenticated, which do not bypass RLS. service_role does bypass
-- RLS and is what the Stripe webhook uses. FORCE would also subject the table
-- owner to RLS and can block the auth.users trigger that inserts profiles.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    nullif(new.raw_user_meta_data ->> 'display_name', '')
  )
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;

create or replace function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles
      set email = new.email
      where id = new.id;
  end if;
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;
revoke all on function private.handle_user_email_change() from public, anon, authenticated;
grant execute on function private.handle_new_user() to service_role;
grant execute on function private.handle_user_email_change() to service_role;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  display_name text check (display_name is null or char_length(display_name) <= 80),
  is_admin boolean not null default false,
  stripe_customer_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  kind text not null default 'one_time' check (kind = 'one_time'),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id),
  access text not null check (access in ('course', 'tool')),
  status text not null check (status in ('active', 'revoked')),
  source text not null check (source in ('stripe', 'manual')),
  stripe_checkout_session_id text,
  stripe_payment_intent_id text,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  revoked_at timestamptz,
  revoke_reason text,
  created_at timestamptz not null default now(),
  constraint entitlements_tool_has_end check (access <> 'tool' or ends_at is not null)
);

create unique index entitlements_session_access_uidx
  on public.entitlements (stripe_checkout_session_id, access)
  where stripe_checkout_session_id is not null;

create index entitlements_user_access_idx
  on public.entitlements (user_id, access, status);

create index entitlements_payment_intent_idx
  on public.entitlements (stripe_payment_intent_id);

create index entitlements_product_id_idx
  on public.entitlements (product_id);

create table public.progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  module_slug text not null,
  lesson_slug text not null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, module_slug, lesson_slug),
  constraint progress_slug_chk check (
    module_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and lesson_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  )
);

create index progress_user_idx on public.progress (user_id);

create table public.stripe_events (
  event_id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

create table public.founding_reservations (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  stripe_checkout_session_id text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index founding_reservations_expires_idx
  on public.founding_reservations (expires_at);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger progress_set_updated_at
  before update on public.progress
  for each row execute function public.set_updated_at();

-- Client updates cannot change id, email, is_admin, or the Stripe customer id.
-- service_role calls have auth.uid() = null and are allowed through.
create or replace function private.protect_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.id is distinct from old.id then
    raise exception 'profile id is immutable';
  end if;
  if new.is_admin is distinct from old.is_admin then
    raise exception 'is_admin cannot be changed from the client';
  end if;
  new.email := old.email;
  new.stripe_customer_id := old.stripe_customer_id;
  return new;
end;
$$;

revoke all on function private.protect_profile() from public, anon, authenticated;

create trigger profiles_protect
  before update on public.profiles
  for each row execute function private.protect_profile();

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function private.handle_user_email_change();

-- Founding price: first N Stripe course purchases, plus checkout reservations
-- that have not expired. Manual comps do not consume a spot. A revoked
-- purchase frees the spot. The advisory lock makes two simultaneous checkouts
-- take different answers.
create or replace function public.claim_founding_slot(p_user_id uuid, p_cap integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  used integer;
begin
  if p_user_id is null or p_cap is null or p_cap < 1 then
    return false;
  end if;

  perform pg_advisory_xact_lock(814201);
  delete from public.founding_reservations where expires_at < now();

  select count(*)::integer into used
  from (
    select e.user_id
    from public.entitlements e
    where e.access = 'course'
      and e.status = 'active'
      and e.source = 'stripe'
    union
    select r.user_id
    from public.founding_reservations r
    where r.expires_at >= now()
      and r.user_id <> p_user_id
  ) slots;

  if used >= p_cap then
    delete from public.founding_reservations where user_id = p_user_id;
    return false;
  end if;

  insert into public.founding_reservations (user_id, expires_at)
  values (p_user_id, now() + interval '45 minutes')
  on conflict (user_id) do update
    set expires_at = excluded.expires_at;
  return true;
end;
$$;

create or replace function public.founding_spots_taken()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from (
    select e.user_id
    from public.entitlements e
    where e.access = 'course'
      and e.status = 'active'
      and e.source = 'stripe'
    union
    select r.user_id
    from public.founding_reservations r
    where r.expires_at >= now()
  ) slots;
$$;

revoke all on function public.claim_founding_slot(uuid, integer) from public, anon, authenticated;
revoke all on function public.founding_spots_taken() from public, anon, authenticated;
grant execute on function public.claim_founding_slot(uuid, integer) to service_role;
grant execute on function public.founding_spots_taken() to service_role;

-- Security invoker so a caller only sees their own rows under RLS.
-- These mirror lib/access.ts. Keep the rules together.
create or replace function public.has_course_access(uid uuid default auth.uid())
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.entitlements e
    where e.user_id = uid
      and e.access = 'course'
      and e.status = 'active'
      and e.starts_at <= now()
      and (e.ends_at is null or e.ends_at > now())
  );
$$;

create or replace function public.has_tool_access(uid uuid default auth.uid())
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.entitlements e
    where e.user_id = uid
      and e.access = 'tool'
      and e.status = 'active'
      and e.starts_at <= now()
      and e.ends_at is not null
      and e.ends_at > now()
  );
$$;

revoke all on function public.has_course_access(uuid) from public;
revoke all on function public.has_tool_access(uuid) from public;
grant execute on function public.has_course_access(uuid) to authenticated, service_role;
grant execute on function public.has_tool_access(uuid) to authenticated, service_role;

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.entitlements enable row level security;
alter table public.progress enable row level security;
alter table public.stripe_events enable row level security;
alter table public.founding_reservations enable row level security;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy products_select_active on public.products
  for select to anon, authenticated
  using (active = true);

create policy entitlements_select_own on public.entitlements
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy progress_select_own on public.progress
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy progress_insert_own on public.progress
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy progress_update_own on public.progress
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy progress_delete_own on public.progress
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.profiles from anon, authenticated;
revoke all on table public.products from anon, authenticated;
revoke all on table public.entitlements from anon, authenticated;
revoke all on table public.progress from anon, authenticated;
revoke all on table public.stripe_events from anon, authenticated;
revoke all on table public.founding_reservations from anon, authenticated;

grant select, update on public.profiles to authenticated;
grant select on public.products to anon, authenticated;
grant select on public.entitlements to authenticated;
grant select, insert, update, delete on public.progress to authenticated;

grant all on table public.profiles to service_role;
grant all on table public.products to service_role;
grant all on table public.entitlements to service_role;
grant all on table public.progress to service_role;
grant all on table public.stripe_events to service_role;
grant all on table public.founding_reservations to service_role;

insert into public.products (slug, name, description, kind)
values
  (
    'lazy-mans-guide',
    'The Lazy Man''s Guide to Volume Photography',
    'Lifetime course access plus 12 months of Photo Day Automation. One Stripe charge.',
    'one_time'
  ),
  (
    'tool-renewal',
    'Photo Day Automation, 12 more months',
    'One-time extension of the tool by 12 months. Does not change course access.',
    'one_time'
  );

-- After Sean signs up, promote that profile by hand:
--   update public.profiles set is_admin = true where email = 'sean@example.com';
