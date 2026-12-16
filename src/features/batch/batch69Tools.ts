/**
 * Batch unit 69 pure logic, six units in one PR, no migration:
 * 1. Feed hashtag author summary: who writes the tagged
 *    posts loaded in the feed, last 30 days. Sample and
 *    scheduled posts never count.
 * 2. Explore meetup topic ranking: upcoming real meetups
 *    by topic, ranked by supply, then going. Sample and
 *    seed meetups never count.
 * 3. Meetup attendee comment activity: comments going
 *    attendees wrote in the last 30 days, counted only;
 *    comment bodies are never read here.
 * 4. Group member region ranking: public cities of active
 *    members ranked with new members and managers per
 *    region. A private profile's city is never aggregated
 *    for other members; my own row still counts for me.
 * 5. Challenge check-in photo authors: photo check-ins
 *    by author with cheers received. Rejected check-ins
 *    never count.
 * 6. My saved topic summary: topics of my saved posts,
 *    counted from the loaded saved list. The saved date
 *    itself is not read, so nothing claims when I saved.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles, tag
 * text and bodies are never reported.
 */
import { extractHashtags } from '../feed/composeTools';

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

// --- 1. Feed hashtag author summary -----------------------------------

export type HashtagAuthorRow = {
  authorId: string;
  displayName: string;
  username: string;
  posts: number;
  tags: number;
  reactions: number;
  topTag: string;
  latestAt: string;
  mine: boolean;
};

export type HashtagAuthors = {
  rows: HashtagAuthorRow[];
  taggedPosts: number;
  authors: number;
  tags: number;
  myTagged: number;
  quiet: boolean;
};

export function summarizeHashtagAuthors(input: {
  posts: {
    id: string; authorId: string; displayName: string;
    username: string; body: string; createdAt: string;
    likeCount: number; commentCount: number; mine: boolean;
    sample: boolean; scheduledAt?: string | null;
  }[];
  now?: Date;
}): HashtagAuthors {
  const now = input.now ?? new Date();
  const since30 = now.getTime() - 30 * DAY_MS;
  type Entry = {
    displayName: string; username: string; posts: number;
    tagCounts: Map<string, { tag: string; count: number }>;
    reactions: number; latestAt: string; mine: boolean;
  };
  const byAuthor = new Map<string, Entry>();
  const seen = new Set<string>();
  const allTags = new Set<string>();
  let taggedPosts = 0;
  let myTagged = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample
      || post.scheduledAt || !post.authorId) continue;
    seen.add(post.id);
    const time = timeOf(post.createdAt);
    if (!Number.isFinite(time) || time < since30
      || time > now.getTime()) continue;
    const tags = extractHashtags(post.body ?? '');
    if (tags.length === 0) continue;
    taggedPosts += 1;
    if (post.mine) myTagged += 1;
    const entry = byAuthor.get(post.authorId) ?? {
      displayName: post.displayName, username: post.username,
      posts: 0, tagCounts: new Map(), reactions: 0,
      latestAt: post.createdAt, mine: post.mine,
    };
    entry.posts += 1;
    entry.reactions += Math.max(0, post.likeCount || 0)
      + Math.max(0, post.commentCount || 0);
    if (post.createdAt > entry.latestAt) {
      entry.latestAt = post.createdAt;
      entry.displayName = post.displayName;
      entry.username = post.username;
    }
    for (const tag of tags) {
      const key = tag.toLowerCase();
      allTags.add(key);
      const counted = entry.tagCounts.get(key)
        ?? { tag, count: 0 };
      counted.count += 1;
      entry.tagCounts.set(key, counted);
    }
    byAuthor.set(post.authorId, entry);
  }
  const rows = [...byAuthor.entries()]
    .map(([authorId, entry]): HashtagAuthorRow => ({
      authorId,
      displayName: entry.displayName,
      username: entry.username,
      posts: entry.posts,
      tags: entry.tagCounts.size,
      reactions: entry.reactions,
      topTag: [...entry.tagCounts.values()]
        .sort((a, b) => b.count - a.count
          || a.tag.localeCompare(b.tag))[0]?.tag ?? '',
      latestAt: entry.latestAt,
      mine: entry.mine,
    }))
    .sort((a, b) => b.posts - a.posts
      || b.reactions - a.reactions
      || b.latestAt.localeCompare(a.latestAt))
    .slice(0, 5);
  return {
    rows,
    taggedPosts,
    authors: byAuthor.size,
    tags: allTags.size,
    myTagged,
    quiet: taggedPosts === 0,
  };
}

