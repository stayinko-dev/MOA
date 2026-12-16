import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 65 pure logic, six units in one PR, no migration:
 * 1. Feed popular topics this week: real posts in the last 7
 *    days against the 7 before, grouped by declared topic.
 *    Samples and scheduled posts never count.
 * 2. Explore groups by category: real groups grouped by
 *    declared topic, open-join and upcoming meetups counted.
 *    Samples, seeds and archived groups never count.
 * 3. Meetup place regions: upcoming real meetups grouped by
 *    the region read from the declared place text. No place
 *    means unknown; nothing is guessed from coordinates.
 * 4. Group member follow picks: active fellow members I do
 *    not follow yet, shared declared interests first. Nobody
 *    is auto-followed; private profiles are never picked.
 * 5. Challenge participant interests: declared interests of
 *    participants from readable profiles. A private profile
 *    other than my own is never aggregated.
 * 6. My message week: my conversations by last message in
 *    the last 7 days against the 7 before. This counts
 *    conversations, not messages; bodies are not read.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles and bodies
 * are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

function dedupeTopics(topics: string[]): [string, string][] {
  return [...new Map(topics
    .map((topic): [string, string] => [norm(topic), topic.trim()])
    .filter(([key]) => key !== '')).entries()];
}

// --- 1. Feed popular topics this week ---------------------------------

export type PopularTopicRow = {
  topic: string;
  posts: number;
  previousPosts: number;
  authors: number;
  reactions: number;
  mine: boolean;
  rising: boolean;
  latestPostId: string;
  latestAuthor: string;
};

export type PopularTopicsWeek = {
  rows: PopularTopicRow[];
  posts: number;
  previousPosts: number;
  kinds: number;
  rising: number;
  authors: number;
  quiet: boolean;
};

export function summarizePopularTopicsWeek(input: {
  posts: {
    id: string; authorId: string; displayName: string;
    topics: string[]; createdAt: string; likeCount: number;
    commentCount: number; sample: boolean;
    scheduledAt?: string | null;
  }[];
  interests: string[];
  now?: Date;
}): PopularTopicsWeek {
  const now = input.now ?? new Date();
  const weekStart = now.getTime() - 7 * DAY_MS;
  const prevStart = now.getTime() - 14 * DAY_MS;
  const interests = new Set(input.interests.map(norm).filter(Boolean));
  type Bucket = {
    label: string; posts: number; previousPosts: number;
    authors: Set<string>; reactions: number;
    latestPostId: string; latestAuthor: string; latestTime: number;
  };
  const byTopic = new Map<string, Bucket>();
  const seen = new Set<string>();
  const authors = new Set<string>();
  let posts = 0;
  let previousPosts = 0;
  for (const post of input.posts) {
    if (post.sample || !post.id || seen.has(post.id)) continue;
    seen.add(post.id);
    const time = timeOf(post.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()
      || time < prevStart) continue;
    if (post.scheduledAt
      && timeOf(post.scheduledAt) > now.getTime()) continue;
    const topics = dedupeTopics(post.topics);
    if (topics.length === 0) continue;
    if (time < weekStart) {
      previousPosts += 1;
      for (const [key, label] of topics) {
        const bucket = byTopic.get(key) ?? {
          label, posts: 0, previousPosts: 0, authors: new Set(),
          reactions: 0, latestPostId: '', latestAuthor: '',
          latestTime: 0,
        };
        bucket.previousPosts += 1;
        byTopic.set(key, bucket);
      }
      continue;
    }
    posts += 1;
    authors.add(post.authorId);
    const reactions = Math.max(0, post.likeCount)
      + Math.max(0, post.commentCount);
    for (const [key, label] of topics) {
      const bucket = byTopic.get(key) ?? {
        label, posts: 0, previousPosts: 0, authors: new Set(),
        reactions: 0, latestPostId: '', latestAuthor: '',
        latestTime: 0,
      };
      bucket.posts += 1;
      bucket.authors.add(post.authorId);
      bucket.reactions += reactions;
      if (time > bucket.latestTime) {
        bucket.latestTime = time;
        bucket.latestPostId = post.id;
        bucket.latestAuthor = post.displayName;
      }
      byTopic.set(key, bucket);
    }
  }
  const rows = [...byTopic.entries()]
    .filter(([, bucket]) => bucket.posts > 0)
    .map(([key, bucket]): PopularTopicRow => ({
      topic: bucket.label,
      posts: bucket.posts,
      previousPosts: bucket.previousPosts,
      authors: bucket.authors.size,
      reactions: bucket.reactions,
      mine: interests.has(key),
      rising: bucket.posts > bucket.previousPosts,
      latestPostId: bucket.latestPostId,
      latestAuthor: bucket.latestAuthor,
    }))
    .sort((a, b) => b.posts - a.posts
      || b.reactions - a.reactions
      || a.topic.localeCompare(b.topic))
    .slice(0, 5);
  return {
    rows,
    posts,
    previousPosts,
    kinds: rows.length === 0 ? 0
      : [...byTopic.values()].filter((bucket) => bucket.posts > 0).length,
    rising: rows.filter((row) => row.rising).length,
    authors: authors.size,
    quiet: posts === 0,
  };
}

