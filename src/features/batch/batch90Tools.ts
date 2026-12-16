/**
 * Batch unit 90, six units in one PR, no migration:
 * 1. Launch checklist doc refreshed to PR #173 (docs only).
 * 2. Admin launch panel refreshed to PR #173 (i18n copy in
 *    batch21Tools; gates stay honest: unverified pending,
 *    owner decisions owner).
 * 3. Home my messages this week: conversations whose last
 *    message landed in the last 7 days against the prior 7.
 *    This is last-message activity, not a message count,
 *    stated in the panel; bodies are never read.
 * 4. Explore challenge topic x region rank trend: topic and
 *    declared-city pairs ranked by check-ins of the last
 *    14 days, with the prior 14 days rank as the movement
 *    base. Challenges carry no region field, so only cities
 *    members declared count; private or undeclared cities
 *    stay unknown. Rejected check-ins and seed challenges
 *    never count.
 * 5. Challenge participant interest follow summary: declared
 *    interests of participants with how many of each group
 *    I am connected to (mutual / following / follower).
 *    Only my own links are read; other members' follow
 *    graphs are never shown. Undeclared interests stay
 *    unknown, never guessed.
 * 6. My follower weekly trend: new active followers over
 *    the last four weeks against the prior 28 days.
 *    Pending requests are counted apart, never as
 *    followers; unreadable rows hide the panel instead of
 *    inventing a zero.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles, topics,
 * city names and bodies are never reported.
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

// --- Shared follow links -------------------------------------------------

export type FollowLink = {
  followerId: string; followedId: string;
  status: string; createdAt?: string;
};

export type FollowTier = 'mutual' | 'following' | 'follower' | 'none';

/** My connection tier per other member, from my links only.
 *  Pending links never count as a connection. */
export function followTiers(
  myUserId: string | null,
  links: FollowLink[] | null,
): Map<string, FollowTier> | null {
  if (!myUserId || links === null) return null;
  const outgoing = new Set<string>();
  const incoming = new Set<string>();
  for (const link of links) {
    if (link.status && link.status !== 'active'
      && link.status !== 'accepted') continue;
    if (link.followerId === myUserId && link.followedId
      && link.followedId !== myUserId) {
      outgoing.add(link.followedId);
    }
    if (link.followedId === myUserId && link.followerId
      && link.followerId !== myUserId) {
      incoming.add(link.followerId);
    }
  }
  const tiers = new Map<string, FollowTier>();
  for (const id of new Set([...outgoing, ...incoming])) {
    tiers.set(id, outgoing.has(id) && incoming.has(id) ? 'mutual'
      : outgoing.has(id) ? 'following' : 'follower');
  }
  return tiers;
}

// --- 3. Home my messages this week ---------------------------------------

export type HmRow = {
  conversationId: string;
  title: string;
  kind: string;
  unreadCount: number;
  lastMessageAt: string;
  lastMessageMine: boolean;
};

