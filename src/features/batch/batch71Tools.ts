/**
 * Batch unit 71 pure logic, six units in one PR, no migration:
 * 1. Feed photo author summary: authors ranked by photo
 *    posts in the loaded feed. Sample and scheduled posts
 *    never count.
 * 2. Explore meetup category ranking: upcoming real meetups
 *    ranked by category demand (going plus waitlist),
 *    not just supply. Sample and seed meetups never count.
 * 3. Attendee interest ranking: declared interests ranked
 *    by how many attendees share them, with the pair count
 *    and whether I declared the interest too. Interests an
 *    attendee did not declare are never guessed.
 * 4. Group member activity trend: board posts, authors and
 *    joins in four weekly buckets against the prior four
 *    weeks, from the loaded board and roster.
 * 5. Challenge check-in weekly trend: check-ins, members
 *    and photo check-ins in four weekly buckets against
 *    the prior four weeks. Rejected check-ins never count.
 * 6. My follower weekly summary: new active followers in
 *    the last 7 days against the prior 7, pending requests
 *    and mutual follows. Unreadable rows keep the panel
 *    hidden instead of claiming zero.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles and
 * bodies are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

// --- 1. Feed photo author summary -------------------------------------

export type PhotoAuthorRow = {
  authorId: string;
  displayName: string;
  photoPosts: number;
  photos: number;
  reactions: number;
  last7d: number;
  multiPhoto: number;
  sharePercent: number;
  latestAt: string;
};

export type PhotoAuthors = {
  rows: PhotoAuthorRow[];
  photoPosts: number;
  photos: number;
  authors: number;
  last7d: number;
  topSharePercent: number;
  quiet: boolean;
};

export function summarizePhotoAuthors(input: {
  posts: {
    id: string; authorId: string; displayName: string;
    imageUrls: string[]; likeCount: number; commentCount: number;
    createdAt: string; sample: boolean; scheduledAt?: string | null;
  }[];
  now?: Date;
}): PhotoAuthors {
  const now = input.now ?? new Date();
  const since7 = now.getTime() - 7 * DAY_MS;
  type Entry = Omit<PhotoAuthorRow, 'sharePercent'>;
  const byAuthor = new Map<string, Entry>();
  const seen = new Set<string>();
  let photoPosts = 0;
  let photos = 0;
  let last7d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id) || post.sample
      || post.scheduledAt || post.imageUrls.length === 0) continue;
    seen.add(post.id);
    photoPosts += 1;
    photos += post.imageUrls.length;
    const time = timeOf(post.createdAt);
    const recent = Number.isFinite(time) && time >= since7
      && time <= now.getTime();
    if (recent) last7d += 1;
    const entry = byAuthor.get(post.authorId) ?? {
      authorId: post.authorId,
      displayName: post.displayName,
      photoPosts: 0, photos: 0, reactions: 0,
      last7d: 0, multiPhoto: 0, latestAt: post.createdAt,
    };
    entry.photoPosts += 1;
    entry.photos += post.imageUrls.length;
    entry.reactions += Math.max(0, post.likeCount || 0)
      + Math.max(0, post.commentCount || 0);
    if (recent) entry.last7d += 1;
    if (post.imageUrls.length > 1) entry.multiPhoto += 1;
    if (post.createdAt > entry.latestAt) entry.latestAt = post.createdAt;
    byAuthor.set(post.authorId, entry);
  }
  const rows = [...byAuthor.values()]
    .map((entry): PhotoAuthorRow => ({
      ...entry,
      sharePercent: photoPosts === 0 ? 0
        : Math.round((entry.photoPosts / photoPosts) * 100),
    }))
    .sort((a, b) => b.photoPosts - a.photoPosts
      || b.reactions - a.reactions
      || b.latestAt.localeCompare(a.latestAt))
    .slice(0, 5);
  return {
    rows,
    photoPosts,
    photos,
    authors: byAuthor.size,
    last7d,
    topSharePercent: rows[0]?.sharePercent ?? 0,
    quiet: photoPosts === 0,
  };
}

// --- 2. Explore meetup category ranking -------------------------------

export type MeetupCategoryRankRow = {
  topic: string;
  meetups: number;
  going: number;
  waitlisted: number;
  demand: number;
  avgGoing: number;
  free: number;
  soon7d: number;
  seatsLeft: number | null;
  nextId: string;
  nextTitle: string;
  nextStartsAt: string;
};

export type MeetupCategoryRank = {
  rows: MeetupCategoryRankRow[];
  meetups: number;
  kinds: number;
  going: number;
  waitlisted: number;
  quiet: boolean;
};

export function summarizeMeetupCategoryRank(input: {
  meetups: {
    id: string; topic: string; title: string; startsAt: string;
    capacity: number | null; priceKrw: number;
    goingCount: number; waitlistCount: number;
    sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): MeetupCategoryRank {
  const now = input.now ?? new Date();
  const soonLimit = now.getTime() + 7 * DAY_MS;
  type Entry = {
    topic: string; meetups: number; going: number;
    waitlisted: number; free: number; soon7d: number;
    seatsLeft: number; seatsKnown: boolean;
    nextId: string; nextTitle: string; nextStartsAt: string;
  };
  const byTopic = new Map<string, Entry>();
  const seen = new Set<string>();
  let meetups = 0;
  let going = 0;
  let waitlisted = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    seen.add(meetup.id);
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()) continue;
    const topic = norm(meetup.topic) || 'other';
    meetups += 1;
    going += Math.max(0, meetup.goingCount);
    waitlisted += Math.max(0, meetup.waitlistCount);
    const entry = byTopic.get(topic) ?? {
      topic, meetups: 0, going: 0, waitlisted: 0, free: 0,
      soon7d: 0, seatsLeft: 0, seatsKnown: false,
      nextId: meetup.id, nextTitle: meetup.title,
      nextStartsAt: meetup.startsAt,
    };
    entry.meetups += 1;
    entry.going += Math.max(0, meetup.goingCount);
    entry.waitlisted += Math.max(0, meetup.waitlistCount);
    if (meetup.priceKrw <= 0) entry.free += 1;
    if (time <= soonLimit) entry.soon7d += 1;
    if (meetup.capacity !== null && meetup.capacity > 0) {
      entry.seatsKnown = true;
      entry.seatsLeft += Math.max(
        0, meetup.capacity - Math.max(0, meetup.goingCount));
    }
    if (meetup.startsAt < entry.nextStartsAt) {
      entry.nextId = meetup.id;
      entry.nextTitle = meetup.title;
      entry.nextStartsAt = meetup.startsAt;
    }
    byTopic.set(topic, entry);
  }
  const rows = [...byTopic.values()]
    .map((entry): MeetupCategoryRankRow => ({
      topic: entry.topic,
      meetups: entry.meetups,
      going: entry.going,
      waitlisted: entry.waitlisted,
      demand: entry.going + entry.waitlisted * 2,
      avgGoing: entry.meetups === 0 ? 0
        : Math.round((entry.going / entry.meetups) * 10) / 10,
      free: entry.free,
      soon7d: entry.soon7d,
      seatsLeft: entry.seatsKnown ? entry.seatsLeft : null,
      nextId: entry.nextId,
      nextTitle: entry.nextTitle,
      nextStartsAt: entry.nextStartsAt,
    }))
    .sort((a, b) => b.demand - a.demand
      || b.meetups - a.meetups
      || a.nextStartsAt.localeCompare(b.nextStartsAt))
    .slice(0, 5);
  return {
    rows,
    meetups,
    kinds: byTopic.size,
    going,
    waitlisted,
    quiet: meetups === 0,
  };
}

// --- 3. Attendee interest ranking -------------------------------------

export type AttendeeInterestRankRow = {
  interest: string;
  attendees: number;
  sharePercent: number;
  pairs: number;
  mine: boolean;
};

export type AttendeeInterestRank = {
  rows: AttendeeInterestRankRow[];
  attendees: number;
  withInterests: number;
  kinds: number;
  sharedKinds: number;
  quiet: boolean;
};

export function summarizeAttendeeInterestRank(input: {
  attendees: { userId: string; interests: string[] }[];
  myInterests: string[];
}): AttendeeInterestRank {
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  const counts = new Map<string, number>();
  const seen = new Set<string>();
  let attendees = 0;
  let withInterests = 0;
  for (const attendee of input.attendees) {
    if (!attendee.userId || seen.has(attendee.userId)) continue;
    seen.add(attendee.userId);
    attendees += 1;
    const interests = [...new Set(
      attendee.interests.map(norm).filter(Boolean))];
    if (interests.length > 0) withInterests += 1;
    for (const interest of interests) {
      counts.set(interest, (counts.get(interest) ?? 0) + 1);
    }
  }
  const rows = [...counts.entries()]
    .map(([interest, count]): AttendeeInterestRankRow => ({
      interest,
      attendees: count,
      sharePercent: attendees === 0 ? 0
        : Math.round((count / attendees) * 100),
      pairs: (count * (count - 1)) / 2,
      mine: mine.has(interest),
    }))
    .sort((a, b) => b.attendees - a.attendees
      || Number(b.mine) - Number(a.mine)
      || a.interest.localeCompare(b.interest))
    .slice(0, 5);
  return {
    rows,
    attendees,
    withInterests,
    kinds: counts.size,
    sharedKinds: [...counts.values()].filter((c) => c >= 2).length,
    quiet: withInterests === 0,
  };
}

// --- 4. Group member activity trend -----------------------------------

export type GroupActivityWeek = {
  weeksAgo: number;
  posts: number;
  authors: number;
  joins: number;
};

export type GroupMemberActivityTrend = {
  weeks: GroupActivityWeek[];
  posts28d: number;
  postsPrior28d: number;
  authors28d: number;
  joins28d: number;
  direction: 'up' | 'down' | 'flat' | 'unknown';
  quiet: boolean;
};

export function summarizeGroupMemberActivityTrend(input: {
  members: {
    userId: string; status: string; joinedAt?: string | null;
  }[];
  posts: {
    id: string; userId: string; kind: string; createdAt: string;
  }[];
  now?: Date;
}): GroupMemberActivityTrend {
  const now = input.now ?? new Date();
  const buckets = Array.from({ length: 8 }, () => ({
    posts: 0, authors: new Set<string>(), joins: 0,
  }));
  const seenPosts = new Set<string>();
  for (const post of input.posts) {
    if (!post.id || seenPosts.has(post.id)
      || post.kind === 'announcement') continue;
    seenPosts.add(post.id);
    const time = timeOf(post.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const weeksAgo = Math.floor((now.getTime() - time) / (7 * DAY_MS));
    if (weeksAgo >= 8) continue;
    buckets[weeksAgo].posts += 1;
    if (post.userId) buckets[weeksAgo].authors.add(post.userId);
  }
  const seenMembers = new Set<string>();
  for (const member of input.members) {
    if (!member.userId || seenMembers.has(member.userId)
      || member.status !== 'active' || !member.joinedAt) continue;
    seenMembers.add(member.userId);
    const time = timeOf(member.joinedAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const weeksAgo = Math.floor((now.getTime() - time) / (7 * DAY_MS));
    if (weeksAgo < 8) buckets[weeksAgo].joins += 1;
  }
  const weeks = buckets.slice(0, 4).map((bucket, weeksAgo) => ({
    weeksAgo,
    posts: bucket.posts,
    authors: bucket.authors.size,
    joins: bucket.joins,
  }));
  const posts28d = weeks.reduce((sum, week) => sum + week.posts, 0);
  const postsPrior28d = buckets.slice(4)
    .reduce((sum, bucket) => sum + bucket.posts, 0);
  const authors28d = new Set(
    buckets.slice(0, 4).flatMap((bucket) => [...bucket.authors])).size;
  const joins28d = weeks.reduce((sum, week) => sum + week.joins, 0);
  const direction = posts28d === 0 && postsPrior28d === 0
    ? 'unknown' as const
    : posts28d > postsPrior28d ? 'up' as const
      : posts28d < postsPrior28d ? 'down' as const
        : 'flat' as const;
  return {
    weeks,
    posts28d,
    postsPrior28d,
    authors28d,
    joins28d,
    direction,
    quiet: posts28d === 0 && joins28d === 0,
  };
}

// --- 5. Challenge check-in weekly trend -------------------------------

export type CheckinWeek = {
  weeksAgo: number;
  checkins: number;
  members: number;
  photoCheckins: number;
};

export type CheckinWeeklyTrend = {
  weeks: CheckinWeek[];
  checkins28d: number;
  checkinsPrior28d: number;
  members28d: number;
  photo28d: number;
  bestWeeksAgo: number | null;
  direction: 'up' | 'down' | 'flat' | 'unknown';
  quiet: boolean;
};

export function summarizeCheckinWeeklyTrend(input: {
  checkins: {
    userId: string; createdAt: string;
    photoUrl: string | null; reviewStatus: string;
  }[];
  now?: Date;
}): CheckinWeeklyTrend {
  const now = input.now ?? new Date();
  const buckets = Array.from({ length: 8 }, () => ({
    checkins: 0, members: new Set<string>(), photoCheckins: 0,
  }));
  for (const checkin of input.checkins) {
    if (checkin.reviewStatus === 'rejected') continue;
    const time = timeOf(checkin.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const weeksAgo = Math.floor((now.getTime() - time) / (7 * DAY_MS));
    if (weeksAgo >= 8) continue;
    buckets[weeksAgo].checkins += 1;
    if (checkin.userId) buckets[weeksAgo].members.add(checkin.userId);
    if (checkin.photoUrl) buckets[weeksAgo].photoCheckins += 1;
  }
  const weeks = buckets.slice(0, 4).map((bucket, weeksAgo) => ({
    weeksAgo,
    checkins: bucket.checkins,
    members: bucket.members.size,
    photoCheckins: bucket.photoCheckins,
  }));
  const checkins28d = weeks.reduce((sum, week) => sum + week.checkins, 0);
  const checkinsPrior28d = buckets.slice(4)
    .reduce((sum, bucket) => sum + bucket.checkins, 0);
  const members28d = new Set(
    buckets.slice(0, 4).flatMap((bucket) => [...bucket.members])).size;
  const photo28d = weeks.reduce(
    (sum, week) => sum + week.photoCheckins, 0);
  let bestWeeksAgo: number | null = null;
  let best = 0;
  for (const week of weeks) {
    if (week.checkins > best) {
      best = week.checkins;
      bestWeeksAgo = week.weeksAgo;
    }
  }
  const direction = checkins28d === 0 && checkinsPrior28d === 0
    ? 'unknown' as const
    : checkins28d > checkinsPrior28d ? 'up' as const
      : checkins28d < checkinsPrior28d ? 'down' as const
        : 'flat' as const;
  return {
    weeks,
    checkins28d,
    checkinsPrior28d,
    members28d,
    photo28d,
    bestWeeksAgo,
    direction,
    quiet: checkins28d === 0,
  };
}

// --- 6. My follower weekly summary ------------------------------------

export type MyFollowerWeek = {
  total: number;
  new7d: number;
  prior7d: number;
  today: number;
  pending: number;
  mutual: number;
  mutualNew7d: number;
  direction: 'up' | 'down' | 'flat' | 'unknown';
  quiet: boolean;
};

export function summarizeMyFollowerWeek(input: {
  followers: {
    followerId: string; status: string; createdAt: string;
  }[] | null;
  followingIds: string[] | null;
  now?: Date;
}): MyFollowerWeek {
  const empty: MyFollowerWeek = {
    total: 0, new7d: 0, prior7d: 0, today: 0, pending: 0,
    mutual: 0, mutualNew7d: 0, direction: 'unknown', quiet: true,
  };
  if (input.followers === null) return empty;
  const now = input.now ?? new Date();
  const since7 = now.getTime() - 7 * DAY_MS;
  const since14 = now.getTime() - 14 * DAY_MS;
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const following = input.followingIds === null
    ? null : new Set(input.followingIds);
  const seen = new Set<string>();
  let total = 0;
  let new7d = 0;
  let prior7d = 0;
  let today = 0;
  let pending = 0;
  let mutual = 0;
  let mutualNew7d = 0;
  for (const row of input.followers) {
    if (!row.followerId || seen.has(row.followerId)) continue;
    seen.add(row.followerId);
    if (row.status === 'pending') {
      pending += 1;
      continue;
    }
    if (row.status !== 'active') continue;
    total += 1;
    const isMutual = following !== null && following.has(row.followerId);
    if (isMutual) mutual += 1;
    const time = timeOf(row.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    if (time >= since7) {
      new7d += 1;
      if (isMutual) mutualNew7d += 1;
      if (time >= startOfToday.getTime()) today += 1;
    } else if (time >= since14) {
      prior7d += 1;
    }
  }
  const direction = new7d === 0 && prior7d === 0
    ? 'unknown' as const
    : new7d > prior7d ? 'up' as const
      : new7d < prior7d ? 'down' as const
        : 'flat' as const;
  return {
    total, new7d, prior7d, today, pending,
    mutual, mutualNew7d, direction,
    quiet: total === 0 && pending === 0,
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch71AdminMetrics = {
  photoAuthorPosts30d: number | null;
  photoAuthorAuthors30d: number | null;
  photoAuthorPhotos30d: number | null;
  meetupCategoryUpcoming: number | null;
  meetupCategoryKinds: number | null;
  meetupCategoryGoing: number | null;
  attendeeInterestMeetups: number | null;
  attendeeInterestAttendees: number | null;
  attendeeInterestKinds: number | null;
  groupTrendBoardPosts28d: number | null;
  groupTrendAuthors28d: number | null;
  groupTrendGroups28d: number | null;
  checkinWeekCheckins28d: number | null;
  checkinWeekMembers28d: number | null;
  checkinWeekChallenges28d: number | null;
  followerWeekNew7d: number | null;
  followerWeekMembers7d: number | null;
  followerWeekPending: number | null;
};

export const BATCH71_ADMIN_UNAVAILABLE: Batch71AdminMetrics = {
  photoAuthorPosts30d: null,
  photoAuthorAuthors30d: null,
  photoAuthorPhotos30d: null,
  meetupCategoryUpcoming: null,
  meetupCategoryKinds: null,
  meetupCategoryGoing: null,
  attendeeInterestMeetups: null,
  attendeeInterestAttendees: null,
  attendeeInterestKinds: null,
  groupTrendBoardPosts28d: null,
  groupTrendAuthors28d: null,
  groupTrendGroups28d: null,
  checkinWeekCheckins28d: null,
  checkinWeekMembers28d: null,
  checkinWeekChallenges28d: null,
  followerWeekNew7d: null,
  followerWeekMembers7d: null,
  followerWeekPending: null,
};

export function summarizeBatch71AdminMetrics(input: {
  posts: { id: string; userId: string; createdAt: string }[] | null;
  media: { postId: string; createdAt: string }[] | null;
  events: {
    id: string; topic: string; startsAt: string; seed: boolean;
  }[] | null;
  rsvps: { eventId: string; userId: string; status: string }[] | null;
  profiles: { id: string; interests: string[] }[] | null;
  boardPosts: {
    communityId: string; userId: string; createdAt: string;
  }[] | null;
  checkins: {
    challengeId: string; userId: string;
    createdAt: string; reviewStatus: string;
  }[] | null;
  follows: {
    followerId: string; followedId: string;
    status: string; createdAt: string;
  }[] | null;
  now?: Date;
}): Batch71AdminMetrics {
  const now = input.now ?? new Date();
  const since30 = now.getTime() - 30 * DAY_MS;
  const since28 = now.getTime() - 28 * DAY_MS;
  const since7 = now.getTime() - 7 * DAY_MS;
  const inWindow = (value: string, since: number) => {
    const time = timeOf(value);
    return Number.isFinite(time) && time >= since
      && time <= now.getTime();
  };

  let photoAuthorPosts30d: number | null = null;
  let photoAuthorAuthors30d: number | null = null;
  let photoAuthorPhotos30d: number | null = null;
  if (input.posts !== null && input.media !== null) {
    const authorByPost = new Map<string, string>();
    for (const post of input.posts) {
      if (post.id && inWindow(post.createdAt, since30)
        && !authorByPost.has(post.id)) {
        authorByPost.set(post.id, post.userId);
      }
    }
    const photoPosts = new Set<string>();
    const authors = new Set<string>();
    let photos = 0;
    for (const row of input.media) {
      if (!authorByPost.has(row.postId)) continue;
      photos += 1;
      photoPosts.add(row.postId);
      const author = authorByPost.get(row.postId);
      if (author) authors.add(author);
    }
    photoAuthorPosts30d = photoPosts.size;
    photoAuthorAuthors30d = authors.size;
    photoAuthorPhotos30d = photos;
  }

  let meetupCategoryUpcoming: number | null = null;
  let meetupCategoryKinds: number | null = null;
  let meetupCategoryGoing: number | null = null;
  let attendeeInterestMeetups: number | null = null;
  let attendeeInterestAttendees: number | null = null;
  let attendeeInterestKinds: number | null = null;
  if (input.events !== null) {
    const upcoming = new Map<string, string>();
    const kinds = new Set<string>();
    for (const event of input.events) {
      if (!event.id || event.seed || upcoming.has(event.id)) continue;
      const time = timeOf(event.startsAt);
      if (!Number.isFinite(time) || time < now.getTime()) continue;
      upcoming.set(event.id, norm(event.topic) || 'other');
      kinds.add(norm(event.topic) || 'other');
    }
    meetupCategoryUpcoming = upcoming.size;
    meetupCategoryKinds = kinds.size;
    if (input.rsvps !== null) {
      const going = new Set<string>();
      const goingByEvent = new Map<string, Set<string>>();
      for (const rsvp of input.rsvps) {
        if (rsvp.status !== 'going' || !rsvp.userId
          || !upcoming.has(rsvp.eventId)) continue;
        going.add(`${rsvp.eventId}:${rsvp.userId}`);
        const set = goingByEvent.get(rsvp.eventId) ?? new Set<string>();
        set.add(rsvp.userId);
        goingByEvent.set(rsvp.eventId, set);
      }
      meetupCategoryGoing = going.size;
      if (input.profiles !== null) {
        const interestsById = new Map<string, string[]>();
        for (const profile of input.profiles) {
          if (profile.id && !interestsById.has(profile.id)) {
            interestsById.set(profile.id, profile.interests);
          }
        }
        let meetups = 0;
        const attendees = new Set<string>();
        const interestKinds = new Set<string>();
        for (const members of goingByEvent.values()) {
          let withInterests = 0;
          for (const userId of members) {
            const interests = (interestsById.get(userId) ?? [])
              .map(norm).filter(Boolean);
            if (interests.length === 0) continue;
            withInterests += 1;
            attendees.add(userId);
            for (const interest of interests) interestKinds.add(interest);
          }
          if (withInterests >= 2) meetups += 1;
        }
        attendeeInterestMeetups = meetups;
        attendeeInterestAttendees = attendees.size;
        attendeeInterestKinds = interestKinds.size;
      }
    }
  }

  let groupTrendBoardPosts28d: number | null = null;
  let groupTrendAuthors28d: number | null = null;
  let groupTrendGroups28d: number | null = null;
  if (input.boardPosts !== null) {
    let count = 0;
    const authors = new Set<string>();
    const groups = new Set<string>();
    for (const post of input.boardPosts) {
      if (!inWindow(post.createdAt, since28)) continue;
      count += 1;
      if (post.userId) authors.add(post.userId);
      if (post.communityId) groups.add(post.communityId);
    }
    groupTrendBoardPosts28d = count;
    groupTrendAuthors28d = authors.size;
    groupTrendGroups28d = groups.size;
  }

  let checkinWeekCheckins28d: number | null = null;
  let checkinWeekMembers28d: number | null = null;
  let checkinWeekChallenges28d: number | null = null;
  if (input.checkins !== null) {
    let count = 0;
    const members = new Set<string>();
    const challenges = new Set<string>();
    for (const checkin of input.checkins) {
      if (checkin.reviewStatus === 'rejected'
        || !inWindow(checkin.createdAt, since28)) continue;
      count += 1;
      if (checkin.userId) members.add(checkin.userId);
      if (checkin.challengeId) challenges.add(checkin.challengeId);
    }
    checkinWeekCheckins28d = count;
    checkinWeekMembers28d = members.size;
    checkinWeekChallenges28d = challenges.size;
  }

  let followerWeekNew7d: number | null = null;
  let followerWeekMembers7d: number | null = null;
  let followerWeekPending: number | null = null;
  if (input.follows !== null) {
    let count = 0;
    let pending = 0;
    const members = new Set<string>();
    const seen = new Set<string>();
    for (const row of input.follows) {
      const key = `${row.followerId}:${row.followedId}`;
      if (!row.followerId || !row.followedId || seen.has(key)) continue;
      seen.add(key);
      if (row.status === 'pending') pending += 1;
      if (row.status !== 'active'
        || !inWindow(row.createdAt, since7)) continue;
      count += 1;
      members.add(row.followedId);
    }
    followerWeekNew7d = count;
    followerWeekMembers7d = members.size;
    followerWeekPending = pending;
  }

  return {
    photoAuthorPosts30d,
    photoAuthorAuthors30d,
    photoAuthorPhotos30d,
    meetupCategoryUpcoming,
    meetupCategoryKinds,
    meetupCategoryGoing,
    attendeeInterestMeetups,
    attendeeInterestAttendees,
    attendeeInterestKinds,
    groupTrendBoardPosts28d,
    groupTrendAuthors28d,
    groupTrendGroups28d,
    checkinWeekCheckins28d,
    checkinWeekMembers28d,
    checkinWeekChallenges28d,
    followerWeekNew7d,
    followerWeekMembers7d,
    followerWeekPending,
  };
}