// --- 2. Explore groups by category ------------------------------------

export type GroupCategoryRow = {
  topic: string;
  groups: number;
  openJoin: number;
  upcoming: number;
  membersKnown: number;
  new30d: number;
  joined: number;
  topGroupId: string;
  topGroupName: string;
};

export type GroupsByCategory = {
  rows: GroupCategoryRow[];
  groups: number;
  kinds: number;
  openJoin: number;
  upcoming: number;
  quiet: boolean;
};

export function summarizeGroupsByCategory(input: {
  groups: {
    id: string; name: string; topic: string; joinPolicy: string;
    memberCount: number | null; upcomingCount: number;
    member: boolean; sample: boolean; seed?: boolean;
    status?: string; createdAt?: string;
  }[];
  now?: Date;
}): GroupsByCategory {
  const now = input.now ?? new Date();
  const newSince = now.getTime() - 30 * DAY_MS;
  type Bucket = Omit<GroupCategoryRow, 'topic'> & {
    label: string; topUpcoming: number;
  };
  const byTopic = new Map<string, Bucket>();
  const seen = new Set<string>();
  let groups = 0;
  let openJoin = 0;
  let upcoming = 0;
  for (const group of input.groups) {
    if (group.sample || group.seed || !group.id || seen.has(group.id)
      || group.status === 'archived') continue;
    seen.add(group.id);
    const topic = group.topic.trim();
    if (topic === '') continue;
    groups += 1;
    const open = group.joinPolicy === 'open';
    if (open) openJoin += 1;
    upcoming += Math.max(0, group.upcomingCount);
    const bucket = byTopic.get(norm(topic)) ?? {
      label: topic, groups: 0, openJoin: 0, upcoming: 0,
      membersKnown: 0, new30d: 0, joined: 0,
      topGroupId: '', topGroupName: '', topUpcoming: -1,
    };
    bucket.groups += 1;
    if (open) bucket.openJoin += 1;
    bucket.upcoming += Math.max(0, group.upcomingCount);
    if (group.memberCount !== null) {
      bucket.membersKnown += Math.max(0, group.memberCount);
    }
    const created = group.createdAt ? timeOf(group.createdAt) : NaN;
    if (Number.isFinite(created) && created >= newSince
      && created <= now.getTime()) bucket.new30d += 1;
    if (group.member) bucket.joined += 1;
    // The group with the most upcoming meetups represents the
    // row; ties keep the first group seen.
    if (bucket.topGroupId === ''
      || Math.max(0, group.upcomingCount) > bucket.topUpcoming) {
      bucket.topUpcoming = Math.max(0, group.upcomingCount);
      bucket.topGroupId = group.id;
      bucket.topGroupName = group.name;
    }
    byTopic.set(norm(topic), bucket);
  }
  const rows = [...byTopic.values()]
    .map(({ label, topUpcoming: _top, ...rest }): GroupCategoryRow => ({
      topic: label, ...rest,
    }))
    .sort((a, b) => b.groups - a.groups
      || b.upcoming - a.upcoming
      || a.topic.localeCompare(b.topic))
    .slice(0, 5);
  return {
    rows,
    groups,
    kinds: byTopic.size,
    openJoin,
    upcoming,
    quiet: groups === 0,
  };
}

