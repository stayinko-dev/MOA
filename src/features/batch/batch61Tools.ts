/**
 * Batch unit 61 pure logic, six units in one PR, no migration:
 * 1. Home following new posts: posts from members I follow
 *    in the feed already loaded, today / 7 days vs the week
 *    before. Samples, scheduled and my own posts never count.
 * 2. Explore weekend challenges: real challenges running,
 *    starting or ending on the upcoming weekend (the rest of
 *    it when today is already the weekend). Seeds never count.
 * 3. Meetup attendee roles: going attendees split by the
 *    host-community role already loaded (host / moderator /
 *    member), plus attendees whose role is not readable and
 *    the waitlist count. Unknown stays unknown, never guessed.
 * 4. Group board photo collection: board photos already
 *    loaded, by author / category / recency, with the newest
 *    photos to open in the existing viewer.
 * 5. Challenge cheer highlights: newest / most-cheered /
 *    most-detailed cheers from the thread already loaded.
 *    Bodies are shown truncated exactly as written.
 * 6. My post reactions: likes and comments on my own posts
 *    already loaded, totals, averages, the best post and the
 *    last 30 days vs the 30 before.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles and bodies
 * are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function dayNumber(key: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(key ?? '');
  if (!match) return null;
  return Math.floor(Date.UTC(
    Number(match[1]), Number(match[2]) - 1, Number(match[3])) / DAY_MS);
}

function localDayOf(time: number): number {
  const date = new Date(time);
  return Math.floor(Date.UTC(
    date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

function excerptOf(body: string): string {
  const text = body.trim().replace(/\s+/g, ' ');
  return text.length > 80 ? `${text.slice(0, 80)}…` : text;
}

// --- 1. Home following new posts --------------------------------------

export type FollowingFreshRow = {
  id: string;
  displayName: string;
  excerpt: string;
  createdAt: string;
  hasPhoto: boolean;
  reactions: number;
};

export type FollowingFresh = {
  rows: FollowingFreshRow[];
  total7d: number;
  today: number;
  authors7d: number;
  photo7d: number;
  reactions7d: number;
  previous7d: number;
  quiet: boolean;
};

export function summarizeFollowingFresh(input: {
  posts: {
    id: string; authorId: string; displayName: string;
    body: string; createdAt: string; likeCount: number;
    commentCount: number; imageUrls: string[]; mine: boolean;
    sample: boolean; scheduledAt: string | null;
  }[];
  followingIds: string[];
  now?: Date;
}): FollowingFresh {
  const now = input.now ?? new Date();
  const today = localDayOf(now.getTime());
  const following = new Set(input.followingIds.filter(Boolean));
  const valid = input.posts.filter((post) => !post.mine
    && !post.sample && !post.scheduledAt
    && following.has(post.authorId)
    && Number.isFinite(timeOf(post.createdAt))
    && timeOf(post.createdAt) <= now.getTime());
  const recent = valid.filter(
    (post) => timeOf(post.createdAt) > now.getTime() - 7 * DAY_MS);
  const previous = valid.filter((post) =>
    timeOf(post.createdAt) > now.getTime() - 14 * DAY_MS
    && timeOf(post.createdAt) <= now.getTime() - 7 * DAY_MS);
  return {
    rows: [...recent]
      .sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt))
      .slice(0, 3)
      .map((post) => ({
        id: post.id,
        displayName: post.displayName,
        excerpt: excerptOf(post.body),
        createdAt: post.createdAt,
        hasPhoto: post.imageUrls.length > 0,
        reactions: Math.max(0, post.likeCount)
          + Math.max(0, post.commentCount),
      })),
    total7d: recent.length,
    today: recent.filter(
      (post) => localDayOf(timeOf(post.createdAt)) === today).length,
    authors7d: new Set(recent.map((post) => post.authorId)).size,
    photo7d: recent.filter(
      (post) => post.imageUrls.length > 0).length,
    reactions7d: recent.reduce((sum, post) => sum
      + Math.max(0, post.likeCount)
      + Math.max(0, post.commentCount), 0),
    previous7d: previous.length,
    quiet: recent.length === 0,
  };
}

// --- 2. Explore weekend challenges ------------------------------------

/** Saturday/Sunday day numbers of the upcoming weekend. When
 *  today is Saturday or Sunday the remaining weekend is used. */
