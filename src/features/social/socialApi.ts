import { getSupabaseClient } from '../../lib/supabase/client';
import { listBlockedIds } from '../safety/safetyApi';
import { getMyChallengeBadges } from '../challenges/challengesApi';
import { dedupeById } from '../explore/searchQuality';
import { countReadBy } from './messagesUnit';
import {
  recentInviteRows, summarizeInviteHistory,
  type InviteHistorySummary,
} from './inviteTools';

export {
  fillInviteShareText, recentInviteRows, summarizeAdminInviteMetrics,
  summarizeInviteHistory,
  type AdminInviteMetrics, type InviteHistorySummary, type InviteShareDetails,
  type InviteShareKind,
} from './inviteTools';

export {
  countReadBy, filterConversations, findMessageMatches, pinnedMessages,
  quotePreview, stepMatch,
} from './messagesUnit';

/**
 * Social & growth unit (P2): 1:1 messages, community group chat,
 * friend/community invite links, referrals, rule-based achievements,
 * and interest-overlap recommendations.
 *
 * Everything here needs supabase/migrations/20261214_social_growth_unit.sql
 * (conversations, conversation_participants, messages, referral_codes,
 * referrals + RPCs). Before it is applied, reads report
 * `available: false` so screens show a "being prepared" notice instead
 * of an error, the same fallback pattern as notifications/challenges.
 *
 * Safety / admin link (Instagram DM + Facebook group chat pattern):
 * - Blocked members cannot start a direct conversation (RPC check) and
 *   cannot send in an existing one (messages insert policy); the client
 *   also hides the composer when I blocked the other member.
 * - Message reports go through the existing reports queue
 *   (target_type 'message', snapshot keeps the body reviewable);
 *   admins can delete the message and suspend the author from there.
 * - Admin stats count conversations/messages/referrals through the
 *   admin read policies in the migration.
 *
 * Deliberately NOT here (analysed in docs/social-growth.md):
 * auto-translation, AI matching, activity analytics, push. The
 * recommendations below are transparent rules over declared interests
 * only, and say so in the UI.
 */

export function isSocialUnavailable(error: unknown): boolean {
  const code = (error as { code?: string })?.code;
  const message = error instanceof Error ? error.message : String(error ?? '');
  return code === '42P01' || code === '42703' || code === 'PGRST205'
    || code === 'PGRST204' || code === 'PGRST202'
    || /does not exist|schema cache|Could not find the function/.test(message);
}

async function requireUserId(): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error('not-signed-in');
  return user.id;
}

async function myUserId(): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

async function avatarUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data } = await supabase.storage.from('moa-media').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

// ------------------------------------------------------------------ messages

export type ConversationKind = 'direct' | 'community';

export type ConversationSummary = {
  id: string;
  kind: ConversationKind;
  communityId: string | null;
  /** Other member's name (direct) or community name (group). */
  title: string;
  username: string;
  otherUserId: string | null;
  avatarUrl: string | null;
  memberCount: number;
  lastMessage: string;
  lastMessageAt: string | null;
  lastMessageMine: boolean;
  unreadCount: number;
  /** I blocked the other member: composer hidden, unblock offered. */
  blockedByMe: boolean;
};

export type ConversationsResult = {
  conversations: ConversationSummary[];
  /** False until the social-growth migration is applied. */
  available: boolean;
};

export type QuotedMessage = {
  id: string;
  senderName: string;
  body: string;
};

export type ChatMessage = {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
  mine: boolean;
  /** Direct chats: the other member has read up to this message. */
  readByOther: boolean;
  /** Other participants who have read up to this message (group read count). */
  readCount: number;
  /** Pinned to the top of the thread (messages unit migration). */
  pinned: boolean;
  /** Quoted original when this message is a reply; null otherwise or
   *  when the original was deleted. */
  replyTo: QuotedMessage | null;
};

export type ChatResult = {
  messages: ChatMessage[];
  available: boolean;
};

/**
 * My conversation list, newest activity first. Unread counts compare
 * message timestamps with my participant last_read_at; last-message
 * previews come from the newest message of each conversation.
 */