// --- 3. Meetup place regions ------------------------------------------

export type PlaceRegionRow = {
  region: string;
  meetups: number;
  going: number;
  places: number;
  mine: boolean;
  nextMeetupId: string;
  nextTitle: string;
  nextStartsAt: string;
};

export type PlaceRegions = {
  rows: PlaceRegionRow[];
  meetups: number;
  kinds: number;
  located: number;
  unlocated: number;
  going: number;
  thisRegion: string;
  quiet: boolean;
};

export function summarizePlaceRegions(input: {
  meetups: {
    id: string; title: string; startsAt: string;
    location: string | null; goingCount: number;
    sample: boolean; seed?: boolean;
  }[];
  thisLocation: string | null;
  now?: Date;
}): PlaceRegions {
  const now = input.now ?? new Date();
  const thisRegion = regionOfLocation(input.thisLocation) ?? '';
  type Bucket = {
    label: string; meetups: number; going: number;
    places: Set<string>; nextMeetupId: string; nextTitle: string;
    nextStartsAt: string; nextTime: number;
  };
  const byRegion = new Map<string, Bucket>();
  const seen = new Set<string>();
  let meetups = 0;
  let located = 0;
  let going = 0;
  for (const meetup of input.meetups) {
    if (meetup.sample || meetup.seed || !meetup.id
      || seen.has(meetup.id)) continue;
    seen.add(meetup.id);
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()) continue;
    meetups += 1;
    going += Math.max(0, meetup.goingCount);
    const region = regionOfLocation(meetup.location);
    if (!region) continue;
    located += 1;
    const bucket = byRegion.get(norm(region)) ?? {
      label: region, meetups: 0, going: 0, places: new Set(),
      nextMeetupId: '', nextTitle: '', nextStartsAt: '',
      nextTime: Number.POSITIVE_INFINITY,
    };
    bucket.meetups += 1;
    bucket.going += Math.max(0, meetup.goingCount);
    const place = (meetup.location ?? '').trim();
    if (place !== '') bucket.places.add(norm(place));
    if (time < bucket.nextTime) {
      bucket.nextTime = time;
      bucket.nextMeetupId = meetup.id;
      bucket.nextTitle = meetup.title;
      bucket.nextStartsAt = meetup.startsAt;
    }
    byRegion.set(norm(region), bucket);
  }
  const rows = [...byRegion.entries()]
    .map(([key, bucket]): PlaceRegionRow => ({
      region: bucket.label,
      meetups: bucket.meetups,
      going: bucket.going,
      places: bucket.places.size,
      mine: thisRegion !== '' && key === norm(thisRegion),
      nextMeetupId: bucket.nextMeetupId,
      nextTitle: bucket.nextTitle,
      nextStartsAt: bucket.nextStartsAt,
    }))
    .sort((a, b) => Number(b.mine) - Number(a.mine)
      || b.meetups - a.meetups
      || b.going - a.going
      || a.region.localeCompare(b.region))
    .slice(0, 5);
  return {
    rows,
    meetups,
    kinds: byRegion.size,
    located,
    unlocated: meetups - located,
    going,
    thisRegion,
    quiet: located === 0,
  };
}

// --- 4. Group member follow picks -------------------------------------

export type MemberFollowRow = {
  userId: string;
  displayName: string;
  role: string;
  sharedInterests: string[];
  interests: number;
  city: string;
};

