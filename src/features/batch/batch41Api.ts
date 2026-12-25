import { getSupabaseClient } from '../../lib/supabase/client';
import { getMyFollowingIds } from '../follow/followApi';
import { listBlockedIds } from '../safety/safetyApi';
import {
  NEW_MEMBER_WINDOW_DAYS, rankNewMembers, type NewMemberPick,
} from './batch41Tools';

export type NewMemberWelcome = {
  members: NewMemberPick[];
  followingIds: Set<string>;
};

/**
 * Batch unit 41: public members who joined in the last
 * 14 days, ranked for the home greeting card. Reads the
 * same profile columns member search already exposes;
 * private/followers-only profiles and blocked members
 * never reach the card.
 */
export async function getNewMemberWelcome(): Promise<NewMemberWelcome> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id ?? null;
  const since = new Date(
    Date.now() - NEW_MEMBER_WINDOW_DAYS * 86_400_000).toISOString();
  const [mine, profiles, followingIds, blockedIds] = await Promise.all([
    myId
      ? supabase.from('profiles').select('interests,city')
        .eq('id', myId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.from('profiles')
      .select('id,username,display_name,city,interests,visibility,created_at')
      .eq('visibility', 'public')
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(50),
    getMyFollowingIds().catch(() => [] as string[]),
    listBlockedIds().catch(() => new Set<string>()),
  ]);
  if (profiles.error) throw profiles.error;
  const myInterests = Array.isArray(mine.data?.interests)
    ? mine.data.interests.filter(Boolean) : [];
  const members = rankNewMembers({
    members: (profiles.data ?? []).map((row: any) => ({
      id: row.id as string,
      username: row.username ?? 'member',
      displayName: row.display_name || row.username || 'MOAFANS member',
      city: row.city ?? '',
      interests: Array.isArray(row.interests)
        ? row.interests.filter(Boolean) : [],
      visibility: row.visibility ?? 'public',
      createdAt: row.created_at ?? '',
    })),
    myId,
    myInterests,
    myCity: mine.data?.city ?? '',
    blockedIds,
  });
  return { members, followingIds: new Set(followingIds) };
}
