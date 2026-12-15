-- Onboarding unit: record first-login setup completion/skip on profiles.
-- Idempotent; safe to re-run. Apply in the Supabase SQL editor.
-- Until applied, the client derives "already set up" from interests/city
-- and onboarding saves only interests/city (timestamps are best-effort).

alter table public.profiles
  add column if not exists onboarding_completed_at timestamptz,
  add column if not exists onboarding_skipped_at timestamptz;

-- Existing members who already set up their profile count as completed,
-- so onboarding never appears for them after this migration.
update public.profiles
set onboarding_completed_at = coalesce(onboarding_completed_at, created_at)
where onboarding_completed_at is null
  and onboarding_skipped_at is null
  and (coalesce(array_length(interests, 1), 0) > 0 or city is not null);

-- Admin dashboard counts read through the existing admin profile policy;
-- no new policy is needed for head counts of these columns.