export type MemberFollowPicks = {
  rows: MemberFollowRow[];
  candidates: number;
  members: number;
  alreadyFollowing: number;
  withShared: number;
  quiet: boolean;
};

export function summarizeMemberFollowPicks(input: {
  members: {
    userId: string; displayName: string; role: string;
    status: string; mine?: boolean; interests?: string[];
    city?: string; visibility?: string | null;
  }[];
  myInterests: string[];
  followingIds: string[];
}): MemberFollowPicks {
  const following = new Set(input.followingIds);
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const seen = new Set<string>();
  const rows: MemberFollowRow[] = [];
  let members = 0;
  let alreadyFollowing = 0;
  for (const member of input.members) {
    if (!member.userId || seen.has(member.userId)
      || member.status !== 'active' || member.mine) continue;
    seen.add(member.userId);
    members += 1;
    if (following.has(member.userId)) {
      alreadyFollowing += 1;
      continue;
    }
    // A private profile is never recommended for a follow.
    if (member.visibility === 'private') continue;
    const interests = dedupeTopics(member.interests ?? []);
    const shared = interests
      .filter(([key]) => mine.has(key))
      .map(([, label]) => label);
    rows.push({
      userId: member.userId,
      displayName: member.displayName,
      role: member.role,
      sharedInterests: shared,
      interests: interests.length,
      city: (member.city ?? '').trim(),
    });
  }
  rows.sort((a, b) => b.sharedInterests.length
      - a.sharedInterests.length
    || b.interests - a.interests
    || a.displayName.localeCompare(b.displayName));
  return {
    rows: rows.slice(0, 4),
    candidates: rows.length,
    members,
    alreadyFollowing,
    withShared: rows.filter(
      (row) => row.sharedInterests.length > 0).length,
    quiet: rows.length === 0,
  };
}

// --- 5. Challenge participant interests -------------------------------

export type ParticipantInterestRow = {
  topic: string;
  participants: number;
  sharePercent: number;
  checkins: number;
  completed: number;
  mine: boolean;
};

export type ParticipantInterests = {
  rows: ParticipantInterestRow[];
  participants: number;
  known: number;
  kinds: number;
  sharedWithMe: number;
  quiet: boolean;
};

export function summarizeParticipantInterests(input: {
  participants: {
    userId: string; mine: boolean; checkinCount: number;
    completed: boolean;
  }[];
  /** Declared interests from readable profiles; missing stays unknown. */
  interests: Record<string, string[]>;
  myInterests: string[];
}): ParticipantInterests {
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const seen = new Set<string>();
  const byTopic = new Map<string, {
    label: string; participants: number; checkins: number;
    completed: number;
  }>();
  let participants = 0;
  let known = 0;
  let sharedWithMe = 0;
  for (const participant of input.participants) {
    if (!participant.userId || seen.has(participant.userId)) continue;
    seen.add(participant.userId);
    participants += 1;
    const interests = dedupeTopics(
      input.interests[participant.userId] ?? []);
    if (interests.length === 0) continue;
    known += 1;
    if (!participant.mine
      && interests.some(([key]) => mine.has(key))) sharedWithMe += 1;
    for (const [key, label] of interests) {
      const bucket = byTopic.get(key) ?? {
        label, participants: 0, checkins: 0, completed: 0,
      };
      bucket.participants += 1;
      bucket.checkins += Math.max(0, participant.checkinCount);
      if (participant.completed) bucket.completed += 1;
      byTopic.set(key, bucket);
    }
  }
  const rows = [...byTopic.entries()]
    .map(([key, bucket]): ParticipantInterestRow => ({
      topic: bucket.label,
      participants: bucket.participants,
      sharePercent: known === 0 ? 0
        : Math.round((bucket.participants / known) * 100),
      checkins: bucket.checkins,
      completed: bucket.completed,
      mine: mine.has(key),
    }))
    .sort((a, b) => b.participants - a.participants
      || b.checkins - a.checkins
      || a.topic.localeCompare(b.topic))
    .slice(0, 5);
  return {
    rows,
    participants,
    known,
    kinds: byTopic.size,
    sharedWithMe,
    quiet: known === 0,
  };
}