export async function listConversations(): Promise<ConversationsResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { conversations: [], available: false };
  const me = await myUserId();
  if (!me) return { conversations: [], available: false };
  try {
    const { data: mine, error: mineError } = await supabase
      .from('conversation_participants')
      .select('conversation_id,last_read_at')
      .eq('user_id', me);
    if (mineError) throw mineError;
    const myRows = mine ?? [];
    if (myRows.length === 0) return { conversations: [], available: true };
    const ids = myRows.map((row: any) => row.conversation_id as string);
    const myReadAt = new Map<string, string | null>(
      myRows.map((row: any) => [row.conversation_id, row.last_read_at]),
    );

    const [conversations, participants, messages, blockedIds] = await Promise.all([
      supabase.from('conversations')
        .select('id,kind,community_id,last_message_at,created_at,communities(name)')
        .in('id', ids),
      supabase.from('conversation_participants')
        .select('conversation_id,user_id')
        .in('conversation_id', ids),
      supabase.from('messages')
        .select('id,conversation_id,sender_id,body,created_at')
        .in('conversation_id', ids)
        .order('created_at', { ascending: false })
        .limit(500),
      listBlockedIds(),
    ]);
    if (conversations.error) throw conversations.error;
    if (participants.error) throw participants.error;
    if (messages.error) throw messages.error;

    const participantRows = participants.data ?? [];
    const otherIds = [...new Set(
      participantRows
        .map((row: any) => row.user_id as string)
        .filter((id: string) => id !== me),
    )];
    const profiles = new Map<string, any>();
    if (otherIds.length > 0) {
      const { data } = await supabase
        .from('profiles')
        .select('id,username,display_name,avatar_path')
        .in('id', otherIds);
      (data ?? []).forEach((row: any) => profiles.set(row.id, row));
    }

    const lastByConversation = new Map<string, any>();
    const unreadByConversation = new Map<string, number>();
    for (const row of messages.data ?? []) {
      if (!lastByConversation.has(row.conversation_id)) {
        lastByConversation.set(row.conversation_id, row);
      }
      const readAt = myReadAt.get(row.conversation_id);
      if (row.sender_id !== me && (!readAt || row.created_at > readAt)) {
        unreadByConversation.set(
          row.conversation_id,
          (unreadByConversation.get(row.conversation_id) ?? 0) + 1,
        );
      }
    }

    const summaries = await Promise.all(
      (conversations.data ?? []).map(async (row: any): Promise<ConversationSummary> => {
        const members = participantRows.filter(
          (p: any) => p.conversation_id === row.id,
        );
        const other = members.find((p: any) => p.user_id !== me);
        const otherProfile = other ? profiles.get(other.user_id) : null;
        const community = Array.isArray(row.communities)
          ? row.communities[0] : row.communities;
        const last = lastByConversation.get(row.id);
        return {
          id: row.id,
          kind: row.kind as ConversationKind,
          communityId: row.community_id ?? null,
          title: row.kind === 'community'
            ? (community?.name || '')
            : (otherProfile?.display_name || otherProfile?.username || ''),
          username: row.kind === 'direct' ? (otherProfile?.username ?? '') : '',
          otherUserId: row.kind === 'direct' ? (other?.user_id ?? null) : null,
          avatarUrl: row.kind === 'direct'
            ? await avatarUrl(otherProfile?.avatar_path)
            : null,
          memberCount: members.length,
          lastMessage: last?.body ?? '',
          lastMessageAt: last?.created_at ?? row.last_message_at ?? null,
          lastMessageMine: !!last && last.sender_id === me,
          unreadCount: unreadByConversation.get(row.id) ?? 0,
          blockedByMe: !!other && blockedIds.has(other.user_id),
        };
      }),
    );
    summaries.sort((a, b) => (
      (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? '')
    ));
    return { conversations: summaries, available: true };
  } catch (error) {
    if (isSocialUnavailable(error)) return { conversations: [], available: false };
    throw error;
  }
}

/** Total unread messages across my conversations (header badge). */
export async function getUnreadMessageCount(): Promise<number> {
  try {
    const { conversations } = await listConversations();
    return conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  } catch {
    return 0;
  }
}

