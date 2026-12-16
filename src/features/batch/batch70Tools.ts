/**
 * Batch unit 70 pure logic, six units in one PR, no migration:
 * 1. Launch checklist doc refreshed to PR #153 (docs only).
 * 2. Admin launch panel refreshed to PR #153 (i18n copy in
 *    batch21Tools body; gates unchanged, still honest).
 * 3. Home review to-dos: past meetups I said I was going to
 *    in the last 14 days with no review from me yet. When my
 *    reviewed meetups cannot be read the panel stays hidden
 *    instead of claiming a review is missing.
 * 4. Explore group region ranking: groups ranked by the
 *    region their upcoming meetups happen in
 *    (regionOfLocation). Groups have no region column, so a
 *    group with no located upcoming meetup is unplaced,
 *    never guessed.
 * 5. Challenge participant activity ranking: participants
 *    ranked by check-ins in the last 7 days, then total
 *    check-ins and streak. Rejected check-ins never count.
 * 6. My post topic summary: topics of my loaded posts with
 *    share, reactions and recent activity. Sample posts
 *    never count.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles and
 * bodies are never reported.
 */
import { regionOfLocation } from '../explore/exploreBrowse';

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

// --- 3. Home review to-dos --------------------------------------------

export type ReviewTodoRow = {
  id: string;
  title: string;
  communityName: string;
  startsAt: string;
  daysAgo: number;
  dueInDays: number;
};

export type ReviewTodos = {
  rows: ReviewTodoRow[];
  total: number;
  reviewed: number;
  closingSoon: number;
  quiet: boolean;
};

export function summarizeReviewTodos(input: {
  meetups: {
    id: string; title: string; communityName: string;
    startsAt: string; rsvpedByMe: boolean; mine: boolean;
    sample: boolean; seed?: boolean;
  }[];
  /** Meetup ids I already reviewed; null when unreadable. */
  reviewedEventIds: string[] | null;
  now?: Date;
}): ReviewTodos {
  const now = input.now ?? new Date();
  if (input.reviewedEventIds === null) {
    return { rows: [], total: 0, reviewed: 0, closingSoon: 0, quiet: true };
  }
  const reviewed = new Set(input.reviewedEventIds);
  const seen = new Set<string>();
  const rows: ReviewTodoRow[] = [];
  let reviewedCount = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed || meetup.mine || !meetup.rsvpedByMe) continue;
    seen.add(meetup.id);
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time >= now.getTime()) continue;
    const daysAgo = Math.floor((now.getTime() - time) / DAY_MS);
    if (daysAgo > 14) continue;
    if (reviewed.has(meetup.id)) {
      reviewedCount += 1;
      continue;
    }
    rows.push({
      id: meetup.id,
      title: meetup.title,
      communityName: meetup.communityName,
      startsAt: meetup.startsAt,
      daysAgo,
      dueInDays: 14 - daysAgo,
    });
  }
  rows.sort((a, b) => a.dueInDays - b.dueInDays
    || a.startsAt.localeCompare(b.startsAt));
  return {
    rows: rows.slice(0, 4),
    total: rows.length,
    reviewed: reviewedCount,
    closingSoon: rows.filter((row) => row.dueInDays <= 3).length,
    quiet: rows.length === 0,
  };
}

// --- 4. Explore group region ranking ----------------------------------

export type ExploreGroupRegionRow = {
  region: string;
  groups: number;
  meetups: number;
  going: number;
  openJoin: number;
  myGroups: number;
  topGroupId: string;
  topGroupName: string;
  nextStartsAt: string;
};

export type ExploreGroupRegions = {
  rows: ExploreGroupRegionRow[];
  placed: number;
  unplaced: number;
  kinds: number;
  meetups: number;
  quiet: boolean;
};