export function weekendWindow(now: Date): { start: number; end: number } {
  const today = localDayOf(now.getTime());
  const weekday = new Date(now.getFullYear(), now.getMonth(),
    now.getDate()).getDay();
  if (weekday === 6) return { start: today, end: today + 1 };
  if (weekday === 0) return { start: today, end: today };
  const saturday = today + (6 - weekday);
  return { start: saturday, end: saturday + 1 };
}

export type WeekendChallengeRow = {
  id: string;
  title: string;
  topic: string;
  startsOn: string;
  endsOn: string;
  participantCount: number;
  joined: boolean;
  kind: 'starting' | 'ending' | 'running';
};

export type WeekendChallenges = {
  rows: WeekendChallengeRow[];
  total: number;
  starting: number;
  ending: number;
  running: number;
  participants: number;
  joined: number;
  topics: number;
  quiet: boolean;
};

export function summarizeWeekendChallenges(input: {
  challenges: {
    id: string; title: string; topic: string; startsOn: string;
    endsOn: string; participantCount: number; joined: boolean;
    seed?: boolean;
  }[];
  now?: Date;
}): WeekendChallenges {
  const now = input.now ?? new Date();
  const { start, end } = weekendWindow(now);
  const rows: WeekendChallengeRow[] = [];
  for (const challenge of input.challenges) {
    if (challenge.seed) continue;
    const starts = dayNumber(challenge.startsOn);
    const ends = dayNumber(challenge.endsOn);
    if (starts === null || ends === null || ends < start
      || starts > end) continue;
    rows.push({
      id: challenge.id,
      title: challenge.title,
      topic: challenge.topic,
      startsOn: challenge.startsOn,
      endsOn: challenge.endsOn,
      participantCount: Math.max(0, challenge.participantCount),
      joined: challenge.joined,
      kind: starts >= start && starts <= end ? 'starting'
        : ends >= start && ends <= end ? 'ending' : 'running',
    });
  }
  rows.sort((a, b) => b.participantCount - a.participantCount
    || a.startsOn.localeCompare(b.startsOn));
  return {
    rows: rows.slice(0, 4),
    total: rows.length,
    starting: rows.filter((row) => row.kind === 'starting').length,
    ending: rows.filter((row) => row.kind === 'ending').length,
    running: rows.filter((row) => row.kind === 'running').length,
    participants: rows.reduce(
      (sum, row) => sum + row.participantCount, 0),
    joined: rows.filter((row) => row.joined).length,
    topics: new Set(rows.map((row) => row.topic.trim())
      .filter(Boolean)).size,
    quiet: rows.length === 0,
  };
}

// --- 3. Meetup attendee roles -----------------------------------------

export type AttendeeRoles = {
  going: number;
  hosts: number;
  moderators: number;
  members: number;
  unknown: number;
  managers: number;
  managerSharePercent: number;
  waitlisted: number;
  quiet: boolean;
};

export function summarizeAttendeeRoles(input: {
  attendees: { userId: string }[];
  members: {
    userId: string; role: string; status: string;
  }[] | null;
  waitlistCount: number;
}): AttendeeRoles {
  const roleByUser = new Map<string, string>();
  for (const member of input.members ?? []) {
    if (member.status === 'active') {
      roleByUser.set(member.userId, member.role);
    }
  }
  const seen = new Set<string>();
  let hosts = 0;
  let moderators = 0;
  let members = 0;
  let unknown = 0;
  for (const attendee of input.attendees) {
    if (!attendee.userId || seen.has(attendee.userId)) continue;
    seen.add(attendee.userId);
    const role = roleByUser.get(attendee.userId);
    if (role === 'host') hosts += 1;
    else if (role === 'moderator') moderators += 1;
    else if (role === 'member') members += 1;
    else unknown += 1;
  }
  const going = seen.size;
  const managers = hosts + moderators;
  return {
    going,
    hosts,
    moderators,
    members,
    unknown,
    managers,
    managerSharePercent: going === 0 ? 0
      : Math.round((managers / going) * 100),
    waitlisted: Math.max(0, input.waitlistCount),
    quiet: going === 0,
  };
}

// --- 4. Group board photo collection ----------------------------------

export type BoardPhotoRow = {
  postId: string;
  photoUrl: string;
  displayName: string;
  createdAt: string;
  category: string;
};