/** Start or reopen the 1:1 conversation with a member. */
export async function startDirectConversation(otherUserId: string): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase.rpc('get_or_create_direct_conversation', {
    other_user: otherUserId,
  });
  if (error) {
    if (isSocialUnavailable(error)) throw new Error('social-unavailable');
    if (/blocked/.test(error.message)) throw new Error('blocked');
    throw error;
  }
  return data as string;
}

/** Open the group conversation of a community I belong to. */
export async function startCommunityConversation(communityId: string): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase.rpc('get_or_create_community_conversation', {
    target_community: communityId,
  });
  if (error) {
    if (isSocialUnavailable(error)) throw new Error('social-unavailable');
    if (/not a community member/.test(error.message)) throw new Error('not-member');
    throw error;
  }
  return data as string;
}

/** Messages of one conversation, oldest first, with read receipts.
 *  Pinned/reply fields come from the messages-unit migration; before
 *  it is applied the query falls back to the core columns so the
 *  thread still opens (search and read receipts keep working). */
export async function getMessages(conversationId: string): Promise<ChatResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { messages: [], available: false };
  const me = await myUserId();
  try {
    const participantsPromise = supabase.from('conversation_participants')
      .select('user_id,last_read_at')
      .eq('conversation_id', conversationId);
    let rows: any[] | null = null;
    const rich = await supabase.from('messages')
      .select('id,sender_id,body,created_at,pinned_at,reply_to_id,profiles!messages_sender_id_fkey(username,display_name)')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .limit(200);
    if (!rich.error) {
      rows = rich.data ?? [];
    } else if (isSocialUnavailable(rich.error)) {
      const base = await supabase.from('messages')
        .select('id,sender_id,body,created_at,profiles!messages_sender_id_fkey(username,display_name)')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
        .limit(200);
      if (base.error) throw base.error;
      rows = base.data ?? [];
    } else {
      throw rich.error;
    }
    const participants = await participantsPromise;
    const participantRows = (participants.data ?? []).map((row: any) => ({
      userId: row.user_id as string,
      lastReadAt: row.last_read_at as string | null,
    }));
    const byId = new Map<string, any>((rows ?? []).map((row: any) => [row.id, row]));
    const senderNameOf = (row: any): string => {
      const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      return profile?.display_name || profile?.username || '';
    };
    return {
      available: true,
      messages: (rows ?? []).map((row: any): ChatMessage => {
        const mine = row.sender_id === me;
        const readCount = countReadBy(row.created_at, participantRows, me);
        const quoted = row.reply_to_id ? byId.get(row.reply_to_id) : null;
        return {
          id: row.id,
          senderId: row.sender_id,
          senderName: senderNameOf(row),
          body: row.body ?? '',
          createdAt: row.created_at,
          mine,
          readByOther: mine && readCount > 0,
          readCount,
          pinned: !!row.pinned_at,
          replyTo: quoted ? {
            id: quoted.id,
            senderName: senderNameOf(quoted),
            body: quoted.body ?? '',
          } : null,
        };
      }),
    };
  } catch (error) {
    if (isSocialUnavailable(error)) return { messages: [], available: false };
    throw error;
  }
}

export async function sendMessage(
  conversationId: string, body: string, replyToId?: string | null,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const me = await requireUserId();
  const { error } = await supabase.from('messages').insert({
    conversation_id: conversationId,
    sender_id: me,
    body: body.trim().slice(0, 2000),
    ...(replyToId ? { reply_to_id: replyToId } : {}),
  });
  if (error) {
    // A quote needs the messages-unit column; never silently drop it
    // and send a context-free message instead.
    if (replyToId && isSocialUnavailable(error)) throw new Error('reply-unavailable');
    if (isSocialUnavailable(error)) throw new Error('social-unavailable');
    if (/rate limit/.test(error.message)) throw new Error('rate-limited');
    if (/suspended/.test(error.message)) throw new Error('suspended');
    // RLS refusal here means a block, a lost membership, or leaving.
    if (error.code === '42501') throw new Error('cannot-send');
    throw error;
  }
}