// --- 2. Explore meetup topic ranking ----------------------------------

export type MeetupTopicRankRow = {
  topic: string;
  meetups: number;
  going: number;
  free: number;
  soon7d: number;
  groups: number;
  seatsLeft: number | null;
  nextMeetupId: string;
  nextTitle: string;
  nextStartsAt: string;
};

export type MeetupTopicRank = {
  rows: MeetupTopicRankRow[];
  topics: number;
  meetups: number;
  going: number;
  free: number;
  quiet: boolean;
};

export function summarizeMeetupTopicRank(input: {
  meetups: {
    id: string; communityId: string; topic: string;
    title: string; startsAt: string; capacity: number | null;
    priceKrw: number; goingCount: number;
    sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): MeetupTopicRank {
  const now = input.now ?? new Date();
  const in7d = now.getTime() + 7 * DAY_MS;
  type Entry = {
    meetups: number; going: number; free: number;
    soon7d: number; groups: Set<string>;
    seatsLeft: number; seatsKnown: boolean;
    nextMeetupId: string; nextTitle: string;
    nextStartsAt: string;
  };
  const byTopic = new Map<string, Entry>();
  const seen = new Set<string>();
  let meetups = 0;
  let going = 0;
  let free = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    seen.add(meetup.id);
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()) continue;
    const topic = norm(meetup.topic);
    if (topic === '') continue;
    meetups += 1;
    const goingCount = Math.max(0, meetup.goingCount);
    going += goingCount;
    if (meetup.priceKrw === 0) free += 1;
    const entry = byTopic.get(topic) ?? {
      meetups: 0, going: 0, free: 0, soon7d: 0,
      groups: new Set<string>(), seatsLeft: 0,
      seatsKnown: false, nextMeetupId: meetup.id,
      nextTitle: meetup.title, nextStartsAt: meetup.startsAt,
    };
    entry.meetups += 1;
    entry.going += goingCount;
    if (meetup.priceKrw === 0) entry.free += 1;
    if (time <= in7d) entry.soon7d += 1;
    if (meetup.communityId) entry.groups.add(meetup.communityId);
    if (meetup.capacity !== null) {
      entry.seatsKnown = true;
      entry.seatsLeft += Math.max(
        0, meetup.capacity - goingCount);
    }
    if (meetup.startsAt < entry.nextStartsAt) {
      entry.nextMeetupId = meetup.id;
      entry.nextTitle = meetup.title;
      entry.nextStartsAt = meetup.startsAt;
    }
    byTopic.set(topic, entry);
  }
  const rows = [...byTopic.entries()]
    .map(([topic, entry]): MeetupTopicRankRow => ({
      topic,
      meetups: entry.meetups,
      going: entry.going,
      free: entry.free,
      soon7d: entry.soon7d,
      groups: entry.groups.size,
      seatsLeft: entry.seatsKnown ? entry.seatsLeft : null,
      nextMeetupId: entry.nextMeetupId,
      nextTitle: entry.nextTitle,
      nextStartsAt: entry.nextStartsAt,
    }))
    .sort((a, b) => b.meetups - a.meetups
      || b.going - a.going
      || a.nextStartsAt.localeCompare(b.nextStartsAt))
    .slice(0, 5);
  return {
    rows,
    topics: byTopic.size,
    meetups,
    going,
    free,
    quiet: meetups === 0,
  };
}

// --- 3. Meetup attendee comment activity ------------------------------

export type AttendeeCommentRow = {
  userId: string;
  displayName: string;
  comments: number;
  replies: number;
  posts: number;
  latestAt: string;
};