export function summarizeExploreGroupRegions(input: {
  groups: {
    id: string; name: string; joinPolicy: string;
    member: boolean; sample: boolean; seed?: boolean;
    status?: string;
  }[];
  meetups: {
    id: string; communityId: string; startsAt: string;
    location: string | null; goingCount: number;
    sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): ExploreGroupRegions {
  const now = input.now ?? new Date();
  const groupById = new Map<string, (typeof input.groups)[number]>();
  for (const group of input.groups) {
    if (!group.id || group.sample || group.seed
      || group.status === 'archived') continue;
    if (!groupById.has(group.id)) groupById.set(group.id, group);
  }
  type GroupEntry = {
    region: string; meetups: number; going: number;
    nextStartsAt: string;
  };
  const byGroup = new Map<string, GroupEntry>();
  const seen = new Set<string>();
  let meetups = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed || !groupById.has(meetup.communityId)) continue;
    seen.add(meetup.id);
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()) continue;
    const region = regionOfLocation(meetup.location);
    if (!region) continue;
    meetups += 1;
    const entry = byGroup.get(meetup.communityId);
    if (!entry) {
      byGroup.set(meetup.communityId, {
        region,
        meetups: 1,
        going: Math.max(0, meetup.goingCount),
        nextStartsAt: meetup.startsAt,
      });
    } else {
      entry.meetups += 1;
      entry.going += Math.max(0, meetup.goingCount);
      if (meetup.startsAt < entry.nextStartsAt) {
        entry.nextStartsAt = meetup.startsAt;
        entry.region = region;
      }
    }
  }
  type RegionEntry = {
    region: string; groups: number; meetups: number;
    going: number; openJoin: number; myGroups: number;
    topGroupId: string; topGroupName: string;
    topMeetups: number; nextStartsAt: string;
  };
  const byRegion = new Map<string, RegionEntry>();
  for (const [groupId, entry] of byGroup) {
    const group = groupById.get(groupId)!;
    const key = norm(entry.region);
    const region = byRegion.get(key) ?? {
      region: entry.region, groups: 0, meetups: 0, going: 0,
      openJoin: 0, myGroups: 0, topGroupId: groupId,
      topGroupName: group.name, topMeetups: 0,
      nextStartsAt: entry.nextStartsAt,
    };
    region.groups += 1;
    region.meetups += entry.meetups;
    region.going += entry.going;
    if (group.joinPolicy === 'open') region.openJoin += 1;
    if (group.member) region.myGroups += 1;
    if (entry.meetups > region.topMeetups
      || (entry.meetups === region.topMeetups
        && entry.nextStartsAt < region.nextStartsAt)) {
      region.topGroupId = groupId;
      region.topGroupName = group.name;
      region.topMeetups = entry.meetups;
    }
    if (entry.nextStartsAt < region.nextStartsAt) {
      region.nextStartsAt = entry.nextStartsAt;
    }
    byRegion.set(key, region);
  }
  const rows = [...byRegion.values()]
    .map((entry): ExploreGroupRegionRow => ({
      region: entry.region,
      groups: entry.groups,
      meetups: entry.meetups,
      going: entry.going,
      openJoin: entry.openJoin,
      myGroups: entry.myGroups,
      topGroupId: entry.topGroupId,
      topGroupName: entry.topGroupName,
      nextStartsAt: entry.nextStartsAt,
    }))
    .sort((a, b) => b.groups - a.groups
      || b.meetups - a.meetups
      || b.going - a.going
      || a.nextStartsAt.localeCompare(b.nextStartsAt))
    .slice(0, 5);
  return {
    rows,
    placed: byGroup.size,
    unplaced: groupById.size - byGroup.size,
    kinds: byRegion.size,
    meetups,
    quiet: byGroup.size === 0,
  };
}

// --- 5. Challenge participant activity ranking ------------------------

export type ParticipantActivityRankRow = {
  userId: string;
  displayName: string;
  rank: number;
  checkins7d: number;
  total: number;
  streak: number;
  progress: number;
  activeToday: boolean;
  mine: boolean;
};