// --- 6. My message week -----------------------------------------------

export type MessageWeek = {
  active7d: number;
  previous7d: number;
  direct7d: number;
  group7d: number;
  unread: number;
  unreadConversations: number;
  today: number;
  mineLast7d: number;
  quiet: boolean;
};

export function summarizeMessageWeek(input: {
  conversations: {
    id: string; kind: string; lastMessageAt: string | null;
    lastMessageMine: boolean; unreadCount: number;
  }[];
  now?: Date;
}): MessageWeek {
  const now = input.now ?? new Date();
  const weekStart = now.getTime() - 7 * DAY_MS;
  const prevStart = now.getTime() - 14 * DAY_MS;
  const todayStart = new Date(
    now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const seen = new Set<string>();
  let active7d = 0;
  let previous7d = 0;
  let direct7d = 0;
  let group7d = 0;
  let unread = 0;
  let unreadConversations = 0;
  let today = 0;
  let mineLast7d = 0;
  for (const conversation of input.conversations) {
    if (!conversation.id || seen.has(conversation.id)) continue;
    seen.add(conversation.id);
    if (conversation.unreadCount > 0) {
      unread += conversation.unreadCount;
      unreadConversations += 1;
    }
    if (!conversation.lastMessageAt) continue;
    const time = timeOf(conversation.lastMessageAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    if (time >= weekStart) {
      active7d += 1;
      if (conversation.kind === 'community') group7d += 1;
      else direct7d += 1;
      if (time >= todayStart) today += 1;
      if (conversation.lastMessageMine) mineLast7d += 1;
    } else if (time >= prevStart) {
      previous7d += 1;
    }
  }
  return {
    active7d,
    previous7d,
    direct7d,
    group7d,
    unread,
    unreadConversations,
    today,
    mineLast7d,
    quiet: active7d === 0 && previous7d === 0,
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch65AdminMetrics = {
  topicWeekPosts7d: number | null;
  topicWeekKinds7d: number | null;
  topicWeekRising7d: number | null;
  groupCategoryGroups: number | null;
  groupCategoryKinds: number | null;
  groupCategoryOpen: number | null;
  placeRegionMeetupsUpcoming: number | null;
  placeRegionKindsUpcoming: number | null;
  placeRegionGoingUpcoming: number | null;
  memberFollowMembershipsActive: number | null;
  memberFollowMembersActive: number | null;
  memberFollowPairsActive: number | null;
  participantInterestParticipants: number | null;
  participantInterestKnown: number | null;
  participantInterestKinds: number | null;
  messageWeek7d: number | null;
  messageWeekSenders7d: number | null;
  messageWeekConversations7d: number | null;
};

export const BATCH65_ADMIN_UNAVAILABLE: Batch65AdminMetrics = {
  topicWeekPosts7d: null,
  topicWeekKinds7d: null,
  topicWeekRising7d: null,
  groupCategoryGroups: null,
  groupCategoryKinds: null,
  groupCategoryOpen: null,
  placeRegionMeetupsUpcoming: null,
  placeRegionKindsUpcoming: null,
  placeRegionGoingUpcoming: null,
  memberFollowMembershipsActive: null,
  memberFollowMembersActive: null,
  memberFollowPairsActive: null,
  participantInterestParticipants: null,
  participantInterestKnown: null,
  participantInterestKinds: null,
  messageWeek7d: null,
  messageWeekSenders7d: null,
  messageWeekConversations7d: null,
};

export function summarizeBatch65AdminMetrics(input: {
  posts: { id: string; createdAt: string }[] | null;
  postTopics: { postId: string; topic: string }[] | null;
  communities: {
    id: string; topic: string; joinPolicy: string;
    seed: boolean; status: string;
  }[] | null;
  /** False when community topic/policy columns could not be read. */
  communityTopicKnown: boolean;
  events: {
    id: string; startsAt: string; location: string | null;
    seed: boolean;
  }[] | null;
  /** False when event locations could not be read. */
  eventLocationKnown: boolean;
  rsvps: { eventId: string; userId: string; status: string }[] | null;
  memberships: {
    communityId: string; userId: string; status: string;
  }[] | null;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  challengeParticipants: {
    challengeId: string; userId: string;
  }[] | null;
  profiles: {
    id: string; interests: string[]; visibility: string;
  }[] | null;
  /** False when profile interests could not be read. */
  profileInterestsKnown: boolean;
  messages: {
    conversationId: string; senderId: string; createdAt: string;
  }[] | null;
  now?: Date;
}): Batch65AdminMetrics {
  const now = input.now ?? new Date();
  const weekStart = now.getTime() - 7 * DAY_MS;
  const prevStart = now.getTime() - 14 * DAY_MS;

  let topicWeekPosts7d: number | null = null;
  let topicWeekKinds7d: number | null = null;
  let topicWeekRising7d: number | null = null;
  if (input.posts !== null && input.postTopics !== null) {
    const topicsByPost = new Map<string, Set<string>>();
    for (const row of input.postTopics) {
      const topic = norm(row.topic);
      if (!row.postId || topic === '') continue;
      const set = topicsByPost.get(row.postId) ?? new Set();
      set.add(topic);
      topicsByPost.set(row.postId, set);
    }
    const seen = new Set<string>();
    const week = new Map<string, number>();
    const prev = new Map<string, number>();
    let tagged = 0;
    for (const post of input.posts) {
      if (!post.id || seen.has(post.id)) continue;
      seen.add(post.id);
      const topics = topicsByPost.get(post.id);
      if (!topics || topics.size === 0) continue;
      const time = timeOf(post.createdAt);
      if (!Number.isFinite(time) || time > now.getTime()) continue;
      if (time >= weekStart) {
        tagged += 1;
        for (const topic of topics) {
          week.set(topic, (week.get(topic) ?? 0) + 1);
        }
      } else if (time >= prevStart) {
        for (const topic of topics) {
          prev.set(topic, (prev.get(topic) ?? 0) + 1);
        }
      }
    }
    topicWeekPosts7d = tagged;
    topicWeekKinds7d = week.size;
    topicWeekRising7d = [...week.entries()]
      .filter(([topic, count]) => count > (prev.get(topic) ?? 0)).length;
  }

  let groupCategoryGroups: number | null = null;
  let groupCategoryKinds: number | null = null;
  let groupCategoryOpen: number | null = null;
  if (input.communities !== null && input.communityTopicKnown) {
    const seen = new Set<string>();
    const kinds = new Set<string>();
    let groups = 0;
    let open = 0;
    for (const community of input.communities) {
      if (!community.id || seen.has(community.id) || community.seed
        || community.status === 'archived') continue;
      seen.add(community.id);
      const topic = norm(community.topic);
      if (topic === '') continue;
      groups += 1;
      kinds.add(topic);
      if (community.joinPolicy === 'open') open += 1;
    }
    groupCategoryGroups = groups;
    groupCategoryKinds = kinds.size;
    groupCategoryOpen = open;
  }

  let placeRegionMeetupsUpcoming: number | null = null;
  let placeRegionKindsUpcoming: number | null = null;
  let placeRegionGoingUpcoming: number | null = null;
  if (input.events !== null && input.eventLocationKnown
    && input.rsvps !== null) {
    const goingByEvent = new Map<string, Set<string>>();
    for (const rsvp of input.rsvps) {
      if (rsvp.status !== 'going' || !rsvp.eventId || !rsvp.userId) {
        continue;
      }
      const set = goingByEvent.get(rsvp.eventId) ?? new Set();
      set.add(rsvp.userId);
      goingByEvent.set(rsvp.eventId, set);
    }
    const seen = new Set<string>();
    const kinds = new Set<string>();
    let located = 0;
    let going = 0;
    for (const event of input.events) {
      if (!event.id || seen.has(event.id) || event.seed) continue;
      seen.add(event.id);
      const time = timeOf(event.startsAt);
      if (!Number.isFinite(time) || time < now.getTime()) continue;
      const region = regionOfLocation(event.location);
      if (!region) continue;
      located += 1;
      kinds.add(norm(region));
      going += goingByEvent.get(event.id)?.size ?? 0;
    }
    placeRegionMeetupsUpcoming = located;
    placeRegionKindsUpcoming = kinds.size;
    placeRegionGoingUpcoming = going;
  }

  let memberFollowMembershipsActive: number | null = null;
  let memberFollowMembersActive: number | null = null;
  let memberFollowPairsActive: number | null = null;
  if (input.memberships !== null && input.follows !== null) {
    const pairs = new Set<string>();
    const members = new Set<string>();
    for (const membership of input.memberships) {
      if (membership.status !== 'active' || !membership.communityId
        || !membership.userId) continue;
      pairs.add(`${membership.communityId}:${membership.userId}`);
      members.add(membership.userId);
    }
    const followPairs = new Set<string>();
    for (const follow of input.follows) {
      if (follow.status !== 'active' && follow.status !== 'accepted') {
        continue;
      }
      if (!follow.followerId || !follow.followedId
        || follow.followerId === follow.followedId) continue;
      followPairs.add(`${follow.followerId}:${follow.followedId}`);
    }
    memberFollowMembershipsActive = pairs.size;
    memberFollowMembersActive = members.size;
    memberFollowPairsActive = followPairs.size;
  }

  let participantInterestParticipants: number | null = null;
  let participantInterestKnown: number | null = null;
  let participantInterestKinds: number | null = null;
  if (input.challengeParticipants !== null && input.profiles !== null
    && input.profileInterestsKnown) {
    const interestsById = new Map<string, Set<string>>();
    for (const profile of input.profiles) {
      if (!profile.id || profile.visibility === 'private') continue;
      const topics = new Set(dedupeTopics(profile.interests)
        .map(([key]) => key));
      if (topics.size > 0) interestsById.set(profile.id, topics);
    }
    const participants = new Set<string>();
    const kinds = new Set<string>();
    let known = 0;
    for (const row of input.challengeParticipants) {
      if (!row.userId || participants.has(row.userId)) continue;
      participants.add(row.userId);
      const topics = interestsById.get(row.userId);
      if (!topics) continue;
      known += 1;
      for (const topic of topics) kinds.add(topic);
    }
    participantInterestParticipants = participants.size;
    participantInterestKnown = known;
    participantInterestKinds = kinds.size;
  }

  let messageWeek7d: number | null = null;
  let messageWeekSenders7d: number | null = null;
  let messageWeekConversations7d: number | null = null;
  if (input.messages !== null) {
    const senders = new Set<string>();
    const conversations = new Set<string>();
    let count = 0;
    for (const message of input.messages) {
      const time = timeOf(message.createdAt);
      if (!Number.isFinite(time) || time < weekStart
        || time > now.getTime()) continue;
      count += 1;
      if (message.senderId) senders.add(message.senderId);
      if (message.conversationId) {
        conversations.add(message.conversationId);
      }
    }
    messageWeek7d = count;
    messageWeekSenders7d = senders.size;
    messageWeekConversations7d = conversations.size;
  }

  return {
    topicWeekPosts7d,
    topicWeekKinds7d,
    topicWeekRising7d,
    groupCategoryGroups,
    groupCategoryKinds,
    groupCategoryOpen,
    placeRegionMeetupsUpcoming,
    placeRegionKindsUpcoming,
    placeRegionGoingUpcoming,
    memberFollowMembershipsActive,
    memberFollowMembersActive,
    memberFollowPairsActive,
    participantInterestParticipants,
    participantInterestKnown,
    participantInterestKinds,
    messageWeek7d,
    messageWeekSenders7d,
    messageWeekConversations7d,
  };
}