/** Mark a conversation read up to now (read receipt for the other side). */
export async function markConversationRead(conversationId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const me = await myUserId();
  if (!me) return;
  await supabase.from('conversation_participants')
    .update({ last_read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId)
    .eq('user_id', me);
}

export async function deleteMessage(messageId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('messages').delete().eq('id', messageId).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('cannot-delete');
}

/** Leave a conversation: my participant row goes, the thread stays. */
export async function leaveConversation(conversationId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const me = await requireUserId();
  const { error } = await supabase.from('conversation_participants')
    .delete()
    .eq('conversation_id', conversationId)
    .eq('user_id', me);
  if (error) throw error;
}

/** Pin or unpin a message. Direct: either participant. Group chat:
 *  host/moderators only (guard trigger). Before the messages-unit
 *  migration this throws 'pin-unavailable' instead of pretending. */
export async function setMessagePinned(messageId: string, pinned: boolean): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase.from('messages')
    .update({ pinned_at: pinned ? new Date().toISOString() : null })
    .eq('id', messageId)
    .select('id');
  if (error) {
    if (isSocialUnavailable(error)) throw new Error('pin-unavailable');
    throw error;
  }
  if (!data || data.length === 0) throw new Error('pin-unavailable');
}

export type GroupChatAnnouncement = {
  announcement: string | null;
  /** I am host/moderator of the group, so I may set/clear it. */
  canManage: boolean;
  /** False until the messages-unit migration is applied. */
  available: boolean;
};

/** Group-chat announcement + whether I may manage it. */
export async function getGroupChatAnnouncement(
  conversation: ConversationSummary,
): Promise<GroupChatAnnouncement> {
  const supabase = getSupabaseClient();
  if (!supabase || conversation.kind !== 'community' || !conversation.communityId) {
    return { announcement: null, canManage: false, available: false };
  }
  const me = await myUserId();
  const [row, membership] = await Promise.all([
    supabase.from('conversations')
      .select('announcement')
      .eq('id', conversation.id)
      .maybeSingle(),
    me ? supabase.from('community_members')
      .select('role,status')
      .eq('community_id', conversation.communityId)
      .eq('user_id', me)
      .maybeSingle() : Promise.resolve({ data: null, error: null }),
  ]);
  if (row.error) {
    if (isSocialUnavailable(row.error)) {
      return { announcement: null, canManage: false, available: false };
    }
    throw row.error;
  }
  const role = (membership as any)?.data?.role;
  const status = (membership as any)?.data?.status;
  return {
    announcement: (row.data as any)?.announcement ?? null,
    canManage: status === 'active' && (role === 'host' || role === 'moderator'),
    available: true,
  };
}

/** Set or clear the group-chat announcement (managers only, guard-enforced). */
export async function setGroupChatAnnouncement(
  conversationId: string, announcement: string | null,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const trimmed = announcement?.trim().slice(0, 500) || null;
  const { data, error } = await supabase.from('conversations')
    .update({ announcement: trimmed })
    .eq('id', conversationId)
    .select('id');
  if (error) {
    if (isSocialUnavailable(error)) throw new Error('announcement-unavailable');
    throw error;
  }
  if (!data || data.length === 0) throw new Error('announcement-unavailable');
}

export type MessageSearchHit = {
  messageId: string;
  conversationId: string;
  body: string;
  createdAt: string;
};

/**
 * Search message bodies across my conversations (RLS scopes rows to
 * conversations I participate in). Used by the conversation-list
 * search so a hit can open its thread. Query text is never stored.
 */
export async function searchMyMessages(query: string): Promise<MessageSearchHit[]> {
  const supabase = getSupabaseClient();
  const trimmed = query.trim();
  if (!supabase || trimmed.length < 2) return [];
  const escaped = trimmed.replace(/[%_\\]/g, '\\$&');
  const { data, error } = await supabase.from('messages')
    .select('id,conversation_id,body,created_at')
    .ilike('body', `%${escaped}%`)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) {
    if (isSocialUnavailable(error)) return [];
    throw error;
  }
  return (data ?? []).map((row: any): MessageSearchHit => ({
    messageId: row.id,
    conversationId: row.conversation_id,
    body: row.body ?? '',
    createdAt: row.created_at,
  }));
}