export type AttendeeComments = {
  rows: AttendeeCommentRow[];
  comments: number;
  commenters: number;
  replies: number;
  posts: number;
  active7d: number;
  attendees: number;
  quiet: boolean;
};

export function summarizeAttendeeComments(input: {
  attendees: { userId: string; displayName: string }[];
  comments: {
    userId: string; postId: string;
    parentId: string | null; createdAt: string;
  }[];
  now?: Date;
}): AttendeeComments {
  const now = input.now ?? new Date();
  const since30 = now.getTime() - 30 * DAY_MS;
  const since7 = now.getTime() - 7 * DAY_MS;
  const names = new Map<string, string>();
  for (const attendee of input.attendees) {
    if (attendee.userId && !names.has(attendee.userId)) {
      names.set(attendee.userId, attendee.displayName);
    }
  }
  type Entry = {
    comments: number; replies: number;
    posts: Set<string>; latestAt: string;
  };
  const byUser = new Map<string, Entry>();
  const allPosts = new Set<string>();
  const active7d = new Set<string>();
  let comments = 0;
  let replies = 0;
  for (const comment of input.comments) {
    if (!names.has(comment.userId)) continue;
    const time = timeOf(comment.createdAt);
    if (!Number.isFinite(time) || time < since30
      || time > now.getTime()) continue;
    comments += 1;
    if (comment.parentId) replies += 1;
    if (comment.postId) allPosts.add(comment.postId);
    if (time >= since7) active7d.add(comment.userId);
    const entry = byUser.get(comment.userId) ?? {
      comments: 0, replies: 0, posts: new Set<string>(),
      latestAt: comment.createdAt,
    };
    entry.comments += 1;
    if (comment.parentId) entry.replies += 1;
    if (comment.postId) entry.posts.add(comment.postId);
    if (comment.createdAt > entry.latestAt) {
      entry.latestAt = comment.createdAt;
    }
    byUser.set(comment.userId, entry);
  }
  const rows = [...byUser.entries()]
    .map(([userId, entry]): AttendeeCommentRow => ({
      userId,
      displayName: names.get(userId) ?? '',
      comments: entry.comments,
      replies: entry.replies,
      posts: entry.posts.size,
      latestAt: entry.latestAt,
    }))
    .sort((a, b) => b.comments - a.comments
      || b.posts - a.posts
      || b.latestAt.localeCompare(a.latestAt))
    .slice(0, 4);
  return {
    rows,
    comments,
    commenters: byUser.size,
    replies,
    posts: allPosts.size,
    active7d: active7d.size,
    attendees: names.size,
    quiet: comments === 0,
  };
}

// --- 4. Group member region ranking -----------------------------------

export type GroupRegionRankRow = {
  region: string;
  members: number;
  sharePercent: number;
  new30d: number;
  managers: number;
  mine: boolean;
};

export type GroupRegionRank = {
  rows: GroupRegionRankRow[];
  known: number;
  unknown: number;
  kinds: number;
  topSharePercent: number;
  myRegion: string | null;
  myRank: number | null;
  quiet: boolean;
};

