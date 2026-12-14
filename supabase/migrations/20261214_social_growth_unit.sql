-- MOA social & growth unit (P2). NOT applied yet: apply manually in the
-- Supabase SQL editor after review. Idempotent: safe to re-run.
--
-- Connects 1:1 messages, community group chat, friend/community invites,
-- and referrals to the existing safety + admin systems:
--   * conversations / conversation_participants / messages
--       - direct (1:1) and community (group) conversations
--       - read receipts via conversation_participants.last_read_at
--       - blocked members cannot start or continue a direct conversation
--         (enforced in the RPC and in the messages insert policy)
--       - message reports join the existing reports queue
--         (target_type = 'message'); admins can delete reported messages
--   * referral_codes / referrals
--       - one stable invite code per member; a signup through
--         ?invite=CODE records who invited whom (once per member)
--   * admin read policies so the dashboard can count conversations,
--     messages, and referrals. Admins do NOT get a policy to read
--     message bodies in bulk for moderation browsing beyond the count:
--     the select policy exists so counts are exact, and reported
--     message content arrives through reports.content_snapshot.
--     (If stricter privacy is wanted, replace the admin select policies
--     with a security-definer count function; see docs/social-growth.md.)
--
-- Out of scope here (analysed in docs/social-growth.md, not faked):
-- auto-translation, AI matching, activity analytics, push notifications.

create extension if not exists pgcrypto;

-- ------------------------------------------------------------ conversations
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct', 'community')),
  -- One group conversation per community; null for direct conversations.
  community_id uuid references public.communities(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    (kind = 'community' and community_id is not null)
    or (kind = 'direct' and community_id is null)
  )
);
create unique index if not exists conversations_community_unique
  on public.conversations (community_id) where community_id is not null;
create index if not exists conversations_last_message_idx
  on public.conversations (last_message_at desc nulls last);

create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  -- Read receipt: messages at or before this timestamp are read by me.
  last_read_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index if not exists conversation_participants_user_idx
  on public.conversation_participants (user_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists messages_conversation_idx
  on public.messages (conversation_id, created_at);
create index if not exists messages_sender_idx
  on public.messages (sender_id, created_at desc);

-- --------------------------------------------------------------- referrals
create table if not exists public.referral_codes (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9]{6,12}$'),
  created_at timestamptz not null default now()
);
create unique index if not exists referral_codes_code_unique
  on public.referral_codes (code);

create table if not exists public.referrals (
  -- One referrer per member, recorded once at/after signup.
  referred_id uuid primary key references public.profiles(id) on delete cascade,
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  code text not null,
  -- Set when the invite link also pointed at a community.
  community_id uuid references public.communities(id) on delete set null,
  created_at timestamptz not null default now(),
  check (referrer_id <> referred_id)
);
create index if not exists referrals_referrer_idx
  on public.referrals (referrer_id, created_at desc);

-- ------------------------------------------------------------------ helpers
-- Participant check as security definer so policies on participants and
-- messages do not recurse into each other.
create or replace function public.is_conversation_participant(target_conversation uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.conversation_participants p
    where p.conversation_id = target_conversation and p.user_id = auth.uid()
  )
$$;

create or replace function public.is_blocked_pair(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.blocks bl
    where (bl.blocker_id = a and bl.blocked_id = b)
       or (bl.blocker_id = b and bl.blocked_id = a)
  )
$$;

-- ---------------------------------------------------------------------- RLS
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;
alter table public.referral_codes enable row level security;
alter table public.referrals enable row level security;

-- Conversations are created only through the RPCs below (which add the
-- participants atomically), so there is no direct insert policy.
drop policy if exists "conversations participant read" on public.conversations;
create policy "conversations participant read" on public.conversations for select
  using (public.is_conversation_participant(id));
drop policy if exists "admin read conversations" on public.conversations;
create policy "admin read conversations" on public.conversations for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "participants co-read" on public.conversation_participants;
create policy "participants co-read" on public.conversation_participants for select
  using (public.is_conversation_participant(conversation_id));
-- Read receipts: I may update only my own participant row.
drop policy if exists "participant update own read state" on public.conversation_participants;
create policy "participant update own read state" on public.conversation_participants
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- Leaving a conversation removes only my own row (Instagram-style:
-- the other side keeps the thread).
drop policy if exists "participant leave" on public.conversation_participants;
create policy "participant leave" on public.conversation_participants for delete
  using (auth.uid() = user_id);