// ------------------------------------------------------------ invites/referral

const INVITE_STORAGE_KEY = 'moa.pendingInvite';

export type PendingInvite = { code: string; communityId: string | null };

/** Invite link for the current app URL: ?invite=CODE[&community=ID]. */
export function buildInviteLink(
  baseUrl: string, code: string, communityId?: string | null,
): string {
  const url = new URL(baseUrl);
  url.searchParams.set('invite', code);
  if (communityId) url.searchParams.set('community', communityId);
  else url.searchParams.delete('community');
  url.hash = '';
  return url.toString();
}

/** Parse an invite out of a URL search string; null when absent/invalid. */
export function parseInviteParams(search: string): PendingInvite | null {
  const params = new URLSearchParams(search);
  const code = (params.get('invite') ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9]{6,12}$/.test(code)) return null;
  const community = (params.get('community') ?? '').trim();
  const communityId = /^[0-9a-f-]{36}$/i.test(community) ? community : null;
  return { code, communityId };
}

/**
 * Capture ?invite= from the landing URL into local storage so it
 * survives signup + email confirmation, then strip it from the address
 * bar. Called once on app start; safe to call again.
 */
export function captureInviteFromUrl(): void {
  try {
    const invite = parseInviteParams(window.location.search);
    if (!invite) return;
    window.localStorage.setItem(INVITE_STORAGE_KEY, JSON.stringify(invite));
    const url = new URL(window.location.href);
    url.searchParams.delete('invite');
    url.searchParams.delete('community');
    window.history.replaceState(null, '', url.toString());
  } catch {
    // Storage/history may be unavailable (private mode); the invite is
    // a nice-to-have, never a blocker for signing in.
  }
}