export function summarizeGroupRegionRank(input: {
  members: {
    userId: string; status: string; role: string;
    mine?: boolean; joinedAt?: string | null;
    city?: string; visibility?: string | null;
  }[];
  now?: Date;
}): GroupRegionRank {
  const now = input.now ?? new Date();
  const since30 = now.getTime() - 30 * DAY_MS;
  const seen = new Set<string>();
  type Entry = {
    region: string; members: number; new30d: number;
    managers: number; mine: boolean;
  };
  const byRegion = new Map<string, Entry>();
  let known = 0;
  let active = 0;
  let myRegion: string | null = null;
  for (const member of input.members) {
    if (member.status !== 'active' || !member.userId
      || seen.has(member.userId)) continue;
    seen.add(member.userId);
    active += 1;
    const city = (member.city ?? '').trim();
    const readable = city !== ''
      && (member.mine || member.visibility !== 'private');
    if (!readable) continue;
    known += 1;
    if (member.mine) myRegion = city;
    const key = norm(city);
    const entry = byRegion.get(key) ?? {
      region: city, members: 0, new30d: 0, managers: 0,
      mine: false,
    };
    entry.members += 1;
    if (member.mine) entry.mine = true;
    if (member.role === 'host' || member.role === 'moderator') {
      entry.managers += 1;
    }
    const joined = member.joinedAt
      ? timeOf(member.joinedAt) : Number.NaN;
    if (Number.isFinite(joined) && joined >= since30
      && joined <= now.getTime()) {
      entry.new30d += 1;
    }
    byRegion.set(key, entry);
  }
  const ranked = [...byRegion.values()]
    .map((entry): GroupRegionRankRow => ({
      region: entry.region,
      members: entry.members,
      sharePercent: known === 0 ? 0
        : Math.round((entry.members / known) * 100),
      new30d: entry.new30d,
      managers: entry.managers,
      mine: entry.mine,
    }))
    .sort((a, b) => b.members - a.members
      || b.new30d - a.new30d
      || a.region.localeCompare(b.region));
  const myIndex = myRegion === null ? -1
    : ranked.findIndex((row) => norm(row.region) === norm(myRegion));
  return {
    rows: ranked.slice(0, 5),
    known,
    unknown: active - known,
    kinds: byRegion.size,
    topSharePercent: ranked[0]?.sharePercent ?? 0,
    myRegion,
    myRank: myIndex >= 0 ? myIndex + 1 : null,
    quiet: known === 0,
  };
}

// --- 5. Challenge check-in photo authors ------------------------------

export type CheckinPhotoAuthorRow = {
  userId: string;
  displayName: string;
  photos: number;
  cheers: number;
  latestAt: string;
  mine: boolean;
};

export type CheckinPhotoAuthors = {
  rows: CheckinPhotoAuthorRow[];
  photos: number;
  authors: number;
  cheeredPhotos: number;
  myPhotos: number;
  quiet: boolean;
};

export function summarizeCheckinPhotoAuthors(input: {
  checkins: {
    id: string; userId: string; displayName: string;
    photoUrl: string | null; createdAt: string;
    mine: boolean; reviewStatus: string;
  }[];
  cheerCounts: Record<string, number>;
}): CheckinPhotoAuthors {
  type Entry = {
    displayName: string; photos: number; cheers: number;
    latestAt: string; mine: boolean;
  };
  const byUser = new Map<string, Entry>();
  const seen = new Set<string>();
  let photos = 0;
  let cheeredPhotos = 0;
  let myPhotos = 0;
  for (const checkin of input.checkins) {
    if (!checkin.id || seen.has(checkin.id) || !checkin.photoUrl
      || checkin.reviewStatus === 'rejected'
      || !checkin.userId) continue;
    seen.add(checkin.id);
    photos += 1;
    if (checkin.mine) myPhotos += 1;
    const cheers = Math.max(
      0, input.cheerCounts[checkin.id] ?? 0);
    if (cheers > 0) cheeredPhotos += 1;
    const entry = byUser.get(checkin.userId) ?? {
      displayName: checkin.displayName, photos: 0, cheers: 0,
      latestAt: checkin.createdAt, mine: checkin.mine,
    };
    entry.photos += 1;
    entry.cheers += cheers;
    if (checkin.createdAt > entry.latestAt) {
      entry.latestAt = checkin.createdAt;
      entry.displayName = checkin.displayName;
    }
    byUser.set(checkin.userId, entry);
  }
  const rows = [...byUser.entries()]
    .map(([userId, entry]): CheckinPhotoAuthorRow => ({
      userId,
      displayName: entry.displayName,
      photos: entry.photos,
      cheers: entry.cheers,
      latestAt: entry.latestAt,
      mine: entry.mine,
    }))
    .sort((a, b) => b.photos - a.photos
      || b.cheers - a.cheers
      || b.latestAt.localeCompare(a.latestAt))
    .slice(0, 5);
  return {
    rows,
    photos,
    authors: byUser.size,
    cheeredPhotos,
    myPhotos,
    quiet: photos === 0,
  };
}

// --- 6. My saved topic summary ----------------------------------------

