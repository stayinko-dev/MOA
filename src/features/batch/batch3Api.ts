import { getSupabaseClient } from '../../lib/supabase/client';
import {
  buildGroupActivitySignals, sortReviewCollection,
  type GroupActivitySignal, type ReviewCollectionItem,
} from './batch3Tools';

/**
 * Batch unit 3 data layer. The review collection reads existing
 * event_reviews rows (mine, plus reviews on meetups I hosted) and
 * group activity reads board rows RLS already lets me see. No
 * migration: before the meetups migration lands, reviews report
 * available=false and the panel shows a calm note, same pattern
 * as the meetup detail reviews.
 */

export type ReviewCollectionResult = {
  available: boolean;
  written: ReviewCollectionItem[];
  received: ReviewCollectionItem[];
};

const one = (value: any) => (Array.isArray(value) ? value[0] : value);

function mapReviewRow(row: any): ReviewCollectionItem {
  const event = one(row.community_events);
  const profile = one(row.profiles);
  return {
    id: row.id,
    eventId: row.event_id,
    eventTitle: event?.title ?? '',
    eventStartsAt: event?.starts_at ?? '',
    rating: row.rating,
    body: row.body ?? '',
    createdAt: row.created_at ?? '',
    authorName: profile?.display_name || profile?.username || '',
    authorUsername: profile?.username ?? '',
  };
}

const REVIEW_SELECT = 'id,event_id,rating,body,created_at,'
  + 'community_events(title,starts_at),profiles(username,display_name)';

/**
 * Reviews I wrote and reviews received on meetups I hosted
 * (other members' reviews only; my own review of my own meetup
 * stays in the written list, not double-counted as received).
 */
export async function getMyReviewCollection(): Promise<ReviewCollectionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { available: false, written: [], received: [] };
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  if (!myId) return { available: true, written: [], received: [] };

  const writtenQuery = supabase
    .from('event_reviews')
    .select(REVIEW_SELECT)
    .eq('user_id', myId)
    .order('created_at', { ascending: false })
    .limit(100);
  const hostedQuery = supabase
    .from('community_events')
    .select('id')
    .eq('created_by', myId)
    .limit(200);
  const [written, hosted] = await Promise.all([writtenQuery, hostedQuery]);
  if (written.error) return { available: false, written: [], received: [] };

  let received: ReviewCollectionItem[] = [];
  const hostedIds = hosted.error || !hosted.data
    ? []
    : (hosted.data as any[]).map((row) => row.id);
  if (hostedIds.length > 0) {
    const { data, error } = await supabase
      .from('event_reviews')
      .select(REVIEW_SELECT)
      .in('event_id', hostedIds)
      .neq('user_id', myId)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) return { available: false, written: [], received: [] };
    received = (data ?? []).map(mapReviewRow);
  }

  return {
    available: true,
    written: sortReviewCollection((written.data ?? []).map(mapReviewRow)),
    received: sortReviewCollection(received),
  };
}

/**
 * Fresh-post signals per group from board rows I can read. Board
 * posts are member-readable, so unjoined groups simply have no
 * signal; the UI only ever badges a group when a real row was
 * seen, never the reverse.
 */
export async function getGroupActivitySignals(
  groupIds: string[],
): Promise<Record<string, GroupActivitySignal>> {
  const supabase = getSupabaseClient();
  if (!supabase || groupIds.length === 0) return {};
  const since = new Date(Date.now() - 30 * 24 * 3600_000).toISOString();
  const { data, error } = await supabase
    .from('community_posts')
    .select('community_id,created_at')
    .in('community_id', groupIds)
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error || !data) return {};
  return buildGroupActivitySignals((data as any[]).map((row) => ({
    communityId: row.community_id,
    createdAt: row.created_at,
  })));
}