export type ParticipantActivityRank = {
  rows: ParticipantActivityRankRow[];
  participants: number;
  active7d: number;
  activeToday: number;
  checkins7d: number;
  myRank: number | null;
  quiet: boolean;
};

export function summarizeParticipantActivityRank(input: {
  participants: {
    userId: string; displayName: string;
    checkinCount: number; streak: number;
    progress: number; mine: boolean;
  }[];
  checkins: {
    userId: string; createdAt: string; reviewStatus: string;
  }[];
  now?: Date;
}): ParticipantActivityRank {
  const now = input.now ?? new Date();
  const since7 = now.getTime() - 7 * DAY_MS;
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const known = new Map<string, (typeof input.participants)[number]>();
  for (const participant of input.participants) {
    if (participant.userId && !known.has(participant.userId)) {
      known.set(participant.userId, participant);
    }
  }
  const recent = new Map<string, number>();
  const today = new Set<string>();
  let checkins7d = 0;
  for (const checkin of input.checkins) {
    if (!known.has(checkin.userId)
      || checkin.reviewStatus === 'rejected') continue;
    const time = timeOf(checkin.createdAt);
    if (!Number.isFinite(time) || time < since7
      || time > now.getTime()) continue;
    checkins7d += 1;
    recent.set(checkin.userId, (recent.get(checkin.userId) ?? 0) + 1);
    if (time >= startOfToday.getTime()) today.add(checkin.userId);
  }
  const ranked = [...known.values()]
    .map((participant) => ({
      userId: participant.userId,
      displayName: participant.displayName,
      checkins7d: recent.get(participant.userId) ?? 0,
      total: Math.max(0, participant.checkinCount),
      streak: Math.max(0, participant.streak),
      progress: Math.max(0, participant.progress),
      activeToday: today.has(participant.userId),
      mine: participant.mine,
    }))
    .sort((a, b) => b.checkins7d - a.checkins7d
      || b.total - a.total
      || b.streak - a.streak
      || a.displayName.localeCompare(b.displayName));
  let lastKey = '';
  let lastRank = 0;
  const rows = ranked.map((row, index) => {
    const key = `${row.checkins7d}:${row.total}:${row.streak}`;
    if (key !== lastKey) {
      lastKey = key;
      lastRank = index + 1;
    }
    return { ...row, rank: lastRank };
  });
  const mine = rows.find((row) => row.mine);
  return {
    rows: rows.slice(0, 5),
    participants: known.size,
    active7d: recent.size,
    activeToday: today.size,
    checkins7d,
    myRank: mine ? mine.rank : null,
    quiet: known.size === 0 || checkins7d === 0,
  };
}

// --- 6. My post topic summary -----------------------------------------

export type MyPostTopicRow = {
  topic: string;
  posts: number;
  sharePercent: number;
  reactions: number;
  photoPosts: number;
  last30d: number;
  latestAt: string;
};

export type MyPostTopics = {
  rows: MyPostTopicRow[];
  posts: number;
  withTopic: number;
  noTopic: number;
  kinds: number;
  topSharePercent: number;
  quiet: boolean;
};