export type SavedTopicRow = {
  topic: string;
  posts: number;
  sharePercent: number;
  authors: number;
  photoPosts: number;
  reactions: number;
  latestPostId: string;
  latestAt: string;
};

export type SavedTopics = {
  rows: SavedTopicRow[];
  saved: number;
  withTopic: number;
  noTopic: number;
  kinds: number;
  topSharePercent: number;
  quiet: boolean;
};

export function summarizeSavedTopics(input: {
  posts: {
    id: string; authorId: string; topics: string[];
    imageUrls: string[]; likeCount: number;
    commentCount: number; createdAt: string; sample: boolean;
  }[];
}): SavedTopics {
  type Entry = {
    posts: number; authors: Set<string>; photoPosts: number;
    reactions: number; latestPostId: string; latestAt: string;
  };
  const byTopic = new Map<string, Entry>();
  const seen = new Set<string>();
  let saved = 0;
  let withTopic = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample) continue;
    seen.add(post.id);
    saved += 1;
    const topics = [...new Set(
      post.topics.map(norm).filter((topic) => topic !== ''))];
    if (topics.length === 0) continue;
    withTopic += 1;
    for (const topic of topics) {
      const entry = byTopic.get(topic) ?? {
        posts: 0, authors: new Set<string>(), photoPosts: 0,
        reactions: 0, latestPostId: post.id,
        latestAt: post.createdAt,
      };
      entry.posts += 1;
      if (post.authorId) entry.authors.add(post.authorId);
      if (post.imageUrls.length > 0) entry.photoPosts += 1;
      entry.reactions += Math.max(0, post.likeCount || 0)
        + Math.max(0, post.commentCount || 0);
      if (post.createdAt > entry.latestAt) {
        entry.latestAt = post.createdAt;
        entry.latestPostId = post.id;
      }
      byTopic.set(topic, entry);
    }
  }
  const rows = [...byTopic.entries()]
    .map(([topic, entry]): SavedTopicRow => ({
      topic,
      posts: entry.posts,
      sharePercent: withTopic === 0 ? 0
        : Math.round((entry.posts / withTopic) * 100),
      authors: entry.authors.size,
      photoPosts: entry.photoPosts,
      reactions: entry.reactions,
      latestPostId: entry.latestPostId,
      latestAt: entry.latestAt,
    }))
    .sort((a, b) => b.posts - a.posts
      || b.reactions - a.reactions
      || b.latestAt.localeCompare(a.latestAt))
    .slice(0, 5);
  return {
    rows,
    saved,
    withTopic,
    noTopic: saved - withTopic,
    kinds: byTopic.size,
    topSharePercent: rows[0]?.sharePercent ?? 0,
    quiet: withTopic === 0,
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch69AdminMetrics = {
  hashtagAuthorPosts30d: number | null;
  hashtagAuthorAuthors30d: number | null;
  hashtagAuthorTags30d: number | null;
  meetupTopicUpcoming: number | null;
  meetupTopicKindsUpcoming: number | null;
  meetupTopicGoingUpcoming: number | null;
  attendeeCommentComments30d: number | null;
  attendeeCommentCommenters30d: number | null;
  attendeeCommentReplies30d: number | null;
  groupRegionRankMembersKnown: number | null;
  groupRegionRankKinds: number | null;
  groupRegionRankGroups: number | null;
  checkinPhotoAuthorPhotos30d: number | null;
  checkinPhotoAuthorAuthors30d: number | null;
  checkinPhotoAuthorChallenges30d: number | null;
  savedTopicSaves: number | null;
  savedTopicMembers: number | null;
  savedTopicKinds: number | null;
};

export const BATCH69_ADMIN_UNAVAILABLE: Batch69AdminMetrics = {
  hashtagAuthorPosts30d: null,
  hashtagAuthorAuthors30d: null,
  hashtagAuthorTags30d: null,
  meetupTopicUpcoming: null,
  meetupTopicKindsUpcoming: null,
  meetupTopicGoingUpcoming: null,
  attendeeCommentComments30d: null,
  attendeeCommentCommenters30d: null,
  attendeeCommentReplies30d: null,
  groupRegionRankMembersKnown: null,
  groupRegionRankKinds: null,
  groupRegionRankGroups: null,
  checkinPhotoAuthorPhotos30d: null,
  checkinPhotoAuthorAuthors30d: null,
  checkinPhotoAuthorChallenges30d: null,
  savedTopicSaves: null,
  savedTopicMembers: null,
  savedTopicKinds: null,
};

export function summarizeBatch69AdminMetrics(input: {
  posts: {
    userId: string; body: string; createdAt: string;
  }[] | null;
  /** False when post bodies could not be read. */
  postBodyKnown: boolean;
  events: {
    id: string; topic: string; startsAt: string;
    seed: boolean;
  }[] | null;
  /** False when event topics could not be read. */
  eventTopicKnown: boolean;
  rsvps: { eventId: string; userId: string; status: string }[] | null;
  comments: {
    userId: string; parentId: string | null; createdAt: string;
  }[] | null;
  members: {
    communityId: string; userId: string; status: string;
    city: string; visibility: string | null;
  }[] | null;
  /** False when member cities could not be read. */
  memberCityKnown: boolean;
  checkins: {
    challengeId: string; userId: string; hasPhoto: boolean;
    createdAt: string; reviewStatus: string;
  }[] | null;
  /** False when check-in photos could not be read. */
  checkinPhotoKnown: boolean;
  saved: { userId: string; postId: string }[] | null;
  postTopics: { postId: string; topic: string }[] | null;
  now?: Date;
}): Batch69AdminMetrics {
  const now = input.now ?? new Date();
  const since30 = now.getTime() - 30 * DAY_MS;

  let hashtagAuthorPosts30d: number | null = null;
  let hashtagAuthorAuthors30d: number | null = null;
  let hashtagAuthorTags30d: number | null = null;
  if (input.posts !== null && input.postBodyKnown) {
    let count = 0;
    const authors = new Set<string>();
    const tags = new Set<string>();
    for (const post of input.posts) {
      const time = timeOf(post.createdAt);
      if (!Number.isFinite(time) || time < since30
        || time > now.getTime()) continue;
      const found = extractHashtags(post.body ?? '');
      if (found.length === 0) continue;
      count += 1;
      if (post.userId) authors.add(post.userId);
      for (const tag of found) tags.add(tag.toLowerCase());
    }
    hashtagAuthorPosts30d = count;
    hashtagAuthorAuthors30d = authors.size;
    hashtagAuthorTags30d = tags.size;
  }

  const upcomingEvents = new Set<string>();
  let meetupTopicUpcoming: number | null = null;
  let meetupTopicKindsUpcoming: number | null = null;
  let meetupTopicGoingUpcoming: number | null = null;
  if (input.events !== null) {
    const kinds = new Set<string>();
    for (const event of input.events) {
      if (!event.id || upcomingEvents.has(event.id)
        || event.seed) continue;
      const time = timeOf(event.startsAt);
      if (!Number.isFinite(time) || time < now.getTime()) continue;
      upcomingEvents.add(event.id);
      if (norm(event.topic) !== '') kinds.add(norm(event.topic));
    }
    meetupTopicUpcoming = upcomingEvents.size;
    if (input.eventTopicKnown) {
      meetupTopicKindsUpcoming = kinds.size;
    }
    if (input.rsvps !== null) {
      const going = new Set<string>();
      for (const rsvp of input.rsvps) {
        if (rsvp.status !== 'going' || !rsvp.userId
          || !upcomingEvents.has(rsvp.eventId)) continue;
        going.add(`${rsvp.eventId}:${rsvp.userId}`);
      }
      meetupTopicGoingUpcoming = going.size;
    }
  }

  let attendeeCommentComments30d: number | null = null;
  let attendeeCommentCommenters30d: number | null = null;
  let attendeeCommentReplies30d: number | null = null;
  if (input.comments !== null && input.rsvps !== null) {
    const goingUsers = new Set<string>();
    for (const rsvp of input.rsvps) {
      if (rsvp.status === 'going' && rsvp.userId) {
        goingUsers.add(rsvp.userId);
      }
    }
    let count = 0;
    let replies = 0;
    const commenters = new Set<string>();
    for (const comment of input.comments) {
      if (!goingUsers.has(comment.userId)) continue;
      const time = timeOf(comment.createdAt);
      if (!Number.isFinite(time) || time < since30
        || time > now.getTime()) continue;
      count += 1;
      if (comment.parentId) replies += 1;
      commenters.add(comment.userId);
    }
    attendeeCommentComments30d = count;
    attendeeCommentCommenters30d = commenters.size;
    attendeeCommentReplies30d = replies;
  }

  let groupRegionRankMembersKnown: number | null = null;
  let groupRegionRankKinds: number | null = null;
  let groupRegionRankGroups: number | null = null;
  if (input.members !== null && input.memberCityKnown) {
    const seen = new Set<string>();
    const kinds = new Set<string>();
    const groups = new Set<string>();
    let known = 0;
    for (const member of input.members) {
      if (member.status !== 'active' || !member.userId) continue;
      const pair = `${member.communityId}:${member.userId}`;
      if (seen.has(pair)) continue;
      seen.add(pair);
      const city = (member.city ?? '').trim();
      if (city === '' || member.visibility === 'private') continue;
      known += 1;
      kinds.add(norm(city));
      if (member.communityId) groups.add(member.communityId);
    }
    groupRegionRankMembersKnown = known;
    groupRegionRankKinds = kinds.size;
    groupRegionRankGroups = groups.size;
  }

  let checkinPhotoAuthorPhotos30d: number | null = null;
  let checkinPhotoAuthorAuthors30d: number | null = null;
  let checkinPhotoAuthorChallenges30d: number | null = null;
  if (input.checkins !== null && input.checkinPhotoKnown) {
    let count = 0;
    const authors = new Set<string>();
    const challenges = new Set<string>();
    for (const checkin of input.checkins) {
      if (!checkin.hasPhoto
        || checkin.reviewStatus === 'rejected') continue;
      const time = timeOf(checkin.createdAt);
      if (!Number.isFinite(time) || time < since30
        || time > now.getTime()) continue;
      count += 1;
      if (checkin.userId) authors.add(checkin.userId);
      if (checkin.challengeId) challenges.add(checkin.challengeId);
    }
    checkinPhotoAuthorPhotos30d = count;
    checkinPhotoAuthorAuthors30d = authors.size;
    checkinPhotoAuthorChallenges30d = challenges.size;
  }

  let savedTopicSaves: number | null = null;
  let savedTopicMembers: number | null = null;
  let savedTopicKinds: number | null = null;
  if (input.saved !== null) {
    const pairs = new Set<string>();
    const members = new Set<string>();
    const savedPostIds = new Set<string>();
    for (const row of input.saved) {
      if (!row.userId || !row.postId) continue;
      const pair = `${row.userId}:${row.postId}`;
      if (pairs.has(pair)) continue;
      pairs.add(pair);
      members.add(row.userId);
      savedPostIds.add(row.postId);
    }
    savedTopicSaves = pairs.size;
    savedTopicMembers = members.size;
    if (input.postTopics !== null) {
      const kinds = new Set<string>();
      for (const row of input.postTopics) {
        if (!savedPostIds.has(row.postId)) continue;
        if (norm(row.topic) !== '') kinds.add(norm(row.topic));
      }
      savedTopicKinds = kinds.size;
    }
  }

  return {
    hashtagAuthorPosts30d,
    hashtagAuthorAuthors30d,
    hashtagAuthorTags30d,
    meetupTopicUpcoming,
    meetupTopicKindsUpcoming,
    meetupTopicGoingUpcoming,
    attendeeCommentComments30d,
    attendeeCommentCommenters30d,
    attendeeCommentReplies30d,
    groupRegionRankMembersKnown,
    groupRegionRankKinds,
    groupRegionRankGroups,
    checkinPhotoAuthorPhotos30d,
    checkinPhotoAuthorAuthors30d,
    checkinPhotoAuthorChallenges30d,
    savedTopicSaves,
    savedTopicMembers,
    savedTopicKinds,
  };
}
