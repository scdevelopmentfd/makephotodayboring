-- Subscriptions, license keys, and tool renewal.
-- Apply after 20261208120000_init.sql.
--
-- Access model (2026-12-23):
--   * Year 1 checkout is a Stripe subscription: $197 one-time course/setup
--     plus $100/year tool access. Total charged at checkout is $297.
--   * Year 2+ Stripe bills $100/year. Cancel anytime in the Customer Portal.
--     Course access stays lifetime if the tool subscription lapses.
--   * A lapsed tool stays status = 'active' with ends_at in the past. Access
--     is derived from the timestamp. Canceling does not cut off paid time.
--   * Desktop tools verify a personal license key against an active tool
--     entitlement. Key hashes are stored for lookup; the full key is stored
--     encrypted and returned only to the authenticated owner.
--
-- founding_reservations and the founding-slot functions stay in place so
-- existing databases keep working. Checkout no longer calls them.

alter table public.products drop constraint if exists products_kind_check;
alter table public.products
  add constraint products_kind_check check (kind in ('one_time', 'subscription'));

update public.products
set
  kind = 'subscription',
  description = 'Lifetime course access plus 12 months of the tools. Year 1 is $297, then $100/year for the tools.'
where slug = 'lazy-mans-guide';

update public.products
set
  kind = 'subscription',
  name = 'Tool access, annual',
  description = 'Annual $100 subscription for continued tool access. Does not change course access.'
where slug = 'tool-renewal';

alter table public.profiles
  add column if not exists stripe_subscription_id text unique,
  add column if not exists subscription_status text,
  add column if not exists cancel_at_period_end boolean not null default false,
  add column if not exists subscription_period_end timestamptz;

alter table public.entitlements
  add column if not exists stripe_subscription_id text;

create index if not exists entitlements_subscription_idx
  on public.entitlements (stripe_subscription_id)
  where stripe_subscription_id is not null;

create index if not exists profiles_stripe_subscription_idx
  on public.profiles (stripe_subscription_id)
  where stripe_subscription_id is not null;

-- Clients still cannot change billing identifiers.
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
  new.stripe_subscription_id := old.stripe_subscription_id;
  new.subscription_status := old.subscription_status;
  new.cancel_at_period_end := old.cancel_at_period_end;
  new.subscription_period_end := old.subscription_period_end;
  return new;
end;
$$;

revoke all on function private.protect_profile() from public, anon, authenticated;

create table public.license_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  key_prefix text not null,
  key_hash text not null unique,
  key_last4 text not null,
  key_ciphertext text not null,
  status text not null check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  last_verified_at timestamptz,
  last_app text,
  last_app_version text,
  constraint license_keys_prefix_chk check (key_prefix ~ '^MPDB-'),
  constraint license_keys_last4_chk check (char_length(key_last4) = 4)
);

create unique index license_keys_one_active_per_user
  on public.license_keys (user_id)
  where status = 'active';

create index license_keys_user_idx
  on public.license_keys (user_id, status);

alter table public.license_keys enable row level security;

create policy license_keys_select_own_active on public.license_keys
  for select to authenticated
  using ((select auth.uid()) = user_id and status = 'active');

revoke all on table public.license_keys from anon, authenticated;
grant select (id, user_id, key_prefix, key_last4, status, created_at, last_verified_at, last_app)
  on public.license_keys to authenticated;
grant all on table public.license_keys to service_role;