export function summarizeMyPostTopics(input: {
  posts: {
    id: string; topics: string[]; imageUrls: string[];
    likeCount: number; commentCount: number;
    createdAt: string; sample?: boolean;
  }[];
  now?: Date;
}): MyPostTopics {
  const now = input.now ?? new Date();
  const since30 = now.getTime() - 30 * DAY_MS;
  type Entry = {
    posts: number; reactions: number; photoPosts: number;
    last30d: number; latestAt: string;
  };
  const byTopic = new Map<string, Entry>();
  const seen = new Set<string>();
  let posts = 0;
  let withTopic = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample) continue;
    seen.add(post.id);
    posts += 1;
    const topics = [...new Set(
      post.topics.map(norm).filter((topic) => topic !== ''))];
    if (topics.length === 0) continue;
    withTopic += 1;
    const time = timeOf(post.createdAt);
    for (const topic of topics) {
      const entry = byTopic.get(topic) ?? {
        posts: 0, reactions: 0, photoPosts: 0,
        last30d: 0, latestAt: post.createdAt,
      };
      entry.posts += 1;
      entry.reactions += Math.max(0, post.likeCount || 0)
        + Math.max(0, post.commentCount || 0);
      if (post.imageUrls.length > 0) entry.photoPosts += 1;
      if (Number.isFinite(time) && time >= since30
        && time <= now.getTime()) {
        entry.last30d += 1;
      }
      if (post.createdAt > entry.latestAt) {
        entry.latestAt = post.createdAt;
      }
      byTopic.set(topic, entry);
    }
  }
  const rows = [...byTopic.entries()]
    .map(([topic, entry]): MyPostTopicRow => ({
      topic,
      posts: entry.posts,
      sharePercent: withTopic === 0 ? 0
        : Math.round((entry.posts / withTopic) * 100),
      reactions: entry.reactions,
      photoPosts: entry.photoPosts,
      last30d: entry.last30d,
      latestAt: entry.latestAt,
    }))
    .sort((a, b) => b.posts - a.posts
      || b.reactions - a.reactions
      || b.latestAt.localeCompare(a.latestAt))
    .slice(0, 5);
  return {
    rows,
    posts,
    withTopic,
    noTopic: posts - withTopic,
    kinds: byTopic.size,
    topSharePercent: rows[0]?.sharePercent ?? 0,
    quiet: withTopic === 0,
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch70AdminMetrics = {
  reviewTodoEvents14d: number | null;
  reviewTodoGoing14d: number | null;
  reviewTodoReviews14d: number | null;
  exploreGroupRegionGroups: number | null;
  exploreGroupRegionKinds: number | null;
  exploreGroupRegionMeetups: number | null;
  participantRankCheckins7d: number | null;
  participantRankMembers7d: number | null;
  participantRankChallenges7d: number | null;
  myTopicPosts: number | null;
  myTopicAuthors: number | null;
  myTopicKinds: number | null;
};

export const BATCH70_ADMIN_UNAVAILABLE: Batch70AdminMetrics = {
  reviewTodoEvents14d: null,
  reviewTodoGoing14d: null,
  reviewTodoReviews14d: null,
  exploreGroupRegionGroups: null,
  exploreGroupRegionKinds: null,
  exploreGroupRegionMeetups: null,
  participantRankCheckins7d: null,
  participantRankMembers7d: null,
  participantRankChallenges7d: null,
  myTopicPosts: null,
  myTopicAuthors: null,
  myTopicKinds: null,
};

export function summarizeBatch70AdminMetrics(input: {
  events: {
    id: string; communityId: string; startsAt: string;
    location: string | null; seed: boolean;
  }[] | null;
  /** False when event locations could not be read. */
  eventLocationKnown: boolean;
  rsvps: { eventId: string; userId: string; status: string }[] | null;
  reviews: { createdAt: string }[] | null;
  checkins: {
    challengeId: string; userId: string;
    createdAt: string; reviewStatus: string;
  }[] | null;
  posts: { id: string; userId: string }[] | null;
  postTopics: { postId: string; topic: string }[] | null;
  now?: Date;
}): Batch70AdminMetrics {
  const now = input.now ?? new Date();
  const since14 = now.getTime() - 14 * DAY_MS;
  const since7 = now.getTime() - 7 * DAY_MS;

  let reviewTodoEvents14d: number | null = null;
  let reviewTodoGoing14d: number | null = null;
  let reviewTodoReviews14d: number | null = null;
  let exploreGroupRegionGroups: number | null = null;
  let exploreGroupRegionKinds: number | null = null;
  let exploreGroupRegionMeetups: number | null = null;
  if (input.events !== null) {
    const past14 = new Set<string>();
    const placedGroups = new Set<string>();
    const regions = new Set<string>();
    let locatedUpcoming = 0;
    const seenEvents = new Set<string>();
    for (const event of input.events) {
      if (!event.id || seenEvents.has(event.id) || event.seed) continue;
      seenEvents.add(event.id);
      const time = timeOf(event.startsAt);
      if (!Number.isFinite(time)) continue;
      if (time < now.getTime() && time >= since14) {
        past14.add(event.id);
      }
      if (time >= now.getTime() && input.eventLocationKnown) {
        const region = regionOfLocation(event.location);
        if (region) {
          locatedUpcoming += 1;
          regions.add(norm(region));
          if (event.communityId) placedGroups.add(event.communityId);
        }
      }
    }
    reviewTodoEvents14d = past14.size;
    if (input.rsvps !== null) {
      const going = new Set<string>();
      for (const rsvp of input.rsvps) {
        if (rsvp.status !== 'going' || !rsvp.userId
          || !past14.has(rsvp.eventId)) continue;
        going.add(`${rsvp.eventId}:${rsvp.userId}`);
      }
      reviewTodoGoing14d = going.size;
    }
    if (input.eventLocationKnown) {
      exploreGroupRegionGroups = placedGroups.size;
      exploreGroupRegionKinds = regions.size;
      exploreGroupRegionMeetups = locatedUpcoming;
    }
  }
  if (input.reviews !== null) {
    let count = 0;
    for (const review of input.reviews) {
      const time = timeOf(review.createdAt);
      if (Number.isFinite(time) && time >= since14
        && time <= now.getTime()) {
        count += 1;
      }
    }
    reviewTodoReviews14d = count;
  }

  let participantRankCheckins7d: number | null = null;
  let participantRankMembers7d: number | null = null;
  let participantRankChallenges7d: number | null = null;
  if (input.checkins !== null) {
    let count = 0;
    const members = new Set<string>();
    const challenges = new Set<string>();
    for (const checkin of input.checkins) {
      if (checkin.reviewStatus === 'rejected') continue;
      const time = timeOf(checkin.createdAt);
      if (!Number.isFinite(time) || time < since7
        || time > now.getTime()) continue;
      count += 1;
      if (checkin.userId) members.add(checkin.userId);
      if (checkin.challengeId) challenges.add(checkin.challengeId);
    }
    participantRankCheckins7d = count;
    participantRankMembers7d = members.size;
    participantRankChallenges7d = challenges.size;
  }

  let myTopicPosts: number | null = null;
  let myTopicAuthors: number | null = null;
  let myTopicKinds: number | null = null;
  if (input.posts !== null && input.postTopics !== null) {
    const authorByPost = new Map<string, string>();
    for (const post of input.posts) {
      if (post.id && !authorByPost.has(post.id)) {
        authorByPost.set(post.id, post.userId);
      }
    }
    const taggedPosts = new Set<string>();
    const authors = new Set<string>();
    const kinds = new Set<string>();
    for (const row of input.postTopics) {
      if (!authorByPost.has(row.postId) || norm(row.topic) === '') continue;
      taggedPosts.add(row.postId);
      const author = authorByPost.get(row.postId);
      if (author) authors.add(author);
      kinds.add(norm(row.topic));
    }
    myTopicPosts = taggedPosts.size;
    myTopicAuthors = authors.size;
    myTopicKinds = kinds.size;
  }

  return {
    reviewTodoEvents14d,
    reviewTodoGoing14d,
    reviewTodoReviews14d,
    exploreGroupRegionGroups,
    exploreGroupRegionKinds,
    exploreGroupRegionMeetups,
    participantRankCheckins7d,
    participantRankMembers7d,
    participantRankChallenges7d,
    myTopicPosts,
    myTopicAuthors,
    myTopicKinds,
  };
}
