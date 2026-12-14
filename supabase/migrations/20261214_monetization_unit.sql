-- Monetization unit (P2). NOT applied yet: apply manually in the Supabase
-- SQL editor after review. No payment provider is connected; these tables
-- are the ledger a provider webhook (service role) will write to later.
-- Clients can never insert/update payments or subscriptions, so a paid
-- state cannot be faked from the browser. Idempotent.

-- Paid meetups: price lives on the event. 0 = free.
alter table public.community_events
  add column if not exists price_krw integer not null default 0
    check (price_krw >= 0 and price_krw <= 10000000);
alter table public.community_events
  add column if not exists currency text not null default 'KRW'
    check (currency in ('KRW'));

-- Premium plan catalog. Prices are decided by the operator, not seeded
-- here, so nothing can be sold before a provider contract exists.
create table if not exists public.premium_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (char_length(code) between 2 and 40),
  name text not null check (char_length(name) between 2 and 80),
  price_krw integer not null check (price_krw > 0),
  billing_period text not null check (billing_period in ('monthly', 'yearly')),
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.premium_plans(id),
  status text not null default 'incomplete'
    check (status in ('incomplete', 'active', 'past_due', 'cancelled', 'expired')),
  provider text check (provider in ('toss', 'portone', 'stripe', 'apple', 'google')),
  provider_subscription_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_subscription_id)
);

-- Payment ledger. One row per provider payment; refunds flip the status
-- (or add a negative row) from the webhook, never from the client.
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  purpose text not null check (purpose in ('premium', 'meetup', 'sponsored', 'brand_challenge')),
  amount_krw integer not null check (amount_krw > 0),
  refunded_krw integer not null default 0 check (refunded_krw >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed', 'cancelled', 'refunded', 'partially_refunded')),
  provider text check (provider in ('toss', 'portone', 'stripe', 'apple', 'google')),
  provider_payment_id text,
  event_id uuid references public.community_events(id) on delete set null,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_payment_id),
  check (refunded_krw <= amount_krw)
);
create index if not exists payments_user_created_idx on public.payments (user_id, created_at desc);
create index if not exists payments_status_created_idx on public.payments (status, created_at desc);

-- Sponsored posts: advertiser requests, admin approves. The label is
-- shown from this row, so disclosure cannot be removed by the author.
create table if not exists public.sponsored_posts (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  advertiser_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'ended')),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  unique (post_id),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

-- Brand challenges reuse the challenges table; this marks sponsorship.
create table if not exists public.brand_challenges (
  challenge_id uuid primary key references public.challenges(id) on delete cascade,
  sponsor_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'ended')),
  created_at timestamptz not null default now()
);

alter table public.premium_plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.sponsored_posts enable row level security;
alter table public.brand_challenges enable row level security;

-- is_admin() comes from 20261214_admin_safety_unit.sql; recreate so this
-- file also stands alone.
create or replace function public.is_admin()
returns boolean language sql stable
as $$ select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false) $$;

drop policy if exists "premium plans public read" on public.premium_plans;
create policy "premium plans public read" on public.premium_plans
  for select using (is_active or public.is_admin());
drop policy if exists "premium plans admin write" on public.premium_plans;
create policy "premium plans admin write" on public.premium_plans
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "subscriptions own read" on public.subscriptions;
create policy "subscriptions own read" on public.subscriptions
  for select using (auth.uid() = user_id or public.is_admin());
-- No client insert/update/delete policies: only the service role
-- (provider webhook / Edge Function) writes subscriptions and payments.

drop policy if exists "payments own read" on public.payments;
create policy "payments own read" on public.payments
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "sponsored posts visible" on public.sponsored_posts;
create policy "sponsored posts visible" on public.sponsored_posts
  for select using (
    (status = 'approved'
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at >= now()))
    or auth.uid() = advertiser_id
    or public.is_admin()
  );
drop policy if exists "sponsored posts request own" on public.sponsored_posts;
create policy "sponsored posts request own" on public.sponsored_posts
  for insert with check (
    auth.uid() = advertiser_id and status = 'pending'
    and exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid())
  );
drop policy if exists "sponsored posts admin decide" on public.sponsored_posts;
create policy "sponsored posts admin decide" on public.sponsored_posts
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "brand challenges visible" on public.brand_challenges;
create policy "brand challenges visible" on public.brand_challenges
  for select using (status = 'approved' or auth.uid() = sponsor_id or public.is_admin());
drop policy if exists "brand challenges request own" on public.brand_challenges;
create policy "brand challenges request own" on public.brand_challenges
  for insert with check (auth.uid() = sponsor_id and status = 'pending');
drop policy if exists "brand challenges admin decide" on public.brand_challenges;
create policy "brand challenges admin decide" on public.brand_challenges
  for update using (public.is_admin()) with check (public.is_admin());