export function pendingInvite(): PendingInvite | null {
  try {
    const raw = window.localStorage.getItem(INVITE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingInvite;
    return typeof parsed.code === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

function clearPendingInvite(): void {
  try {
    window.localStorage.removeItem(INVITE_STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}

export type ClaimInviteResult = {
  claimed: boolean;
  /** Community from the invite link, when joining was possible. */
  joinedCommunityId: string | null;
  joinStatus: 'active' | 'pending' | null;
};

/**
 * After sign-in: record the referral for a captured invite code and,
 * when the link pointed at a community, join it under its existing
 * join policy (open -> active, approval -> pending). The saved code is
 * cleared either way once the claim RPC has answered; before the
 * migration is applied it is kept for a later sign-in.
 */
export async function claimPendingInvite(): Promise<ClaimInviteResult> {
  const none: ClaimInviteResult = { claimed: false, joinedCommunityId: null, joinStatus: null };
  const invite = pendingInvite();
  const supabase = getSupabaseClient();
  if (!invite || !supabase) return none;
  const me = await myUserId();
  if (!me) return none;
  const { data, error } = await supabase.rpc('claim_referral', {
    invite_code: invite.code,
    invite_community: invite.communityId,
  });
  if (error) {
    if (isSocialUnavailable(error)) return none; // keep for later
    clearPendingInvite();
    return none;
  }
  clearPendingInvite();
  const result: ClaimInviteResult = {
    claimed: data === true, joinedCommunityId: null, joinStatus: null,
  };
  if (!invite.communityId) return result;
  try {
    const { data: community } = await supabase
      .from('communities')
      .select('id,join_policy,status')
      .eq('id', invite.communityId)
      .maybeSingle();
    if (!community || community.status !== 'active') return result;
    const status = community.join_policy === 'approval' ? 'pending' : 'active';
    const { error: joinError } = await supabase.from('community_members').insert({
      community_id: invite.communityId, user_id: me, role: 'member', status,
    });
    // Already a member (23505) is the desired end state too.
    if (!joinError || joinError.code === '23505') {
      result.joinedCommunityId = invite.communityId;
      result.joinStatus = status;
    }
  } catch {
    // Referral is recorded; joining can still happen from Meetups.
  }
  return result;
}

export type RecentInvite = {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  joinedAt: string;
  /** True when they joined through a meetup/group invite link. */
  viaCommunity: boolean;
};

export type MyInvite = {
  code: string | null;
  link: string | null;
  invitedCount: number | null;
  available: boolean;
  /** Invite unit: totals/windows/link-kind from my referral rows.
   *  Null when the rows could not be read (never a fake zero). */
  history: InviteHistorySummary | null;
  /** Invite unit: latest friends who joined through my link. Only I
   *  can read these rows ("referrals involved read" RLS). */
  recent: RecentInvite[];
  /** True when history covers only the latest 1,000 joins. */
  historyTruncated: boolean;
};

const MY_INVITE_UNAVAILABLE: MyInvite = {
  code: null, link: null, invitedCount: null, available: false,
  history: null, recent: [], historyTruncated: false,
};

/** My invite code + link + who joined through it, and when. */
export async function getMyInvite(): Promise<MyInvite> {
  const supabase = getSupabaseClient();
  if (!supabase) return MY_INVITE_UNAVAILABLE;
  try {
    const me = await requireUserId();
    const { data: code, error } = await supabase.rpc('ensure_my_invite_code');
    if (error) throw error;
    const base = `${window.location.origin}${window.location.pathname}`;
    const link = buildInviteLink(base, code as string);
    const HISTORY_CAP = 1000;
    const { data: rows, error: rowsError } = await supabase
      .from('referrals')
      .select('referred_id,community_id,created_at')
      .eq('referrer_id', me)
      .order('created_at', { ascending: false })
      .limit(HISTORY_CAP);
    if (rowsError || !rows) {
      // The link itself works; only the history is unreadable.
      return {
        code: code as string, link, invitedCount: null, available: true,
        history: null, recent: [], historyTruncated: false,
      };
    }
    const inviteRows = (rows as any[]).map((row) => ({
      referredId: row.referred_id as string,
      communityId: (row.community_id ?? null) as string | null,
      createdAt: row.created_at as string,
    }));
    const recentRows = recentInviteRows(inviteRows, 5);
    let recent: RecentInvite[] = recentRows.map((row) => ({
      userId: row.referredId, displayName: '', username: '',
      avatarUrl: null, joinedAt: row.createdAt,
      viaCommunity: Boolean(row.communityId),
    }));
    if (recentRows.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id,username,display_name,avatar_path')
        .in('id', recentRows.map((row) => row.referredId));
      const byId = new Map(
        ((profiles ?? []) as any[]).map((row) => [row.id as string, row]),
      );
      recent = await Promise.all(recent.map(async (entry) => {
        const profile = byId.get(entry.userId);
        return {
          ...entry,
          displayName: profile?.display_name ?? '',
          username: profile?.username ?? '',
          avatarUrl: await avatarUrl(profile?.avatar_path),
        };
      }));
    }
    return {
      code: code as string,
      link,
      invitedCount: inviteRows.length,
      available: true,
      history: summarizeInviteHistory(inviteRows),
      recent,
      historyTruncated: inviteRows.length >= HISTORY_CAP,
    };
  } catch (error) {
    if (isSocialUnavailable(error)) return MY_INVITE_UNAVAILABLE;
    throw error;
  }
}

/**
 * Invite link carrying my referral code. With a community id the
 * invitee also joins that community under its join policy after
 * signup (meetup/group invites); without one it is the plain friend
 * link (challenge invites share their details in the copy, since
 * referrals has no challenge column to auto-join through).
 */
export async function getInviteLink(
  communityId?: string | null,
): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data: code, error } = await supabase.rpc('ensure_my_invite_code');
  if (error) {
    if (isSocialUnavailable(error)) throw new Error('social-unavailable');
    throw error;
  }
  const base = `${window.location.origin}${window.location.pathname}`;
  return buildInviteLink(base, code as string, communityId);
}

/** Invite link into a specific community, carrying my referral code. */
export async function getCommunityInviteLink(communityId: string): Promise<string> {
  return getInviteLink(communityId);
}

/**
 * Share a link through the OS share sheet when available, else copy it.
 * Returns how it was shared; dismissing the sheet returns 'dismissed'.
 */
export async function shareLink(input: {
  title: string; text: string; url: string;
}): Promise<'shared' | 'copied' | 'dismissed'> {
  if (navigator.share) {
    try {
      await navigator.share(input);
      return 'shared';
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return 'dismissed';
      // Fall through to copy.
    }
  }
  await navigator.clipboard.writeText(input.url);
  return 'copied';
}

// --------------------------------------------------------------- achievements

export type AchievementId =
  | 'first-post' | 'storyteller' | 'connector' | 'community-member'
  | 'meetup-regular' | 'challenge-finisher' | 'inviter';

export type AchievementStats = {
  posts: number;
  followers: number;
  communities: number;
  meetupsGoing: number;
  /** Null when unknown (another member's badges are not derived). */
  challengeBadges: number | null;
  /** Null when unknown (another member's referrals are not public). */
  invited: number | null;
};

export type Achievement = {
  id: AchievementId;
  earned: boolean;
  current: number;
  target: number;
};

const ACHIEVEMENT_RULES: {
  id: AchievementId; target: number;
  value: (stats: AchievementStats) => number | null;
}[] = [
  { id: 'first-post', target: 1, value: (s) => s.posts },
  { id: 'storyteller', target: 10, value: (s) => s.posts },
  { id: 'connector', target: 10, value: (s) => s.followers },
  { id: 'community-member', target: 1, value: (s) => s.communities },
  { id: 'meetup-regular', target: 3, value: (s) => s.meetupsGoing },
  { id: 'challenge-finisher', target: 1, value: (s) => s.challengeBadges },
  { id: 'inviter', target: 1, value: (s) => s.invited },
];

/**
 * Rule-based achievements over real activity counts. Rules whose input
 * is unknown (null) are omitted rather than shown as unearned.
 */
export function evaluateAchievements(stats: AchievementStats): Achievement[] {
  return ACHIEVEMENT_RULES.flatMap((rule) => {
    const current = rule.value(stats);
    if (current === null) return [];
    return [{
      id: rule.id,
      earned: current >= rule.target,
      current: Math.min(current, rule.target),
      target: rule.target,
    }];
  });
}

/**
 * Achievement stats for a member from existing tables. Counts respect
 * RLS, so another member's numbers only cover what I may see; referral
 * counts are only read for myself.
 */
export async function getAchievements(userId: string): Promise<Achievement[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const me = await myUserId();
  async function count(
    table: string, apply: (q: any) => any,
  ): Promise<number> {
    const { count: value, error } = await apply(
      supabase!.from(table).select('*', { count: 'exact', head: true }),
    );
    return error ? 0 : value ?? 0;
  }
  const [posts, followers, communities, meetupsGoing, invited, badges] =
    await Promise.all([
      count('posts', (q) => q.eq('user_id', userId)),
      count('follows', (q) => q.eq('followed_id', userId).eq('status', 'active')),
      count('community_members', (q) => q.eq('user_id', userId).eq('status', 'active')),
      count('event_rsvps', (q) => q.eq('user_id', userId).eq('status', 'going')),
      me === userId
        ? count('referrals', (q) => q.eq('referrer_id', userId))
        : Promise.resolve(null),
      me === userId
        ? getMyChallengeBadges().then((list) => list.length).catch(() => 0)
        : Promise.resolve(null),
    ]);
  return evaluateAchievements({
    posts, followers, communities, meetupsGoing,
    challengeBadges: badges, invited,
  });
}

// ------------------------------------------------------------- recommendations

export type RecommendedMember = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  city: string;
  sharedInterests: string[];
  sameCity: boolean;
  primaryInterest: string | null;
};

export type RecommendedCommunity = {
  id: string;
  name: string;
  topic: string;
  description: string;
  coverUrl: string | null;
};

export type Recommendations = {
  members: RecommendedMember[];
  communities: RecommendedCommunity[];
  /** False when I have no interests yet, so there is nothing to match. */
  hasInterests: boolean;
};

/** Rank candidate members by shared interests, then same city. Pure. */
export function rankRecommendedMembers<T extends {
  interests: string[]; city: string;
}>(
  candidates: T[], myInterests: string[], myCity: string, limit = 6,
): (T & { sharedInterests: string[]; sameCity: boolean })[] {
  const mine = new Set(myInterests);
  return candidates
    .map((candidate) => ({
      ...candidate,
      sharedInterests: candidate.interests.filter((t) => mine.has(t)),
      sameCity: !!myCity && candidate.city.trim() !== ''
        && candidate.city.trim().toLowerCase() === myCity.trim().toLowerCase(),
    }))
    .filter((candidate) => candidate.sharedInterests.length > 0)
    .sort((a, b) => (
      b.sharedInterests.length - a.sharedInterests.length
      || Number(b.sameCity) - Number(a.sameCity)
    ))
    .slice(0, limit);
}

/**
 * Rule-based recommendations: public members who share my declared
 * interests (excluding people I follow or blocked) and public
 * communities in my interest topics that I have not joined. No
 * behaviour tracking, no model — the UI labels it as interest-based.
 */
export async function getRecommendations(): Promise<Recommendations> {
  const supabase = getSupabaseClient();
  if (!supabase) return { members: [], communities: [], hasInterests: false };
  const me = await requireUserId();
  const { data: myProfile } = await supabase
    .from('profiles')
    .select('interests,city')
    .eq('id', me)
    .maybeSingle();
  const myInterests: string[] = Array.isArray(myProfile?.interests)
    ? myProfile.interests : [];
  if (myInterests.length === 0) {
    return { members: [], communities: [], hasInterests: false };
  }
  const myCity: string = myProfile?.city ?? '';

  const [profiles, follows, blockedIds, communities, memberships] = await Promise.all([
    (async () => {
      // primary_interest arrives with the profile migration;
      // fall back without it so reasons still work before then.
      let query = await supabase.from('profiles')
        .select('id,username,display_name,avatar_path,city,interests,primary_interest')
        .eq('visibility', 'public')
        .neq('id', me)
        .overlaps('interests', myInterests)
        .limit(50);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,username,display_name,avatar_path,city,interests')
          .eq('visibility', 'public')
          .neq('id', me)
          .overlaps('interests', myInterests)
          .limit(50) as typeof query;
      }
      return query;
    })(),
    supabase.from('follows').select('followed_id').eq('follower_id', me),
    listBlockedIds(),
    supabase.from('communities')
      .select('id,name,topic,description,cover_path')
      .eq('visibility', 'public')
      .eq('status', 'active')
      .in('topic', myInterests)
      .limit(20),
    supabase.from('community_members')
      .select('community_id')
      .eq('user_id', me),
  ]);
  const followingIds = new Set(
    (follows.data ?? []).map((row: any) => row.followed_id as string),
  );
  const joinedIds = new Set(
    (memberships.data ?? []).map((row: any) => row.community_id as string),
  );

  const candidates = (profiles.data ?? [])
    .filter((row: any) => !followingIds.has(row.id) && !blockedIds.has(row.id))
    .map((row: any) => ({
      id: row.id as string,
      username: row.username ?? '',
      displayName: row.display_name || row.username || '',
      avatarPath: row.avatar_path as string | null,
      city: row.city ?? '',
      interests: Array.isArray(row.interests) ? row.interests : [],
      primaryInterest: row.primary_interest ?? null,
    }));
  const ranked = rankRecommendedMembers(dedupeById(candidates), myInterests, myCity);
  const members = await Promise.all(ranked.map(async (row): Promise<RecommendedMember> => ({
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    avatarUrl: await avatarUrl(row.avatarPath),
    city: row.city,
    sharedInterests: row.sharedInterests,
    sameCity: row.sameCity,
    primaryInterest: row.primaryInterest,
  })));

  const recommendedCommunities = await Promise.all(
    dedupeById((communities.data ?? []) as { id: string }[])
      .filter((row: any) => !joinedIds.has(row.id))
      .slice(0, 6)
      .map(async (row: any): Promise<RecommendedCommunity> => ({
        id: row.id,
        name: row.name ?? '',
        topic: row.topic ?? '',
        description: row.description ?? '',
        coverUrl: await avatarUrl(row.cover_path),
      })),
  );
  return { members, communities: recommendedCommunities, hasInterests: true };
}
