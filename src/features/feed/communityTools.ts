import type { FeedPost } from './feedApi';
import type { Group, Meetup } from '../meetups/meetupsApi';

/**
 * Community tab unit: overview shortcuts, popular posts, new-group
 * recommendations, subtab memory/counts, and admin community metrics.
 * Pure helpers over rows the app already reads — no new schema, no
 * tracking of which subtab a member opened (the last-subtab memory
 * stays on the device and is never reported).
 */

export type CommunitySub =
  | 'overview' | 'meetups' | 'groups' | 'challenges' | 'shorts' | 'feed';

export const COMMUNITY_SUBS: CommunitySub[] = [
  'overview', 'meetups', 'groups', 'challenges', 'shorts', 'feed',
];

export const COMMUNITY_SUB_KEY = 'moa-community-sub-v1';

/** Parse the device-remembered subtab; unknown values land on overview. */
export function parseCommunitySub(raw: string | null): CommunitySub {
  // Batch 177: classification removed from the screen. Only meetups and
  // Room spec: the rooms tab lists rooms; feed lives on home.
  // Batch 185: meetups removed from the screen; old memory lands on groups.
  void raw;
  return 'groups';
}

const DAY_MS = 24 * 3600_000;

/** Groups I actively belong to (host included), soonest meetup first. */
export function myGroups(groups: Group[], limit = 3): Group[] {
  return groups
    .filter((group) => !group.sample
      && group.status !== 'archived'
      && (group.mine || (group.member && group.myStatus === 'active')))
    .sort((a, b) => {
      const aNext = a.nextStartsAt ? new Date(a.nextStartsAt).getTime() : Infinity;
      const bNext = b.nextStartsAt ? new Date(b.nextStartsAt).getTime() : Infinity;
      return aNext - bNext || a.name.localeCompare(b.name);
    })
    .slice(0, limit);
}

/** Upcoming meetups I host, attend, or wait for, soonest first. */
export function myMeetups(meetups: Meetup[], now: Date, limit = 3): Meetup[] {
  const nowMs = now.getTime();
  return meetups
    .filter((meetup) => !meetup.sample
      && (meetup.mine || meetup.rsvpedByMe || meetup.waitlistedByMe)
      && new Date(meetup.startsAt).getTime() >= nowMs)
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    .slice(0, limit);
}

/**
 * Popular posts from real engagement only: likes plus weighted
 * comments, gently decayed by age so a fresh post with reactions can
 * outrank an old one. Sample and not-yet-published scheduled posts
 * never appear, and a post with no reactions is never "popular".
 */
export function popularPosts(posts: FeedPost[], now: Date, limit = 3): FeedPost[] {
  const nowMs = now.getTime();
  return posts
    .filter((post) => !post.sample
      && (!post.scheduledAt || new Date(post.scheduledAt).getTime() <= nowMs)
      && post.likeCount + post.commentCount > 0)
    .map((post) => {
      const ageDays = Math.max(
        0, (nowMs - new Date(post.createdAt).getTime()) / DAY_MS);
      const score = (post.likeCount + 2 * post.commentCount)
        / Math.sqrt(ageDays + 1);
      return { post, score };
    })
    .sort((a, b) => b.score - a.score
      || new Date(b.post.createdAt).getTime()
        - new Date(a.post.createdAt).getTime())
    .slice(0, limit)
    .map(({ post }) => post);
}

export type NewGroupReason = 'interest' | 'activity' | 'new' | 'upcoming';

export type NewGroupPick = { group: Group; reasons: NewGroupReason[] };

/**
 * Recently created groups I have not joined, ranked by declared
 * interest, then my activity weight, then recency. Sample/seed and
 * archived groups are excluded; every pick carries the real reason
 * it surfaced, and groups older than 30 days are not "new".
 */
export function newGroupRecommendations(
  groups: Group[],
  interests: string[],
  now: Date,
  activityWeights?: Map<string, number>,
  limit = 3,
): NewGroupPick[] {
  const nowMs = now.getTime();
  const interestSet = new Set(interests);
  return groups
    .filter((group) => {
      if (group.sample || group.seed || group.status === 'archived') return false;
      if (group.mine || group.member) return false;
      if (!group.createdAt) return false;
      const age = nowMs - new Date(group.createdAt).getTime();
      return age >= 0 && age <= 30 * DAY_MS;
    })
    .map((group) => {
      const reasons: NewGroupReason[] = [];
      if (interestSet.has(group.topic)) reasons.push('interest');
      else if ((activityWeights?.get(group.topic) ?? 0) > 0) reasons.push('activity');
      reasons.push('new');
      if (group.upcomingCount > 0) reasons.push('upcoming');
      const score = (interestSet.has(group.topic) ? 4 : 0)
        + Math.min(2, activityWeights?.get(group.topic) ?? 0)
        + (group.upcomingCount > 0 ? 1 : 0);
      return { group, reasons, score };
    })
    .sort((a, b) => b.score - a.score
      || new Date(b.group.createdAt!).getTime()
        - new Date(a.group.createdAt!).getTime())
    .slice(0, limit)
    .map(({ group, reasons }) => ({ group, reasons }));
}

/**
 * My-activity counts shown on the subtabs. Only counts backed by rows
 * already loaded are returned; shorts/feed have no honest count here,
 * so they stay absent instead of showing a made-up number.
 */
export function communitySubCounts(input: {
  meetups: Meetup[] | null;
  groups: Group[] | null;
  joinedChallenges: number | null;
  now: Date;
}): Partial<Record<CommunitySub, number>> {
  const counts: Partial<Record<CommunitySub, number>> = {};
  if (input.meetups) {
    const count = myMeetups(input.meetups, input.now, Number.MAX_SAFE_INTEGER).length;
    if (count > 0) counts.meetups = count;
  }
  if (input.groups) {
    const count = myGroups(input.groups, Number.MAX_SAFE_INTEGER).length;
    if (count > 0) counts.groups = count;
  }
  if (input.joinedChallenges !== null && input.joinedChallenges > 0) {
    counts.challenges = input.joinedChallenges;
  }
  return counts;
}

// ------------------------------------------------------- admin metrics

export type CommunityAdminMetrics = {
  activeGroups: number;
  newGroups30d: number;
  popularReactions7d: number;
  boardPosts7d: number;
};

/**
 * Community-tab supply/activity for the admin dashboard, derived from
 * core community/post/board rows. Counts only; post bodies are never
 * read here. The caller keeps every value null when rows cannot be
 * read, so the dashboard shows preparing instead of a fake zero.
 */
export function summarizeCommunityAdminMetrics(input: {
  now: Date;
  communities: { status: string | null; createdAt: string | null }[];
  posts: { createdAt: string; likeCount: number; commentCount: number }[];
  boardPosts: { createdAt: string }[];
}): CommunityAdminMetrics {
  const nowMs = input.now.getTime();
  const within = (iso: string | null, days: number) => {
    if (!iso) return false;
    const age = nowMs - new Date(iso).getTime();
    return age >= 0 && age <= days * DAY_MS;
  };
  return {
    activeGroups: input.communities
      .filter((community) => community.status !== 'archived').length,
    newGroups30d: input.communities
      .filter((community) => within(community.createdAt, 30)).length,
    popularReactions7d: input.posts
      .filter((post) => within(post.createdAt, 7))
      .reduce((sum, post) => sum + post.likeCount + post.commentCount, 0),
    boardPosts7d: input.boardPosts
      .filter((post) => within(post.createdAt, 7)).length,
  };
}