export type BoardPhotoCollection = {
  rows: BoardPhotoRow[];
  total: number;
  authors: number;
  last30d: number;
  announcements: number;
  categories: { category: string; count: number }[];
  topAuthorSharePercent: number;
  quiet: boolean;
};

export function summarizeBoardPhotoCollection(input: {
  posts: {
    id: string; userId: string; displayName: string;
    createdAt: string; kind: string; category: string;
    photoUrl: string | null;
  }[];
  now?: Date;
}): BoardPhotoCollection {
  const now = input.now ?? new Date();
  const photos = input.posts.filter((post) => !!post.photoUrl
    && Number.isFinite(timeOf(post.createdAt))
    && timeOf(post.createdAt) <= now.getTime());
  const byAuthor = new Map<string, number>();
  const byCategory = new Map<string, number>();
  for (const post of photos) {
    if (post.userId) {
      byAuthor.set(post.userId, (byAuthor.get(post.userId) ?? 0) + 1);
    }
    const category = post.category.trim() || 'general';
    byCategory.set(category, (byCategory.get(category) ?? 0) + 1);
  }
  const topAuthor = Math.max(0, ...byAuthor.values());
  return {
    rows: [...photos]
      .sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt))
      .slice(0, 4)
      .map((post) => ({
        postId: post.id,
        photoUrl: post.photoUrl as string,
        displayName: post.displayName,
        createdAt: post.createdAt,
        category: post.category,
      })),
    total: photos.length,
    authors: byAuthor.size,
    last30d: photos.filter(
      (post) => timeOf(post.createdAt) > now.getTime() - 30 * DAY_MS,
    ).length,
    announcements: photos.filter(
      (post) => post.kind === 'announcement').length,
    categories: [...byCategory.entries()]
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count
        || a.category.localeCompare(b.category))
      .slice(0, 4),
    topAuthorSharePercent: photos.length === 0 ? 0
      : Math.round((topAuthor / photos.length) * 100),
    quiet: photos.length === 0,
  };
}

// --- 5. Challenge cheer highlights ------------------------------------

export type CheerHighlightKind = 'newest' | 'mostCheered' | 'detailed';

export type CheerHighlightRow = {
  kind: CheerHighlightKind;
  cheerId: string;
  checkinId: string;
  displayName: string;
  excerpt: string;
  createdAt: string;
  checkinCheers: number;
};

export type CheerHighlights = {
  rows: CheerHighlightRow[];
  total: number;
  last7d: number;
  cheerers7d: number;
  cheeredCheckins: number;
  coveragePercent: number;
  quiet: boolean;
};

export function summarizeCheerHighlights(input: {
  checkins: { id: string; reviewStatus: string | null }[];
  cheers: Record<string, {
    id: string; userId: string; displayName: string;
    body: string; createdAt: string;
  }[]>;
  now?: Date;
}): CheerHighlights {
  const now = input.now ?? new Date();
  const counted = new Set(input.checkins
    .filter((checkin) => checkin.reviewStatus !== 'rejected')
    .map((checkin) => checkin.id));
  const flat: {
    id: string; checkinId: string; userId: string;
    displayName: string; body: string; createdAt: string;
  }[] = [];
  for (const [checkinId, rows] of Object.entries(input.cheers)) {
    if (!counted.has(checkinId)) continue;
    for (const row of rows) {
      if (Number.isFinite(timeOf(row.createdAt))
        && timeOf(row.createdAt) <= now.getTime()) {
        flat.push({ ...row, checkinId });
      }
    }
  }
  const perCheckin = new Map<string, number>();
  for (const cheer of flat) {
    perCheckin.set(cheer.checkinId,
      (perCheckin.get(cheer.checkinId) ?? 0) + 1);
  }
  const recent = flat.filter(
    (cheer) => timeOf(cheer.createdAt) > now.getTime() - 7 * DAY_MS);
  const picks: { kind: CheerHighlightKind; cheer: typeof flat[number] }[] = [];
  const used = new Set<string>();
  const pick = (
    kind: CheerHighlightKind,
    sorted: typeof flat,
    eligible: (cheer: typeof flat[number]) => boolean,
  ) => {
    const found = sorted.find(
      (cheer) => !used.has(cheer.id) && eligible(cheer));
    if (found) {
      used.add(found.id);
      picks.push({ kind, cheer: found });
    }
  };
  pick('newest',
    [...flat].sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt)),
    () => true);
  pick('mostCheered',
    [...flat].sort((a, b) =>
      (perCheckin.get(b.checkinId) ?? 0)
        - (perCheckin.get(a.checkinId) ?? 0)
      || timeOf(b.createdAt) - timeOf(a.createdAt)),
    (cheer) => (perCheckin.get(cheer.checkinId) ?? 0) > 1);
  pick('detailed',
    [...flat].sort((a, b) =>
      b.body.trim().length - a.body.trim().length
      || timeOf(b.createdAt) - timeOf(a.createdAt)),
    (cheer) => cheer.body.trim().length >= 30);
  return {
    rows: picks.map(({ kind, cheer }) => ({
      kind,
      cheerId: cheer.id,
      checkinId: cheer.checkinId,
      displayName: cheer.displayName,
      excerpt: excerptOf(cheer.body),
      createdAt: cheer.createdAt,
      checkinCheers: perCheckin.get(cheer.checkinId) ?? 0,
    })),
    total: flat.length,
    last7d: recent.length,
    cheerers7d: new Set(
      recent.map((cheer) => cheer.userId).filter(Boolean)).size,
    cheeredCheckins: perCheckin.size,
    coveragePercent: counted.size === 0 ? 0
      : Math.round((perCheckin.size / counted.size) * 100),
    quiet: flat.length < 2,
  };
}