export type Hm = {
  rows: HmRow[];
  active7d: number;
  prior7d: number;
  direct7d: number;
  group7d: number;
  unread: number;
  unreadConversations: number;
  today: number;
  mineLast7d: number;
  activeDays7d: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeHm(input: {
  conversations: {
    id: string; kind: string; title: string;
    lastMessageAt: string | null; lastMessageMine: boolean;
    unreadCount: number;
  }[];
  now?: Date;
}): Hm {
  const now = input.now ?? new Date();
  const todayStart = new Date(
    now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const seen = new Set<string>();
  const activeDays = new Set<string>();
  const rows: HmRow[] = [];
  let prior7d = 0;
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
    if (inPriorWindow(time, now, 7, 14)) {
      prior7d += 1;
      continue;
    }
    if (!inPastWindow(time, now, 7)) continue;
    if (conversation.kind === 'community') group7d += 1;
    else direct7d += 1;
    if (time >= todayStart) today += 1;
    if (conversation.lastMessageMine) mineLast7d += 1;
    const date = new Date(time);
    activeDays.add(
      `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`);
    rows.push({
      conversationId: conversation.id,
      title: conversation.title,
      kind: conversation.kind,
      unreadCount: Math.max(0, conversation.unreadCount || 0),
      lastMessageAt: conversation.lastMessageAt,
      lastMessageMine: conversation.lastMessageMine,
    });
  }
  rows.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  const active7d = direct7d + group7d;
  return {
    rows: rows.slice(0, 3),
    active7d,
    prior7d,
    direct7d,
    group7d,
    unread,
    unreadConversations,
    today,
    mineLast7d,
    activeDays7d: activeDays.size,
    direction: directionOf(active7d, prior7d),
    quiet: active7d === 0 && prior7d === 0,
  };
}

// --- 4. Explore challenge topic x region rank trend ----------------------

export type CtrtRow = {
  topic: string;
  region: string;
  rank: number;
  priorRank: number | null;
  movement: RankMovement;
  checkins: number;
  priorScore: number;
  members: number;
  challenges: number;
  sharePercent: number;
  mine: boolean;
  representativeChallengeId: string;
  representativeTitle: string;
};

export type Ctrt = {
  rows: CtrtRow[];
  checkins14d: number;
  prior14d: number;
  pairs: number;
  unknown: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeCtrt(input: {
  challenges: {
    id: string; title: string; topic: string; seed?: boolean;
  }[];
  checkins: {
    challengeId: string; userId: string; createdAt: string;
    reviewStatus?: string | null;
  }[];
  /** Declared city per member; private profiles are absent
   *  or empty here and stay unknown. */
  cities: Record<string, string>;
  myCity?: string;
  now?: Date;
}): Ctrt {
  const now = input.now ?? new Date();
  const challengeById = new Map(
    input.challenges.filter((c) => c.id && !c.seed)
      .map((c) => [c.id, c]));
  const myCity = norm(input.myCity ?? '');
  type Entry = {
    topic: string; region: string; checkins: number;
    priorScore: number; memberIds: Set<string>;
    challengeIds: Set<string>; mine: boolean;
    representativeChallengeId: string;
    representativeTitle: string; representativeCheckins: number;
  };
  const byPair = new Map<string, Entry>();
  const perChallenge = new Map<string, number>();
  let checkins14d = 0;
  let prior14d = 0;
  let unknown = 0;
  for (const checkin of input.checkins) {
    if (checkin.reviewStatus === 'rejected') continue;
    const challenge = challengeById.get(checkin.challengeId);
    if (!challenge) continue;
    const created = timeOf(checkin.createdAt);
    const recent = inPastWindow(created, now, 14);
    const prior = inPriorWindow(created, now, 14, 28);
    if (!recent && !prior) continue;
    const topic = norm(challenge.topic);
    const region = (input.cities[checkin.userId] ?? '').trim();
    if (!topic || !region) {
      if (recent) unknown += 1;
      continue;
    }
    const key = `${topic}|${norm(region)}`;
    const entry = byPair.get(key) ?? {
      topic, region, checkins: 0, priorScore: 0,
      memberIds: new Set<string>(), challengeIds: new Set<string>(),
      mine: myCity !== '' && norm(region) === myCity,
      representativeChallengeId: '', representativeTitle: '',
      representativeCheckins: 0,
    };
    if (recent) {
      entry.checkins += 1;
      checkins14d += 1;
      if (checkin.userId) entry.memberIds.add(checkin.userId);
      entry.challengeIds.add(challenge.id);
      const own = (perChallenge.get(`${key}|${challenge.id}`) ?? 0) + 1;
      perChallenge.set(`${key}|${challenge.id}`, own);
      if (own > entry.representativeCheckins) {
        entry.representativeCheckins = own;
        entry.representativeChallengeId = challenge.id;
        entry.representativeTitle = challenge.title;
      }
    } else {
      entry.priorScore += 1;
      prior14d += 1;
    }
    byPair.set(key, entry);
  }
  const ranked = rankRows(
    [...byPair.values()],
    (row) => row.checkins,
    (row) => `${row.topic}|${norm(row.region)}`,
  );
  return {
    rows: ranked.map((row): CtrtRow => ({
      topic: row.topic,
      region: row.region,
      checkins: row.checkins,
      priorScore: row.priorScore,
      members: row.memberIds.size,
      challenges: row.challengeIds.size,
      sharePercent: share(row.checkins, checkins14d),
      mine: row.mine,
      representativeChallengeId: row.representativeChallengeId,
      representativeTitle: row.representativeTitle,
      rank: row.rank,
      priorRank: row.priorRank,
      movement: row.movement,
    })),
    checkins14d,
    prior14d,
    pairs: byPair.size,
    unknown,
    direction: directionOf(checkins14d, prior14d),
    quiet: checkins14d === 0,
  };
}

// --- 5. Challenge participant interest follow summary --------------------

export type PifsRow = {
  interest: string;
  participants: number;
  connected: number;
  mutual: number;
  following: number;
  follower: number;
  checkins: number;
  completed: number;
  connectedSharePercent: number;
  sharePercent: number;
  mine: boolean;
};

export type Pifs = {
  rows: PifsRow[];
  participants: number;
  connected: number;
  mutual: number;
  kinds: number;
  unknown: number;
  connectedSharePercent: number;
  quiet: boolean;
};

export function summarizePifs(input: {
  participants: {
    userId: string; checkinCount: number; completed: boolean;
    mine: boolean;
  }[];
  /** Declared interests per member; private profiles are
   *  absent or empty here and stay unknown. */
  interests: Record<string, string[]>;
  myUserId: string | null;
  myInterests: string[];
  links: FollowLink[] | null;
}): Pifs {
  const tiers = followTiers(input.myUserId, input.links);
  const mine = new Set(input.myInterests.map(norm).filter(Boolean));
  type Entry = {
    interest: string; memberIds: Set<string>;
    connectedIds: Set<string>; mutual: number;
    following: number; follower: number;
    checkins: number; completed: number; mine: boolean;
  };
  const byInterest = new Map<string, Entry>();
  const seen = new Set<string>();
  let participants = 0;
  let connected = 0;
  let mutual = 0;
  let unknown = 0;
  for (const participant of input.participants) {
    if (!participant.userId || seen.has(participant.userId)
      || participant.userId === input.myUserId) continue;
    seen.add(participant.userId);
    participants += 1;
    const tier = tiers?.get(participant.userId) ?? 'none';
    if (tier !== 'none') connected += 1;
    if (tier === 'mutual') mutual += 1;
    const interests = [...new Map(
      (input.interests[participant.userId] ?? [])
        .map((value) => [norm(value), value.trim()] as const)
        .filter(([key]) => key),
    ).entries()];
    if (interests.length === 0) {
      unknown += 1;
      continue;
    }
    for (const [key, label] of interests) {
      const entry = byInterest.get(key) ?? {
        interest: label, memberIds: new Set<string>(),
        connectedIds: new Set<string>(), mutual: 0,
        following: 0, follower: 0, checkins: 0, completed: 0,
        mine: mine.has(key),
      };
      entry.memberIds.add(participant.userId);
      entry.checkins += Math.max(0, participant.checkinCount || 0);
      if (participant.completed) entry.completed += 1;
      if (tier !== 'none') {
        entry.connectedIds.add(participant.userId);
        if (tier === 'mutual') entry.mutual += 1;
        else if (tier === 'following') entry.following += 1;
        else entry.follower += 1;
      }
      byInterest.set(key, entry);
    }
  }
  const rows = [...byInterest.values()]
    .sort((a, b) => b.memberIds.size - a.memberIds.size
      || b.connectedIds.size - a.connectedIds.size
      || a.interest.localeCompare(b.interest))
    .slice(0, 5)
    .map((entry): PifsRow => ({
      interest: entry.interest,
      participants: entry.memberIds.size,
      connected: entry.connectedIds.size,
      mutual: entry.mutual,
      following: entry.following,
      follower: entry.follower,
      checkins: entry.checkins,
      completed: entry.completed,
      connectedSharePercent: share(
        entry.connectedIds.size, entry.memberIds.size),
      sharePercent: share(entry.memberIds.size, participants),
      mine: entry.mine,
    }));
  return {
    rows,
    participants,
    connected,
    mutual,
    kinds: byInterest.size,
    unknown,
    connectedSharePercent: share(connected, participants),
    quiet: tiers === null || participants === 0,
  };
}

// --- 6. My follower weekly trend -----------------------------------------

export type FwtWeekLabel = 'w3' | 'w2' | 'w1' | 'w0';

export type FwtWeek = {
  label: FwtWeekLabel;
  followers: number;
  mutual: number;
};

export type Fwt = {
  weeks: FwtWeek[];
  new28d: number;
  prior28d: number;
  total: number;
  today: number;
  mutual28d: number;
  pending: number;
  activeDays28d: number;
  busiest: FwtWeekLabel | null;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeFwt(input: {
  followers: {
    followerId: string; status: string; createdAt: string;
  }[] | null;
  followingIds: string[] | null;
  now?: Date;
}): Fwt {
  const now = input.now ?? new Date();
  const todayStart = new Date(
    now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const labels: FwtWeekLabel[] = ['w3', 'w2', 'w1', 'w0'];
  const weeks: FwtWeek[] = labels.map((label) => ({
    label, followers: 0, mutual: 0,
  }));
  const following = new Set(input.followingIds ?? []);
  const seen = new Set<string>();
  const activeDays = new Set<string>();
  let prior28d = 0;
  let total = 0;
  let today = 0;
  let pending = 0;
  for (const follower of input.followers ?? []) {
    if (!follower.followerId || seen.has(follower.followerId)) continue;
    seen.add(follower.followerId);
    if (follower.status === 'pending') {
      pending += 1;
      continue;
    }
    if (follower.status && follower.status !== 'active'
      && follower.status !== 'accepted') continue;
    total += 1;
    const time = timeOf(follower.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    if (inPriorWindow(time, now, 28, 56)) {
      prior28d += 1;
      continue;
    }
    if (!inPastWindow(time, now, 28)) continue;
    const ageDays = (now.getTime() - time) / DAY_MS;
    const index = ageDays < 7 ? 3 : ageDays < 14 ? 2
      : ageDays < 21 ? 1 : 0;
    weeks[index].followers += 1;
    if (following.has(follower.followerId)) {
      weeks[index].mutual += 1;
    }
    if (time >= todayStart) today += 1;
    const date = new Date(time);
    activeDays.add(
      `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`);
  }
  const new28d = weeks.reduce((sum, week) => sum + week.followers, 0);
  const busiest = new28d === 0 ? null
    : weeks.reduce((best, week) => (
      week.followers > best.followers ? week : best
    ), weeks[0]).label;
  return {
    weeks,
    new28d,
    prior28d,
    total,
    today,
    mutual28d: weeks.reduce((sum, week) => sum + week.mutual, 0),
    pending,
    activeDays28d: activeDays.size,
    busiest,
    direction: directionOf(new28d, prior28d),
    quiet: input.followers === null || total === 0,
  };
}

// --- Admin aggregates ----------------------------------------------------

export type Batch90AdminMetrics = {
  hmConversations7d: number | null;
  hmPrior7d: number | null;
  hmMembers7d: number | null;
  ctrtCheckins14d: number | null;
  ctrtPrior14d: number | null;
  ctrtPairs28d: number | null;
  pifsParticipants: number | null;
  pifsKinds: number | null;
  pifsPairs: number | null;
  fwtNew28d: number | null;
  fwtPrior28d: number | null;
  fwtMembers28d: number | null;
};

export const BATCH90_ADMIN_UNAVAILABLE: Batch90AdminMetrics = {
  hmConversations7d: null, hmPrior7d: null, hmMembers7d: null,
  ctrtCheckins14d: null, ctrtPrior14d: null, ctrtPairs28d: null,
  pifsParticipants: null, pifsKinds: null, pifsPairs: null,
  fwtNew28d: null, fwtPrior28d: null, fwtMembers28d: null,
};

/** Active follow pairs whose both ends sit in one shared
 *  bucket (same challenge). */
function sharedPairs(
  buckets: Map<string, Set<string>>,
  follows: { followerId: string; followedId: string;
    status: string }[],
): number {
  const pairs = new Set<string>();
  for (const link of follows) {
    if (link.status && link.status !== 'active'
      && link.status !== 'accepted') continue;
    if (!link.followerId || !link.followedId
      || link.followerId === link.followedId) continue;
    for (const members of buckets.values()) {
      if (members.has(link.followerId)
        && members.has(link.followedId)) {
        pairs.add([link.followerId, link.followedId]
          .sort().join('|'));
        break;
      }
    }
  }
  return pairs.size;
}

export function summarizeBatch90AdminMetrics(input: {
  messages: {
    conversationId: string; senderId: string;
    createdAt: string;
  }[] | null;
  challenges: {
    id: string; title: string; topic: string; seed?: boolean;
  }[] | null;
  challengeTopicKnown: boolean;
  checkins: {
    challengeId: string; userId: string; createdAt: string;
    reviewStatus?: string | null;
  }[] | null;
  profiles: {
    id: string; interests: string[]; city: string;
    visibility?: string | null;
  }[] | null;
  profileInterestsKnown: boolean;
  profileCityKnown: boolean;
  participants: {
    challengeId: string; userId: string;
  }[] | null;
  follows: {
    followerId: string; followedId: string; status: string;
    createdAt: string;
  }[] | null;
  now?: Date;
}): Batch90AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch90AdminMetrics = { ...BATCH90_ADMIN_UNAVAILABLE };

  // 3. Conversations with a message in the last 7 days
  // against the prior 7 days.
  if (input.messages !== null) {
    const recentConversations = new Set<string>();
    const priorConversations = new Set<string>();
    const members = new Set<string>();
    for (const message of input.messages) {
      if (!message.conversationId) continue;
      const time = timeOf(message.createdAt);
      if (inPastWindow(time, now, 7)) {
        recentConversations.add(message.conversationId);
        if (message.senderId) members.add(message.senderId);
      } else if (inPriorWindow(time, now, 7, 14)) {
        priorConversations.add(message.conversationId);
      }
    }
    metrics.hmConversations7d = recentConversations.size;
    metrics.hmPrior7d = priorConversations.size;
    metrics.hmMembers7d = members.size;
  }

  // 4. Challenge topic x declared-city check-ins, last
  // 14 days against the prior 14.
  if (input.challenges !== null && input.challengeTopicKnown
    && input.checkins !== null
    && input.profiles !== null && input.profileCityKnown) {
    const cities: Record<string, string> = {};
    for (const profile of input.profiles) {
      if (profile.visibility === 'private') continue;
      cities[profile.id] = profile.city ?? '';
    }
    const summary = summarizeCtrt({
      challenges: input.challenges,
      checkins: input.checkins,
      cities,
      now,
    });
    metrics.ctrtCheckins14d = summary.checkins14d;
    metrics.ctrtPrior14d = summary.prior14d;
    metrics.ctrtPairs28d = summary.pairs;
  }

  // 5. Challenge participants, their declared interest
  // kinds and the follow pairs inside one challenge.
  if (input.participants !== null) {
    const buckets = new Map<string, Set<string>>();
    const people = new Set<string>();
    for (const participant of input.participants) {
      if (!participant.userId) continue;
      people.add(participant.userId);
      const bucket = buckets.get(participant.challengeId)
        ?? new Set<string>();
      bucket.add(participant.userId);
      buckets.set(participant.challengeId, bucket);
    }
    metrics.pifsParticipants = people.size;
    if (input.profiles !== null && input.profileInterestsKnown) {
      const kinds = new Set<string>();
      for (const profile of input.profiles) {
        if (!people.has(profile.id)
          || profile.visibility === 'private') continue;
        for (const interest of profile.interests ?? []) {
          if (norm(interest)) kinds.add(norm(interest));
        }
      }
      metrics.pifsKinds = kinds.size;
    }
    if (input.follows !== null) {
      metrics.pifsPairs = sharedPairs(buckets, input.follows);
    }
  }

  // 6. New active follows in the last 28 days against
  // the prior 28, and members who gained one.
  if (input.follows !== null) {
    let new28d = 0;
    let prior28d = 0;
    const members = new Set<string>();
    const seen = new Set<string>();
    for (const link of input.follows) {
      if (link.status && link.status !== 'active'
        && link.status !== 'accepted') continue;
      if (!link.followerId || !link.followedId
        || link.followerId === link.followedId) continue;
      const key = `${link.followerId}|${link.followedId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const time = timeOf(link.createdAt);
      if (inPastWindow(time, now, 28)) {
        new28d += 1;
        members.add(link.followedId);
      } else if (inPriorWindow(time, now, 28, 56)) {
        prior28d += 1;
      }
    }
    metrics.fwtNew28d = new28d;
    metrics.fwtPrior28d = prior28d;
    metrics.fwtMembers28d = members.size;
  }

  return metrics;
}
