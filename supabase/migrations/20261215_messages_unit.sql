-- Messages unit: in-thread search support, pinned messages, reply
-- quotes, group-chat announcements, and admin message counts.
--
-- NOT applied yet: apply manually in the Supabase SQL editor (project
-- moa-development) after this PR is merged. Until then:
--   * conversation-list and in-thread search, and read receipts,
--     already work on the core schema (client-side over loaded rows);
--   * pinning, reply quotes, and group announcements report "opens
--     after the database update" instead of saving;
--   * the admin pinned/reply/announcement counts read unavailable
--     (null), while conversation/message totals already work.
--
-- Permission split (Instagram DM + Facebook group chat standard),
-- enforced here so the API cannot do what the UI hides:
--   direct chat  — either participant may pin/unpin;
--   group chat   — only host/moderators pin and set the announcement;
--   replies      — the quoted message must be in the same conversation;
--   message body/sender/conversation are immutable through update:
--   the only writable fields are the pin markers.
-- Message reports keep joining the existing admin queue
-- (target_type = 'message'); admins count volume here and review
-- reported bodies through reports.content_snapshot, never by
-- browsing threads.
--
-- Idempotent: safe to run more than once.

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ------------------------------------------------------------------
-- Reply quotes + pinned messages
-- ------------------------------------------------------------------
alter table public.messages
  add column if not exists reply_to_id uuid
    references public.messages(id) on delete set null;
alter table public.messages
  add column if not exists pinned_at timestamptz;
alter table public.messages
  add column if not exists pinned_by uuid
    references public.profiles(id) on delete set null;

create index if not exists messages_reply_to_idx
  on public.messages (reply_to_id) where reply_to_id is not null;
create index if not exists messages_pinned_idx
  on public.messages (conversation_id, pinned_at desc)
  where pinned_at is not null;
-- Substring search over message bodies for participants (RLS still
-- scopes every row to its conversation participants).
create index if not exists messages_body_trgm_idx
  on public.messages using gin (body gin_trgm_ops);

-- ------------------------------------------------------------------
-- Group-chat announcement (one per conversation, manager-set)
-- ------------------------------------------------------------------
alter table public.conversations
  add column if not exists announcement text
    check (announcement is null or char_length(announcement) between 1 and 500);
alter table public.conversations
  add column if not exists announcement_by uuid
    references public.profiles(id) on delete set null;
alter table public.conversations
  add column if not exists announcement_at timestamptz;

-- ------------------------------------------------------------------
-- Guards
-- ------------------------------------------------------------------
create or replace function public.guard_message_reply_and_pin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  conv_kind text;
  conv_community uuid;
begin
  select kind, community_id into conv_kind, conv_community
    from public.conversations where id = new.conversation_id;

  if tg_op = 'INSERT' then
    -- Messages start unpinned; pinning is a separate act.
    new.pinned_at := null;
    new.pinned_by := null;
    if new.reply_to_id is not null and not exists (
      select 1 from public.messages m
       where m.id = new.reply_to_id
         and m.conversation_id = new.conversation_id
    ) then
      raise exception 'reply target must be in the same conversation'
        using errcode = '23514';
    end if;
    return new;
  end if;

  -- UPDATE: only the pin markers may change. Body, sender,
  -- conversation, reply target, and timestamps are immutable here
  -- (deletion stays the sender/admin path).
  if new.body is distinct from old.body
     or new.sender_id is distinct from old.sender_id
     or new.conversation_id is distinct from old.conversation_id
     or new.reply_to_id is distinct from old.reply_to_id
     or new.created_at is distinct from old.created_at then
    raise exception 'only pin markers can be updated'
      using errcode = '42501';
  end if;

  if new.pinned_at is distinct from old.pinned_at then
    if not public.is_conversation_participant(new.conversation_id) then
      raise exception 'only conversation participants can pin'
        using errcode = '42501';
    end if;
    if conv_kind = 'community'
       and not public.is_community_manager(conv_community) then
      raise exception 'only group managers can pin in group chat'
        using errcode = '42501';
    end if;
    if new.pinned_at is null then
      new.pinned_by := null;
    else
      new.pinned_by := auth.uid();
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists messages_reply_pin_guard on public.messages;
create trigger messages_reply_pin_guard
  before insert or update on public.messages
  for each row execute function public.guard_message_reply_and_pin();

-- Participants may update messages in their conversation; the guard
-- above narrows that to pin markers and the right people.
drop policy if exists "messages participant pin" on public.messages;
create policy "messages participant pin" on public.messages for update
  using (public.is_conversation_participant(conversation_id))
  with check (public.is_conversation_participant(conversation_id));

create or replace function public.guard_conversation_announcement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.kind is distinct from old.kind
     or new.community_id is distinct from old.community_id
     or new.created_by is distinct from old.created_by then
    raise exception 'conversation identity cannot change'
      using errcode = '42501';
  end if;
  if new.announcement is distinct from old.announcement then
    if old.kind <> 'community'
       or not public.is_community_manager(old.community_id) then
      raise exception 'only group managers can set the chat announcement'
        using errcode = '42501';
    end if;
    if new.announcement is null then
      new.announcement_by := null;
      new.announcement_at := null;
    else
      new.announcement_by := auth.uid();
      new.announcement_at := now();
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists conversations_announcement_guard on public.conversations;
create trigger conversations_announcement_guard
  before update on public.conversations
  for each row execute function public.guard_conversation_announcement();

-- Group managers may update their group conversation; the guard
-- narrows that to the announcement fields.
drop policy if exists "conversations manager announcement" on public.conversations;
create policy "conversations manager announcement" on public.conversations
  for update
  using (kind = 'community' and public.is_community_manager(community_id))
  with check (kind = 'community' and public.is_community_manager(community_id));

-- Admin counts for pinned messages / replies / announcements ride on
-- the existing "admin read messages" / "admin read conversations"
-- policies from the social-growth unit; re-assert them so this file
-- also stands alone if applied out of order.
drop policy if exists "admin read messages" on public.messages;
create policy "admin read messages" on public.messages for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "admin read conversations" on public.conversations;
create policy "admin read conversations" on public.conversations for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