// --- 6. My post reactions ---------------------------------------------

export type MyPostReactions = {
  posts: number;
  likes: number;
  comments: number;
  reactions: number;
  average: number;
  zeroReaction: number;
  photoAverage: number;
  textAverage: number;
  last30dReactions: number;
  previous30dReactions: number;
  best: {
    id: string; excerpt: string; reactions: number;
    likes: number; comments: number;
  } | null;
  quiet: boolean;
};

export function summarizeMyPostReactions(input: {
  posts: {
    id: string; body: string; createdAt: string;
    likeCount: number; commentCount: number; imageUrls: string[];
  }[];
  now?: Date;
}): MyPostReactions {
  const now = input.now ?? new Date();
  const valid = input.posts.filter((post) =>
    Number.isFinite(timeOf(post.createdAt))
    && timeOf(post.createdAt) <= now.getTime());
  const reactionsOf = (post: typeof valid[number]) =>
    Math.max(0, post.likeCount) + Math.max(0, post.commentCount);
  const likes = valid.reduce(
    (sum, post) => sum + Math.max(0, post.likeCount), 0);
  const comments = valid.reduce(
    (sum, post) => sum + Math.max(0, post.commentCount), 0);
  const photo = valid.filter((post) => post.imageUrls.length > 0);
  const text = valid.filter((post) => post.imageUrls.length === 0);
  const averageOf = (rows: typeof valid) => rows.length === 0 ? 0
    : Math.round((rows.reduce(
      (sum, post) => sum + reactionsOf(post), 0) / rows.length) * 10) / 10;
  const inWindow = (post: typeof valid[number], from: number, to: number) =>
    timeOf(post.createdAt) > now.getTime() - from * DAY_MS
    && timeOf(post.createdAt) <= now.getTime() - to * DAY_MS;
  const best = [...valid].sort((a, b) =>
    reactionsOf(b) - reactionsOf(a)
    || timeOf(b.createdAt) - timeOf(a.createdAt))[0];
  return {
    posts: valid.length,
    likes,
    comments,
    reactions: likes + comments,
    average: averageOf(valid),
    zeroReaction: valid.filter((post) => reactionsOf(post) === 0).length,
    photoAverage: averageOf(photo),
    textAverage: averageOf(text),
    last30dReactions: valid.filter((post) => inWindow(post, 30, 0))
      .reduce((sum, post) => sum + reactionsOf(post), 0),
    previous30dReactions: valid.filter((post) => inWindow(post, 60, 30))
      .reduce((sum, post) => sum + reactionsOf(post), 0),
    best: best && reactionsOf(best) > 0 ? {
      id: best.id,
      excerpt: excerptOf(best.body),
      reactions: reactionsOf(best),
      likes: Math.max(0, best.likeCount),
      comments: Math.max(0, best.commentCount),
    } : null,
    quiet: valid.length === 0,
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch61AdminMetrics = {
  followingFreshPosts7d: number | null;
  followingFreshAuthors7d: number | null;
  followingFreshPhoto7d: number | null;
  weekendChallenges: number | null;
  weekendChallengeParticipants: number | null;
  weekendChallengeStarting: number | null;
  roleGoingUpcoming: number | null;
  roleManagersGoingUpcoming: number | null;
  roleWaitlistedUpcoming: number | null;
  boardGalleryPhotos30d: number | null;
  boardGalleryAuthors30d: number | null;
  boardGalleryGroups30d: number | null;
  cheerHighlightCheers7d: number | null;
  cheerHighlightAuthors7d: number | null;
  cheerHighlightCheckins7d: number | null;
  reactionPosts30d: number | null;
  reactionLikes30d: number | null;
  reactionComments30d: number | null;
};

export const BATCH61_ADMIN_UNAVAILABLE: Batch61AdminMetrics = {
  followingFreshPosts7d: null,
  followingFreshAuthors7d: null,
  followingFreshPhoto7d: null,
  weekendChallenges: null,
  weekendChallengeParticipants: null,
  weekendChallengeStarting: null,
  roleGoingUpcoming: null,
  roleManagersGoingUpcoming: null,
  roleWaitlistedUpcoming: null,
  boardGalleryPhotos30d: null,
  boardGalleryAuthors30d: null,
  boardGalleryGroups30d: null,
  cheerHighlightCheers7d: null,
  cheerHighlightAuthors7d: null,
  cheerHighlightCheckins7d: null,
  reactionPosts30d: null,
  reactionLikes30d: null,
  reactionComments30d: null,
};

export function summarizeBatch61AdminMetrics(input: {
  posts: {
    id: string; userId: string; createdAt: string;
  }[] | null;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  /** Post ids with media; null when media could not be read. */
  mediaPostIds: string[] | null;
  challenges: {
    id: string; startsOn: string; endsOn: string;
  }[] | null;
  participants: {
    challengeId: string; userId: string;
  }[] | null;
  events: {
    id: string; communityId: string; startsAt: string;
    seed?: boolean;
  }[] | null;
  rsvps: {
    eventId: string; userId: string; status: string;
  }[] | null;
  members: {
    communityId: string; userId: string; role: string;
    status: string;
  }[] | null;
  /** False when the member role could not be read. */
  memberRoleKnown: boolean;
  boardPosts: {
    communityId: string; userId: string; createdAt: string;
    hasPhoto: boolean | null;
  }[] | null;
  /** False when the board photo column could not be read. */
  boardPhotoKnown: boolean;
  cheers: {
    checkinId: string; userId: string | null; createdAt: string;
  }[] | null;
  /** False when the cheer author could not be read. */
  cheerAuthorKnown: boolean;
  likes: { postId: string; createdAt: string }[] | null;
  comments: { postId: string; createdAt: string }[] | null;
  now?: Date;
}): Batch61AdminMetrics {
  const now = input.now ?? new Date();
  const since7 = now.getTime() - 7 * DAY_MS;
  const since30 = now.getTime() - 30 * DAY_MS;
  const inWindow = (value: string, since: number) =>
    timeOf(value) > since && timeOf(value) <= now.getTime();

  let followingFreshPosts7d: number | null = null;
  let followingFreshAuthors7d: number | null = null;
  let followingFreshPhoto7d: number | null = null;
  if (input.posts && input.follows) {
    const followed = new Set(input.follows
      .filter((follow) => follow.status === 'active')
      .map((follow) => follow.followedId).filter(Boolean));
    const fresh = input.posts.filter((post) =>
      followed.has(post.userId) && inWindow(post.createdAt, since7));
    followingFreshPosts7d = fresh.length;
    followingFreshAuthors7d = new Set(
      fresh.map((post) => post.userId)).size;
    if (input.mediaPostIds) {
      const media = new Set(input.mediaPostIds);
      followingFreshPhoto7d = fresh.filter(
        (post) => media.has(post.id)).length;
    }
  }

  let weekendChallenges: number | null = null;
  let weekendChallengeParticipants: number | null = null;
  let weekendChallengeStarting: number | null = null;
  if (input.challenges) {
    const { start, end } = weekendWindow(now);
    const weekend = input.challenges.filter((challenge) => {
      const starts = dayNumber(challenge.startsOn);
      const ends = dayNumber(challenge.endsOn);
      return starts !== null && ends !== null
        && ends >= start && starts <= end;
    });
    weekendChallenges = weekend.length;
    weekendChallengeStarting = weekend.filter((challenge) => {
      const starts = dayNumber(challenge.startsOn) as number;
      return starts >= start && starts <= end;
    }).length;
    if (input.participants) {
      const ids = new Set(weekend.map((challenge) => challenge.id));
      weekendChallengeParticipants = new Set(input.participants
        .filter((row) => ids.has(row.challengeId))
        .map((row) => `${row.challengeId}:${row.userId}`)).size;
    }
  }

  let roleGoingUpcoming: number | null = null;
  let roleManagersGoingUpcoming: number | null = null;
  let roleWaitlistedUpcoming: number | null = null;
  if (input.events && input.rsvps) {
    const upcoming = new Map(input.events
      .filter((event) => !event.seed
        && timeOf(event.startsAt) >= now.getTime())
      .map((event) => [event.id, event.communityId]));
    const going = input.rsvps.filter((rsvp) =>
      rsvp.status === 'going' && upcoming.has(rsvp.eventId));
    roleGoingUpcoming = new Set(going.map(
      (rsvp) => `${rsvp.eventId}:${rsvp.userId}`)).size;
    roleWaitlistedUpcoming = new Set(input.rsvps
      .filter((rsvp) => rsvp.status === 'waitlisted'
        && upcoming.has(rsvp.eventId))
      .map((rsvp) => `${rsvp.eventId}:${rsvp.userId}`)).size;
    if (input.members && input.memberRoleKnown) {
      const managers = new Set(input.members
        .filter((member) => member.status === 'active'
          && (member.role === 'host' || member.role === 'moderator'))
        .map((member) => `${member.communityId}:${member.userId}`));
      roleManagersGoingUpcoming = new Set(going
        .filter((rsvp) => managers.has(
          `${upcoming.get(rsvp.eventId)}:${rsvp.userId}`))
        .map((rsvp) => `${rsvp.eventId}:${rsvp.userId}`)).size;
    }
  }

  let boardGalleryPhotos30d: number | null = null;
  let boardGalleryAuthors30d: number | null = null;
  let boardGalleryGroups30d: number | null = null;
  if (input.boardPosts && input.boardPhotoKnown) {
    const photos = input.boardPosts.filter((post) =>
      post.hasPhoto === true && inWindow(post.createdAt, since30));
    boardGalleryPhotos30d = photos.length;
    boardGalleryAuthors30d = new Set(
      photos.map((post) => post.userId).filter(Boolean)).size;
    boardGalleryGroups30d = new Set(
      photos.map((post) => post.communityId).filter(Boolean)).size;
  }

  let cheerHighlightCheers7d: number | null = null;
  let cheerHighlightAuthors7d: number | null = null;
  let cheerHighlightCheckins7d: number | null = null;
  if (input.cheers) {
    const recent = input.cheers.filter(
      (cheer) => inWindow(cheer.createdAt, since7));
    cheerHighlightCheers7d = recent.length;
    cheerHighlightCheckins7d = new Set(
      recent.map((cheer) => cheer.checkinId).filter(Boolean)).size;
    if (input.cheerAuthorKnown) {
      cheerHighlightAuthors7d = new Set(recent
        .map((cheer) => cheer.userId).filter(Boolean)).size;
    }
  }

  let reactionPosts30d: number | null = null;
  let reactionLikes30d: number | null = null;
  let reactionComments30d: number | null = null;
  if (input.posts) {
    reactionPosts30d = input.posts.filter(
      (post) => inWindow(post.createdAt, since30)).length;
  }
  if (input.likes) {
    reactionLikes30d = input.likes.filter(
      (like) => inWindow(like.createdAt, since30)).length;
  }
  if (input.comments) {
    reactionComments30d = input.comments.filter(
      (comment) => inWindow(comment.createdAt, since30)).length;
  }

  return {
    followingFreshPosts7d,
    followingFreshAuthors7d,
    followingFreshPhoto7d,
    weekendChallenges,
    weekendChallengeParticipants,
    weekendChallengeStarting,
    roleGoingUpcoming,
    roleManagersGoingUpcoming,
    roleWaitlistedUpcoming,
    boardGalleryPhotos30d,
    boardGalleryAuthors30d,
    boardGalleryGroups30d,
    cheerHighlightCheers7d,
    cheerHighlightAuthors7d,
    cheerHighlightCheckins7d,
    reactionPosts30d,
    reactionLikes30d,
    reactionComments30d,
  };
}