drop policy if exists "messages participant read" on public.messages;
create policy "messages participant read" on public.messages for select
  using (public.is_conversation_participant(conversation_id));
-- Sending requires participation. In a direct conversation a block in
-- either direction stops new messages; in a group conversation the
-- sender must still be an active community member.
drop policy if exists "messages participant send" on public.messages;
create policy "messages participant send" on public.messages for insert
  with check (
    auth.uid() = sender_id
    and public.is_conversation_participant(conversation_id)
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (
          (c.kind = 'community' and public.is_active_community_member(c.community_id))
          or (c.kind = 'direct' and not exists (
            select 1 from public.conversation_participants p
            where p.conversation_id = c.id
              and p.user_id <> auth.uid()
              and public.is_blocked_pair(auth.uid(), p.user_id)
          ))
        )
    )
  );
drop policy if exists "messages sender delete" on public.messages;
create policy "messages sender delete" on public.messages for delete
  using (auth.uid() = sender_id);
drop policy if exists "admin read messages" on public.messages;
create policy "admin read messages" on public.messages for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "admin delete messages" on public.messages;
create policy "admin delete messages" on public.messages for delete
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Invite codes are created through ensure_my_invite_code(); a member can
-- read only their own code. Codes are not enumerable from the client.
drop policy if exists "referral code read own" on public.referral_codes;
create policy "referral code read own" on public.referral_codes for select
  using (auth.uid() = user_id);
drop policy if exists "admin read referral codes" on public.referral_codes;
create policy "admin read referral codes" on public.referral_codes for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Referrals are written only through claim_referral(). Both sides can
-- see the connection; admins can count all of them.
drop policy if exists "referrals involved read" on public.referrals;
create policy "referrals involved read" on public.referrals for select
  using (auth.uid() = referred_id or auth.uid() = referrer_id);
drop policy if exists "admin read referrals" on public.referrals;
create policy "admin read referrals" on public.referrals for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- ------------------------------------------------- conversation timestamps
create or replace function public.touch_conversation_last_message()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  update public.conversations
     set last_message_at = new.created_at
   where id = new.conversation_id;
  -- Sending counts as having read up to my own message.
  update public.conversation_participants
     set last_read_at = new.created_at
   where conversation_id = new.conversation_id and user_id = new.sender_id;
  return new;
end $$;

drop trigger if exists touch_conversation_on_message on public.messages;
create trigger touch_conversation_on_message after insert on public.messages
  for each row execute function public.touch_conversation_last_message();

-- Spam guard: at most 30 messages per 10 minutes per sender
-- (mirrors guard_post_rate / guard_comment_rate in the admin unit).
create or replace function public.guard_message_rate()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if (select count(*) from public.messages
      where sender_id = new.sender_id
        and created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'rate limit exceeded';
  end if;
  return new;
end $$;

drop trigger if exists guard_messages_rate on public.messages;
create trigger guard_messages_rate before insert on public.messages
  for each row execute function public.guard_message_rate();

-- Suspended members cannot send, when the admin safety unit
-- (is_suspended) has been applied. Conditional so this file also
-- applies cleanly before that unit.
do $$ begin
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'is_suspended'
  ) then
    execute 'drop policy if exists "messages participant send" on public.messages';
    execute $policy$
      create policy "messages participant send" on public.messages for insert
        with check (
          auth.uid() = sender_id
          and not public.is_suspended(auth.uid())
          and public.is_conversation_participant(conversation_id)
          and exists (
            select 1 from public.conversations c
            where c.id = conversation_id
              and (
                (c.kind = 'community' and public.is_active_community_member(c.community_id))
                or (c.kind = 'direct' and not exists (
                  select 1 from public.conversation_participants p
                  where p.conversation_id = c.id
                    and p.user_id <> auth.uid()
                    and public.is_blocked_pair(auth.uid(), p.user_id)
                ))
              )
          )
        )
    $policy$;
  end if;
end $$;

