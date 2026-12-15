import { getSupabaseClient } from '../../lib/supabase/client';
import {
  GROUP_SEEN_KEY, countNewGroupPosts, initializeGroupSeen,
  markGroupSeen, parseGroupSeen, serializeGroupSeen,
  type GroupSeenMap,
} from './batch6Tools';

/**
 * Batch unit 6 data layer: group new-post counts from board rows
 * RLS already lets me read, against this device's last-seen map.
 * No migration; any failure returns no badges instead of fake
 * counts, and last-seen times never leave the device.
 */

function readSeen(): GroupSeenMap {
  try {
    return parseGroupSeen(localStorage.getItem(GROUP_SEEN_KEY));
  } catch {
    return {};
  }
}

function writeSeen(map: GroupSeenMap): void {
  try {
    localStorage.setItem(GROUP_SEEN_KEY, serializeGroupSeen(map));
  } catch { /* device storage unavailable; badges just reset */ }
}

/** Opening a group clears its new-post badge on this device. */
export function markGroupOpened(groupId: string): void {
  writeSeen(markGroupSeen(readSeen(), groupId));
}

/**
 * New-post counts for my groups. Groups seen for the first time
 * get a baseline of now (no badge for their history); posts by
 * other members after the baseline badge until opened.
 */
export async function getGroupNewPostCounts(
  groupIds: string[],
): Promise<Record<string, number>> {
  const supabase = getSupabaseClient();
  if (!supabase || groupIds.length === 0) return {};
  const seen = initializeGroupSeen(readSeen(), groupIds);
  writeSeen(seen);
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  const since = new Date(Date.now() - 30 * 24 * 3600_000).toISOString();
  const { data, error } = await supabase
    .from('community_posts')
    .select('community_id,user_id,created_at')
    .in('community_id', groupIds)
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error || !data) return {};
  return countNewGroupPosts({
    rows: (data as any[]).map((row) => ({
      communityId: row.community_id,
      authorId: row.user_id ?? null,
      createdAt: row.created_at,
    })),
    seen,
    myId,
    groupIds,
  });
}
