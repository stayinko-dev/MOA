import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 88, six units in one PR, no migration:
 * 1. Home my notifications this week: my own notification
 *    rows of the last 7 days against the prior 7 days, by
 *    kind, with unread and actor counts. Reading the panel
 *    never marks anything read.
 * 2. Explore group topic x region rank trend: topic and
 *    region pairs ranked by meetups in the next 28 days,
 *    with the following 28 days rank as the movement base.
 *    It is scheduled supply, not search demand. Sample,
 *    seed and archived groups never count; meetups without
 *    a readable group or place stay unplaced.
 * 3. Meetup review interest rank trend: declared
 *    interests of review authors ranked by reviews of the
 *    last 28 days against the prior 28 days. Private
 *    profiles stay unknown, never guessed.
 * 4. Group board category rank trend: board categories
 *    ranked by posts of the last 28 days against the prior
 *    28 days. Announcements are counted separately.
 * 5. Challenge cheer received rank trend: members ranked
 *    by cheers received in the last 14 days against the
 *    prior 14 days. Cheers on rejected check-ins never
 *    count; cheer bodies are never summarized.
 * 6. My notification weekly ranking: notification kinds
 *    ranked by the last 7 days against the prior 7 days,
 *    with unread and actor counts. Nothing is marked read.
 * Admin aggregates are counts only; a null input keeps
 * its metrics null instead of a fake 0. Names, titles,
 * topics, city names and bodies are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function norm(value: string): string {
  return (value ?? '').trim().toLowerCase();
}

