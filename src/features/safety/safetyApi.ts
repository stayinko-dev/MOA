import { getSupabaseClient } from '../../lib/supabase/client';
import { assertWithinRateLimit, guardErrorCode } from './contentGuard';

export type ReportTargetType =
  | 'post' | 'comment' | 'profile' | 'community' | 'challenge' | 'challenge_checkin'
  | 'challenge_checkin_comment' | 'message';

export const REPORT_REASONS = [
  'spam', 'harassment', 'hate', 'sexual', 'violence', 'scam', 'other',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

async function requireUserId(): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error('not-signed-in');
  return user.id;
}

/**
 * Submit a report. reports columns: reporter_id, target_type, target_id,
 * reason (2-1000 chars), content_snapshot jsonb, status default 'open'.
 * RLS: "report as self" (auth.uid() = reporter_id). The selected category
 * and free-text detail are combined into the single reason column.
 */
export async function submitReport(input: {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  detail: string;
  snapshot: Record<string, unknown>;
}): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const reporterId = await requireUserId();
  assertWithinRateLimit('report');
  // One open report per target (also enforced by a DB trigger): a second
  // report of the same content adds noise, not signal.
  const { data: existing } = await supabase
    .from('reports').select('id')
    .eq('reporter_id', reporterId)
    .eq('target_type', input.targetType)
    .eq('target_id', input.targetId)
    .in('status', ['open', 'reviewing'])
    .limit(1);
  if (existing && existing.length > 0) throw new Error('duplicate-report');
  const detail = input.detail.trim().slice(0, 900);
  const reason = detail ? `${input.reason}: ${detail}` : input.reason;
  const { error } = await supabase.from('reports').insert({
    reporter_id: reporterId,
    target_type: input.targetType,
    target_id: input.targetId,
    reason,
    content_snapshot: input.snapshot,
  });
  if (error) {
    const code = guardErrorCode(error);
    throw code ? new Error(code) : error;
  }
}

/**
 * Block a member. RLS: "blocks private to blocker" (auth.uid() = blocker_id).
 *
 * Also removes my follow of them, so unblocking later does not silently
 * restore the relationship. The reverse row (them following me) cannot be
 * deleted from the client: "unfollow as self" only allows the follower to
 * delete. It is inert while blocked, because "profiles read" and
 * "posts visible" hide both members from each other either way.
 */
export async function blockMember(blockedId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const blockerId = await requireUserId();
  if (blockerId === blockedId) throw new Error('cannot-block-self');
  const { error } = await supabase
    .from('blocks')
    .insert({ blocker_id: blockerId, blocked_id: blockedId });
  // Already blocked is the desired end state.
  if (error && error.code !== '23505') throw error;
  // Best effort: a failed cleanup must not undo the block itself.
  await supabase
    .from('follows')
    .delete()
    .eq('follower_id', blockerId)
    .eq('followed_id', blockedId);
}

export async function unblockMember(blockedId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const blockerId = await requireUserId();
  const { error } = await supabase
    .from('blocks')
    .delete()
    .eq('blocker_id', blockerId)
    .eq('blocked_id', blockedId);
  if (error) throw error;
}

export type BlockedMember = {
  id: string;
  displayName: string;
  username: string;
  blockedAt: string;
};

/**
 * Members I blocked. The profile join may return null: the "profiles read"
 * policy hides profiles involved in a block, so fall back to a plain label.
 */
export async function listBlockedMembers(): Promise<BlockedMember[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const blockerId = await requireUserId();
  const { data, error } = await supabase
    .from('blocks')
    .select('blocked_id,created_at,profiles!blocks_blocked_id_fkey(username,display_name)')
    .eq('blocker_id', blockerId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row: any): BlockedMember => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.blocked_id,
      displayName: profile?.display_name || profile?.username || '',
      username: profile?.username || '',
      blockedAt: row.created_at,
    };
  });
}

export type MyReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

export type MyReport = {
  id: string;
  targetType: ReportTargetType;
  /** Raw "category: detail" reason column; parse with parseReportReason. */
  reason: string;
  status: MyReportStatus;
  createdAt: string;
};

/**
 * Reports I filed, newest first. RLS: "reporter read own" already
 * allows this, so no migration is needed. target_id and the content
 * snapshot are deliberately not selected: the history shows what kind
 * of thing I reported and where it stands, never who it was about.
 */
export async function listMyReports(): Promise<MyReport[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const reporterId = await requireUserId();
  const { data, error } = await supabase
    .from('reports')
    .select('id,target_type,reason,status,created_at')
    .eq('reporter_id', reporterId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []).map((row: any): MyReport => ({
    id: row.id,
    targetType: row.target_type as ReportTargetType,
    reason: row.reason ?? '',
    status: row.status as MyReportStatus,
    createdAt: row.created_at,
  }));
}

/** Ids I blocked, for hiding their comments client-side. */
export async function listBlockedIds(): Promise<Set<string>> {
  const supabase = getSupabaseClient();
  if (!supabase) return new Set();
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id;
  if (!myId) return new Set();
  const { data, error } = await supabase
    .from('blocks')
    .select('blocked_id')
    .eq('blocker_id', myId);
  if (error) return new Set();
  return new Set((data ?? []).map((row: any) => row.blocked_id as string));
}