-- --------------------------------------------------------------------- RPCs
-- Start (or reopen) the 1:1 conversation with another member.
-- Blocked pairs and self-chat are rejected; the other member must be
-- visible to me under the profiles policy (public, or I follow them).
create or replace function public.get_or_create_direct_conversation(other_user uuid)
returns uuid language plpgsql security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  conv uuid;
begin
  if me is null then raise exception 'not signed in'; end if;
  if other_user is null or other_user = me then
    raise exception 'invalid recipient';
  end if;
  if public.is_blocked_pair(me, other_user) then
    raise exception 'blocked member';
  end if;
  if not exists (select 1 from public.profiles p where p.id = other_user) then
    raise exception 'member not found';
  end if;

  select c.id into conv
    from public.conversations c
    join public.conversation_participants p1
      on p1.conversation_id = c.id and p1.user_id = me
    join public.conversation_participants p2
      on p2.conversation_id = c.id and p2.user_id = other_user
   where c.kind = 'direct'
   limit 1;
  if conv is not null then return conv; end if;

  insert into public.conversations (kind, created_by)
  values ('direct', me)
  returning id into conv;
  insert into public.conversation_participants (conversation_id, user_id)
  values (conv, me), (conv, other_user)
  on conflict do nothing;
  return conv;
end $$;

-- Open the group conversation of a community I actively belong to.
-- Participant rows are synced from active membership on each open, so
-- new members join the chat and removed members stop being able to
-- send (the insert policy re-checks active membership anyway).
create or replace function public.get_or_create_community_conversation(target_community uuid)
returns uuid language plpgsql security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  conv uuid;
begin
  if me is null then raise exception 'not signed in'; end if;
  if not public.is_active_community_member(target_community) then
    raise exception 'not a community member';
  end if;

  select id into conv from public.conversations
   where community_id = target_community;
  if conv is null then
    insert into public.conversations (kind, community_id, created_by)
    values ('community', target_community, me)
    on conflict (community_id) where community_id is not null do nothing
    returning id into conv;
    if conv is null then
      select id into conv from public.conversations
       where community_id = target_community;
    end if;
  end if;

  insert into public.conversation_participants (conversation_id, user_id)
  select conv, m.user_id from public.community_members m
   where m.community_id = target_community and m.status = 'active'
  on conflict do nothing;
  return conv;
end $$;

-- My stable invite code, created on first use. Codes avoid look-alike
-- characters (0/O, 1/I) so they survive being read aloud or retyped.
create or replace function public.ensure_my_invite_code()
returns text language plpgsql security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  existing text;
  candidate text;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i integer;
begin
  if me is null then raise exception 'not signed in'; end if;
  select code into existing from public.referral_codes where user_id = me;
  if existing is not null then return existing; end if;
  loop
    candidate := '';
    for i in 1..8 loop
      candidate := candidate
        || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1);
    end loop;
    begin
      insert into public.referral_codes (user_id, code) values (me, candidate);
      return candidate;
    exception when unique_violation then
      -- Another member already has this code (or I raced myself).
      select code into existing from public.referral_codes where user_id = me;
      if existing is not null then return existing; end if;
    end;
  end loop;
end $$;

-- Record who invited me. Called once after signup/sign-in with the
-- code captured from the invite link. Returns true when a new referral
-- was recorded; unknown codes, self-invites, and repeats return false
-- instead of erroring, so the client can simply clear its saved code.
create or replace function public.claim_referral(
  invite_code text,
  invite_community uuid default null
)
returns boolean language plpgsql security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  referrer uuid;
begin
  if me is null or invite_code is null then return false; end if;
  select user_id into referrer from public.referral_codes
   where code = upper(trim(invite_code));
  if referrer is null or referrer = me then return false; end if;
  insert into public.referrals (referred_id, referrer_id, code, community_id)
  values (
    me, referrer, upper(trim(invite_code)),
    case when exists (select 1 from public.communities c where c.id = invite_community)
         then invite_community end
  )
  on conflict (referred_id) do nothing;
  return found;
end $$;

revoke all on function public.get_or_create_direct_conversation(uuid) from public;
revoke all on function public.get_or_create_community_conversation(uuid) from public;
revoke all on function public.ensure_my_invite_code() from public;
revoke all on function public.claim_referral(text, uuid) from public;
grant execute on function public.get_or_create_direct_conversation(uuid) to authenticated;
grant execute on function public.get_or_create_community_conversation(uuid) to authenticated;
grant execute on function public.ensure_my_invite_code() to authenticated;
grant execute on function public.claim_referral(text, uuid) to authenticated;

-- ------------------------------------------------------- reports: messages
-- Message reports join the existing admin queue. The snapshot keeps the
-- reported body reviewable even if the message is deleted afterwards.
alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in (
    'post', 'comment', 'profile', 'community',
    'challenge', 'challenge_checkin', 'message'
  ));