function share(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

export type TrendDirection = 'up' | 'down' | 'flat' | 'new';

function directionOf(current: number, prior: number): TrendDirection {
  if (current > 0 && prior === 0) return 'new';
  if (current > prior) return 'up';
  if (current < prior) return 'down';
  return 'flat';
}

function inPastWindow(time: number, now: Date, days: number): boolean {
  return Number.isFinite(time) && time <= now.getTime()
    && time >= now.getTime() - days * DAY_MS;
}

function inPriorWindow(
  time: number, now: Date, recentDays: number, totalDays: number,
): boolean {
  return Number.isFinite(time)
    && time >= now.getTime() - totalDays * DAY_MS
    && time < now.getTime() - recentDays * DAY_MS;
}

export type RankMovement = 'up' | 'down' | 'same' | 'new';

function tiedRanks<T>(rows: T[], score: (row: T) => number): Map<T, number> {
  const ranks = new Map<T, number>();
  let rank = 0;
  let lastScore = Number.NaN;
  rows.forEach((row, index) => {
    const value = score(row);
    if (value !== lastScore) {
      rank = index + 1;
      lastScore = value;
    }
    ranks.set(row, rank);
  });
  return ranks;
}

function movementOf(rank: number, priorRank: number | null): RankMovement {
  if (priorRank === null) return 'new';
  if (rank < priorRank) return 'up';
  if (rank > priorRank) return 'down';
  return 'same';
}

function rankRows<T extends { priorScore: number }>(
  rows: T[],
  score: (row: T) => number,
  keyOf: (row: T) => string,
): (T & { rank: number; priorRank: number | null;
  movement: RankMovement })[] {
  const recentSorted = rows.filter((row) => score(row) > 0)
    .sort((a, b) => score(b) - score(a)
      || b.priorScore - a.priorScore
      || keyOf(a).localeCompare(keyOf(b)));
  const priorSorted = rows.filter((row) => row.priorScore > 0)
    .sort((a, b) => b.priorScore - a.priorScore
      || keyOf(a).localeCompare(keyOf(b)));
  const ranks = tiedRanks(recentSorted, score);
  const priorRanks = tiedRanks(priorSorted, (row) => row.priorScore);
  const priorByKey = new Map(priorSorted.map((row) => [keyOf(row), row]));
  return recentSorted.slice(0, 5).map((row) => {
    const rank = ranks.get(row) ?? 0;
    const priorRow = priorByKey.get(keyOf(row));
    const priorRank = priorRow
      ? priorRanks.get(priorRow) ?? null : null;
    return {
      ...row, rank, priorRank,
      movement: movementOf(rank, priorRank),
    };
  });
}

// --- Shared notification kinds -------------------------------------------

export type NotificationKind =
  'like' | 'comment' | 'follow' | 'meetup' | 'challenge' | 'other';

export function notificationKindOf(type: string): NotificationKind {
  if (type === 'like') return 'like';
  if (type === 'comment' || type === 'mention') return 'comment';
  if (type === 'follow') return 'follow';
  if (type.startsWith('challenge')) return 'challenge';
  if (type === 'rsvp' || type.startsWith('meetup')
    || type.startsWith('community') || type === 'waitlist_promoted'
    || type === 'review_request') return 'meetup';
  return 'other';
}

type NotificationInput = {
  id?: string; type: string; actorId: string | null;
  read: boolean; createdAt: string;
};

// --- 1. Home my notifications this week ----------------------------------

export type HnRow = {
  kind: NotificationKind;
  count7d: number;
  prior7d: number;
  unread7d: number;
  sharePercent: number;
  direction: TrendDirection;
};

export type Hn = {
  rows: HnRow[];
  total7d: number;
  prior7d: number;
  unread7d: number;
  today: number;
  actors7d: number;
  kinds7d: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeHn(input: {
  notifications: NotificationInput[];
  now?: Date;
}): Hn {
  const now = input.now ?? new Date();
  const byKind = new Map<NotificationKind, {
    count7d: number; prior7d: number; unread7d: number;
  }>();
  const seen = new Set<string>();
  const actors = new Set<string>();
  let total7d = 0;
  let prior7d = 0;
  let unread7d = 0;
  let today = 0;
  for (const item of input.notifications) {
    if (item.id) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
    }
    const time = timeOf(item.createdAt);
    const recent = inPastWindow(time, now, 7);
    const prior = inPriorWindow(time, now, 7, 14);
    if (!recent && !prior) continue;
    const kind = notificationKindOf(item.type ?? '');
    const entry = byKind.get(kind)
      ?? { count7d: 0, prior7d: 0, unread7d: 0 };
    if (recent) {
      total7d += 1;
      entry.count7d += 1;
      if (!item.read) {
        unread7d += 1;
        entry.unread7d += 1;
      }
      if (item.actorId) actors.add(item.actorId);
      if (inPastWindow(time, now, 1)) today += 1;
    } else {
      prior7d += 1;
      entry.prior7d += 1;
    }
    byKind.set(kind, entry);
  }
  const rows = [...byKind.entries()]
    .filter(([, entry]) => entry.count7d > 0)
    .map(([kind, entry]): HnRow => ({
      kind,
      ...entry,
      sharePercent: share(entry.count7d, total7d),
      direction: directionOf(entry.count7d, entry.prior7d),
    }))
    .sort((a, b) => b.count7d - a.count7d
      || b.prior7d - a.prior7d
      || a.kind.localeCompare(b.kind))
    .slice(0, 5);
  return {
    rows,
    total7d,
    prior7d,
    unread7d,
    today,
    actors7d: actors.size,
    kinds7d: rows.length === 0 ? 0
      : [...byKind.values()].filter((e) => e.count7d > 0).length,
    direction: directionOf(total7d, prior7d),
    quiet: total7d === 0,
  };
}

// --- 2. Explore group topic x region rank trend --------------------------

export type GtrtRow = {
  topic: string;
  region: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  next28d: number;
  priorScore: number;
  groups: number;
  going: number;
  openJoin: number;
  myGroups: number;
  sharePercent: number;
  representativeGroupId: string;
  representativeGroupName: string;
};

export type Gtrt = {
  rows: GtrtRow[];
  next28d: number;
  following28d: number;
  pairs: number;
  groups: number;
  unplaced: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeGtrt(input: {
  groups: {
    id: string; name: string; topic: string; joinPolicy: string;
    member: boolean; sample: boolean; seed?: boolean;
    status?: string;
  }[];
  meetups: {
    id: string; communityId: string; startsAt: string;
    location: string | null; goingCount: number;
    sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): Gtrt {
  const now = input.now ?? new Date();
  const groupById = new Map<string, (typeof input.groups)[number]>();
  for (const group of input.groups) {
    if (!group.id || group.sample || group.seed
      || group.status === 'archived' || groupById.has(group.id)) continue;
    groupById.set(group.id, group);
  }
  type Entry = {
    topic: string; region: string;
    next28d: number; priorScore: number;
    groups: Set<string>; going: number;
    openJoin: Set<string>; myGroups: Set<string>;
    byGroup: Map<string, number>;
  };
  const byPair = new Map<string, Entry>();
  const seen = new Set<string>();
  let next28d = 0;
  let following28d = 0;
  let unplaced = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()
      || time >= now.getTime() + 56 * DAY_MS) continue;
    seen.add(meetup.id);
    const group = groupById.get(meetup.communityId);
    const region = regionOfLocation(meetup.location);
    const recent = time < now.getTime() + 28 * DAY_MS;
    if (!group || !region) {
      unplaced += 1;
      continue;
    }
    if (recent) next28d += 1;
    else following28d += 1;
    const topic = norm(group.topic) || 'general';
    const key = `${topic}:${norm(region)}`;
    const entry = byPair.get(key) ?? {
      topic, region, next28d: 0, priorScore: 0,
      groups: new Set<string>(), going: 0,
      openJoin: new Set<string>(), myGroups: new Set<string>(),
      byGroup: new Map<string, number>(),
    };
    if (recent) {
      entry.next28d += 1;
      entry.groups.add(group.id);
      entry.going += Math.max(0, meetup.goingCount || 0);
      if (group.joinPolicy === 'open') entry.openJoin.add(group.id);
      if (group.member) entry.myGroups.add(group.id);
      entry.byGroup.set(group.id,
        (entry.byGroup.get(group.id) ?? 0) + 1);
    } else {
      entry.priorScore += 1;
    }
    byPair.set(key, entry);
  }
  const base = [...byPair.values()].map((entry) => {
    const top = [...entry.byGroup.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    return {
      topic: entry.topic,
      region: entry.region,
      next28d: entry.next28d,
      priorScore: entry.priorScore,
      groups: entry.groups.size,
      going: entry.going,
      openJoin: entry.openJoin.size,
      myGroups: entry.myGroups.size,
      sharePercent: share(entry.next28d, next28d),
      representativeGroupId: top?.[0] ?? '',
      representativeGroupName: top
        ? groupById.get(top[0])?.name ?? '' : '',
    };
  });
  const rows = rankRows(base, (row) => row.next28d,
    (row) => `${row.topic}:${norm(row.region)}`);
  const groups = new Set<string>();
  for (const entry of byPair.values()) {
    for (const id of entry.groups) groups.add(id);
  }
  return {
    rows,
    next28d,
    following28d,
    pairs: byPair.size,
    groups: groups.size,
    unplaced,
    direction: directionOf(next28d, following28d),
    quiet: next28d === 0 && following28d === 0,
  };
}

// --- 3. Meetup review interest rank trend --------------------------------

export type RirtRow = {
  interest: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  reviews28d: number;
  priorScore: number;
  authors28d: number;
  averageRating: number;
  positive28d: number;
  sharePercent: number;
  mine: boolean;
};

export type Rirt = {
  rows: RirtRow[];
  reviews28d: number;
  prior28d: number;
  kinds: number;
  unknown28d: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeRirt(input: {
  reviews: {
    id: string; userId: string; rating: number; createdAt: string;
  }[];
  interests: Record<string, string[]>;
  myInterests: string[];
  now?: Date;
}): Rirt {
  const now = input.now ?? new Date();
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  type Entry = {
    interest: string; reviews28d: number; priorScore: number;
    authors: Set<string>; ratingSum: number; positive28d: number;
  };
  const byInterest = new Map<string, Entry>();
  const seen = new Set<string>();
  let reviews28d = 0;
  let prior28d = 0;
  let unknown28d = 0;
  for (const review of input.reviews) {
    if (!review.id || seen.has(review.id)) continue;
    const time = timeOf(review.createdAt);
    const recent = inPastWindow(time, now, 28);
    const prior = inPriorWindow(time, now, 28, 56);
    if (!recent && !prior) continue;
    seen.add(review.id);
    if (recent) reviews28d += 1;
    else prior28d += 1;
    const declared = [...new Set(
      (input.interests[review.userId] ?? []).map(norm).filter(Boolean))];
    if (declared.length === 0) {
      if (recent) unknown28d += 1;
      continue;
    }
    for (const interest of declared) {
      const entry = byInterest.get(interest) ?? {
        interest, reviews28d: 0, priorScore: 0,
        authors: new Set<string>(), ratingSum: 0, positive28d: 0,
      };
      if (recent) {
        entry.reviews28d += 1;
        if (review.userId) entry.authors.add(review.userId);
        entry.ratingSum += Math.max(0, review.rating || 0);
        if ((review.rating || 0) >= 4) entry.positive28d += 1;
      } else {
        entry.priorScore += 1;
      }
      byInterest.set(interest, entry);
    }
  }
  const base = [...byInterest.values()].map((entry) => ({
    interest: entry.interest,
    reviews28d: entry.reviews28d,
    priorScore: entry.priorScore,
    authors28d: entry.authors.size,
    averageRating: entry.reviews28d === 0 ? 0
      : Math.round((entry.ratingSum / entry.reviews28d) * 10) / 10,
    positive28d: entry.positive28d,
    sharePercent: share(entry.reviews28d, reviews28d),
    mine: mine.has(entry.interest),
  }));
  return {
    rows: rankRows(base, (row) => row.reviews28d, (row) => row.interest),
    reviews28d,
    prior28d,
    kinds: [...byInterest.values()]
      .filter((entry) => entry.reviews28d > 0).length,
    unknown28d,
    direction: directionOf(reviews28d, prior28d),
    quiet: reviews28d === 0,
  };
}

// --- 4. Group board category rank trend ----------------------------------

export type BcrtRow = {
  category: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  posts28d: number;
  priorScore: number;
  authors28d: number;
  photoPosts28d: number;
  myPosts28d: number;
  sharePercent: number;
  latestPostId: string;
};

export type Bcrt = {
  rows: BcrtRow[];
  posts28d: number;
  prior28d: number;
  announcements28d: number;
  kinds: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeBcrt(input: {
  posts: {
    id: string; userId: string; createdAt: string;
    kind: string; category: string; photoUrl?: string | null;
    mine?: boolean;
  }[];
  now?: Date;
}): Bcrt {
  const now = input.now ?? new Date();
  type Entry = {
    category: string; posts28d: number; priorScore: number;
    authors: Set<string>; photoPosts28d: number; myPosts28d: number;
    latestPostId: string; latestAt: number;
  };
  const byCategory = new Map<string, Entry>();
  const seen = new Set<string>();
  let posts28d = 0;
  let prior28d = 0;
  let announcements28d = 0;
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id)) continue;
    const time = timeOf(post.createdAt);
    const recent = inPastWindow(time, now, 28);
    const prior = inPriorWindow(time, now, 28, 56);
    if (!recent && !prior) continue;
    seen.add(post.id);
    if (post.kind === 'announcement') {
      if (recent) announcements28d += 1;
      continue;
    }
    if (recent) posts28d += 1;
    else prior28d += 1;
    const category = norm(post.category) || 'general';
    const entry = byCategory.get(category) ?? {
      category, posts28d: 0, priorScore: 0,
      authors: new Set<string>(), photoPosts28d: 0, myPosts28d: 0,
      latestPostId: '', latestAt: 0,
    };
    if (recent) {
      entry.posts28d += 1;
      if (post.userId) entry.authors.add(post.userId);
      if (post.photoUrl) entry.photoPosts28d += 1;
      if (post.mine) entry.myPosts28d += 1;
      if (time >= entry.latestAt) {
        entry.latestAt = time;
        entry.latestPostId = post.id;
      }
    } else {
      entry.priorScore += 1;
    }
    byCategory.set(category, entry);
  }
  const base = [...byCategory.values()].map((entry) => ({
    category: entry.category,
    posts28d: entry.posts28d,
    priorScore: entry.priorScore,
    authors28d: entry.authors.size,
    photoPosts28d: entry.photoPosts28d,
    myPosts28d: entry.myPosts28d,
    sharePercent: share(entry.posts28d, posts28d),
    latestPostId: entry.latestPostId,
  }));
  return {
    rows: rankRows(base, (row) => row.posts28d, (row) => row.category),
    posts28d,
    prior28d,
    announcements28d,
    kinds: [...byCategory.values()]
      .filter((entry) => entry.posts28d > 0).length,
    direction: directionOf(posts28d, prior28d),
    quiet: posts28d === 0,
  };
}

// --- 5. Challenge cheer received rank trend ------------------------------

export type CrrtRow = {
  userId: string;
  displayName: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  received14d: number;
  priorScore: number;
  cheeredCheckins14d: number;
  senders14d: number;
  sharePercent: number;
  mine: boolean;
};

export type Crrt = {
  rows: CrrtRow[];
  cheers14d: number;
  prior14d: number;
  members14d: number;
  myReceived14d: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeCrrt(input: {
  cheers: {
    id: string; checkinId: string; userId: string;
    createdAt: string; mine?: boolean;
  }[];
  checkins: {
    id: string; userId: string; displayName?: string;
    mine?: boolean; reviewStatus?: string;
  }[];
  now?: Date;
}): Crrt {
  const now = input.now ?? new Date();
  const checkinById = new Map<string, (typeof input.checkins)[number]>();
  for (const checkin of input.checkins) {
    if (!checkin.id || checkin.reviewStatus === 'rejected'
      || checkinById.has(checkin.id)) continue;
    checkinById.set(checkin.id, checkin);
  }
  type Entry = {
    userId: string; displayName: string;
    received14d: number; priorScore: number;
    checkins: Set<string>; senders: Set<string>; mine: boolean;
  };
  const byReceiver = new Map<string, Entry>();
  const seen = new Set<string>();
  let cheers14d = 0;
  let prior14d = 0;
  let myReceived14d = 0;
  for (const cheer of input.cheers) {
    if (!cheer.id || seen.has(cheer.id) || !cheer.userId) continue;
    const checkin = checkinById.get(cheer.checkinId);
    // Cheers on rejected or unreadable check-ins never count,
    // and cheering my own check-in is not received support.
    if (!checkin || !checkin.userId
      || checkin.userId === cheer.userId) continue;
    const time = timeOf(cheer.createdAt);
    const recent = inPastWindow(time, now, 14);
    const prior = inPriorWindow(time, now, 14, 28);
    if (!recent && !prior) continue;
    seen.add(cheer.id);
    const entry = byReceiver.get(checkin.userId) ?? {
      userId: checkin.userId,
      displayName: checkin.displayName || '',
      received14d: 0, priorScore: 0,
      checkins: new Set<string>(), senders: new Set<string>(),
      mine: false,
    };
    if (checkin.mine) entry.mine = true;
    if (!entry.displayName && checkin.displayName) {
      entry.displayName = checkin.displayName;
    }
    if (recent) {
      cheers14d += 1;
      entry.received14d += 1;
      entry.checkins.add(cheer.checkinId);
      entry.senders.add(cheer.userId);
      if (checkin.mine) myReceived14d += 1;
    } else {
      prior14d += 1;
      entry.priorScore += 1;
    }
    byReceiver.set(checkin.userId, entry);
  }
  const base = [...byReceiver.values()].map((entry) => ({
    userId: entry.userId,
    displayName: entry.displayName,
    received14d: entry.received14d,
    priorScore: entry.priorScore,
    cheeredCheckins14d: entry.checkins.size,
    senders14d: entry.senders.size,
    sharePercent: share(entry.received14d, cheers14d),
    mine: entry.mine,
  }));
  return {
    rows: rankRows(base, (row) => row.received14d, (row) => row.userId),
    cheers14d,
    prior14d,
    members14d: base.filter((row) => row.received14d > 0).length,
    myReceived14d,
    direction: directionOf(cheers14d, prior14d),
    quiet: cheers14d === 0,
  };
}

// --- 6. My notification weekly ranking -----------------------------------

export type NwrRow = {
  kind: NotificationKind;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  count7d: number;
  priorScore: number;
  unread7d: number;
  actors7d: number;
  sharePercent: number;
};

export type Nwr = {
  rows: NwrRow[];
  total7d: number;
  prior7d: number;
  unread7d: number;
  actors7d: number;
  kinds7d: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeNwr(input: {
  notifications: NotificationInput[];
  now?: Date;
}): Nwr {
  const now = input.now ?? new Date();
  type Entry = {
    kind: NotificationKind; count7d: number; priorScore: number;
    unread7d: number; actors: Set<string>;
  };
  const byKind = new Map<NotificationKind, Entry>();
  const seen = new Set<string>();
  const actors = new Set<string>();
  let total7d = 0;
  let prior7d = 0;
  let unread7d = 0;
  for (const item of input.notifications) {
    if (item.id) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
    }
    const time = timeOf(item.createdAt);
    const recent = inPastWindow(time, now, 7);
    const prior = inPriorWindow(time, now, 7, 14);
    if (!recent && !prior) continue;
    const kind = notificationKindOf(item.type ?? '');
    const entry = byKind.get(kind) ?? {
      kind, count7d: 0, priorScore: 0, unread7d: 0,
      actors: new Set<string>(),
    };
    if (recent) {
      total7d += 1;
      entry.count7d += 1;
      if (!item.read) {
        unread7d += 1;
        entry.unread7d += 1;
      }
      if (item.actorId) {
        actors.add(item.actorId);
        entry.actors.add(item.actorId);
      }
    } else {
      prior7d += 1;
      entry.priorScore += 1;
    }
    byKind.set(kind, entry);
  }
  const base = [...byKind.values()].map((entry) => ({
    kind: entry.kind,
    count7d: entry.count7d,
    priorScore: entry.priorScore,
    unread7d: entry.unread7d,
    actors7d: entry.actors.size,
    sharePercent: share(entry.count7d, total7d),
  }));
  return {
    rows: rankRows(base, (row) => row.count7d, (row) => row.kind),
    total7d,
    prior7d,
    unread7d,
    actors7d: actors.size,
    kinds7d: base.filter((row) => row.count7d > 0).length,
    direction: directionOf(total7d, prior7d),
    quiet: total7d === 0,
  };
}

// --- Admin aggregates ----------------------------------------------------

export type Batch88AdminMetrics = {
  hnNotifications7d: number | null;
  hnPrior7d: number | null;
  hnMembers7d: number | null;
  gtrtNext28d: number | null;
  gtrtFollowing28d: number | null;
  gtrtPairs56d: number | null;
  rirtReviews28d: number | null;
  rirtPrior28d: number | null;
  rirtKinds28d: number | null;
  bcrtPosts28d: number | null;
  bcrtPrior28d: number | null;
  bcrtGroups28d: number | null;
  crrtCheers14d: number | null;
  crrtPrior14d: number | null;
  crrtMembers14d: number | null;
  nwrKinds7d: number | null;
  nwrUnread7d: number | null;
  nwrActors7d: number | null;
};

export const BATCH88_ADMIN_UNAVAILABLE: Batch88AdminMetrics = {
  hnNotifications7d: null,
  hnPrior7d: null,
  hnMembers7d: null,
  gtrtNext28d: null,
  gtrtFollowing28d: null,
  gtrtPairs56d: null,
  rirtReviews28d: null,
  rirtPrior28d: null,
  rirtKinds28d: null,
  bcrtPosts28d: null,
  bcrtPrior28d: null,
  bcrtGroups28d: null,
  crrtCheers14d: null,
  crrtPrior14d: null,
  crrtMembers14d: null,
  nwrKinds7d: null,
  nwrUnread7d: null,
  nwrActors7d: null,
};

export function summarizeBatch88AdminMetrics(input: {
  notifications: {
    id: string; userId: string; actorId: string | null;
    type: string; readAt: string | null; createdAt: string;
  }[] | null;
  groups: {
    id: string; name: string; topic: string; status: string;
    seed?: boolean;
  }[] | null;
  groupTopicKnown: boolean;
  meetups: {
    id: string; communityId: string; startsAt: string;
    location: string | null; seed?: boolean;
  }[] | null;
  reviews: {
    id: string; userId: string; rating: number; createdAt: string;
  }[] | null;
  profiles: {
    id: string; interests: string[]; visibility?: string | null;
  }[] | null;
  profileInterestsKnown: boolean;
  boardPosts: {
    id: string; communityId: string; userId: string;
    createdAt: string; kind: string; category: string;
  }[] | null;
  boardCategoryKnown: boolean;
  boardKindKnown: boolean;
  cheers: {
    id: string; checkinId: string; userId: string; createdAt: string;
  }[] | null;
  checkins: {
    id: string; userId: string; reviewStatus?: string;
  }[] | null;
  now?: Date;
}): Batch88AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch88AdminMetrics = { ...BATCH88_ADMIN_UNAVAILABLE };

  // 1 + 6. Notifications of the last 7 days against the prior 7.
  if (input.notifications !== null) {
    const seen = new Set<string>();
    const members = new Set<string>();
    const actors = new Set<string>();
    const kinds = new Set<string>();
    let recent = 0;
    let prior = 0;
    let unread = 0;
    for (const item of input.notifications) {
      if (!item.id || seen.has(item.id)) continue;
      const time = timeOf(item.createdAt);
      const isRecent = inPastWindow(time, now, 7);
      const isPrior = inPriorWindow(time, now, 7, 14);
      if (!isRecent && !isPrior) continue;
      seen.add(item.id);
      if (isRecent) {
        recent += 1;
        if (item.userId) members.add(item.userId);
        if (item.actorId) actors.add(item.actorId);
        kinds.add(notificationKindOf(item.type ?? ''));
        if (!item.readAt) unread += 1;
      } else {
        prior += 1;
      }
    }
    metrics.hnNotifications7d = recent;
    metrics.hnPrior7d = prior;
    metrics.hnMembers7d = members.size;
    metrics.nwrKinds7d = kinds.size;
    metrics.nwrUnread7d = unread;
    metrics.nwrActors7d = actors.size;
  }

  // 2. Group topic x region pairs over the next 56 days.
  if (input.groups !== null && input.meetups !== null
    && input.groupTopicKnown) {
    const summary = summarizeGtrt({
      groups: input.groups.map((group) => ({
        id: group.id, name: '', topic: group.topic,
        joinPolicy: '', member: false,
        sample: /^\[(Sample|샘플)\]/.test(group.name ?? ''),
        seed: group.seed, status: group.status,
      })),
      meetups: input.meetups.map((meetup) => ({
        ...meetup, goingCount: 0, sample: false,
      })),
      now,
    });
    metrics.gtrtNext28d = summary.next28d;
    metrics.gtrtFollowing28d = summary.following28d;
    metrics.gtrtPairs56d = summary.pairs;
  }

  // 3. Reviews of the last 28 days against the prior 28 days.
  if (input.reviews !== null) {
    const interests: Record<string, string[]> = {};
    if (input.profiles !== null && input.profileInterestsKnown) {
      for (const profile of input.profiles) {
        if (profile.visibility === 'private') continue;
        interests[profile.id] = profile.interests ?? [];
      }
    }
    const summary = summarizeRirt({
      reviews: input.reviews, interests, myInterests: [], now,
    });
    metrics.rirtReviews28d = summary.reviews28d;
    metrics.rirtPrior28d = summary.prior28d;
    metrics.rirtKinds28d = input.profiles !== null
      && input.profileInterestsKnown ? summary.kinds : null;
  }

  // 4. Board posts of the last 28 days against the prior 28 days.
  if (input.boardPosts !== null && input.boardCategoryKnown
    && input.boardKindKnown) {
    const summary = summarizeBcrt({
      posts: input.boardPosts.map((post) => ({
        ...post, photoUrl: null, mine: false,
      })),
      now,
    });
    const groups = new Set<string>();
    const seen = new Set<string>();
    for (const post of input.boardPosts) {
      if (!post.id || seen.has(post.id)
        || post.kind === 'announcement') continue;
      if (!inPastWindow(timeOf(post.createdAt), now, 28)) continue;
      seen.add(post.id);
      if (post.communityId) groups.add(post.communityId);
    }
    metrics.bcrtPosts28d = summary.posts28d;
    metrics.bcrtPrior28d = summary.prior28d;
    metrics.bcrtGroups28d = groups.size;
  }

  // 5. Cheers received in the last 14 days against the prior 14.
  if (input.cheers !== null && input.checkins !== null) {
    const summary = summarizeCrrt({
      cheers: input.cheers, checkins: input.checkins, now,
    });
    metrics.crrtCheers14d = summary.cheers14d;
    metrics.crrtPrior14d = summary.prior14d;
    metrics.crrtMembers14d = summary.members14d;
  }

  return metrics;
}
