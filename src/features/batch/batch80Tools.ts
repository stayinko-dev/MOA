/**
 * Batch unit 80, six units in one PR, no migration:
 * 1. Launch checklist doc refreshed to PR #163 (docs only).
 * 2. Admin launch panel refreshed to PR #163 (i18n copy in
 *    batch21Tools; gate states stay honest).
 * 3. Home my challenges this month: joined real challenges
 *    overlapping this calendar month. Home does not load
 *    check-in dates, so check-in counts are totals, stated
 *    in the UI; seed challenges never count.
 * 4. Explore meetup topic trend: real meetups in the next
 *    28 days against the following 28, by declared topic.
 *    This is scheduled supply, not search demand; sample
 *    and seed meetups never count, untopiced stay separate.
 * 5. Participant follow trend: follow links between me and
 *    other participants created in the last 28 days against
 *    the prior 28. Only my own links are read; links
 *    between other members are never shown.
 * 6. My follower month: new active followers this calendar
 *    month against last month, plus pending and mutual.
 *    Unreadable rows hide the panel instead of a fake 0.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles and
 * topics are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function norm(value: string): string {
  return value.trim().toLowerCase();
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

function monthBounds(now: Date) {
  return {
    monthStart: new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
    nextMonthStart: new Date(
      now.getFullYear(), now.getMonth() + 1, 1).getTime(),
    priorStart: new Date(
      now.getFullYear(), now.getMonth() - 1, 1).getTime(),
  };
}

// --- 3. Home my challenges this month ----------------------------------

export type HomeChallengeMonthRow = {
  id: string;
  title: string;
  topic: string;
  startsOn: string;
  endsOn: string;
  progress: number;
  checkinCount: number;
  streak: number;
  checkedInToday: boolean;
  completed: boolean;
  active: boolean;
  starting: boolean;
  ending: boolean;
};

export type HomeChallengeMonth = {
  rows: HomeChallengeMonthRow[];
  challenges: number;
  active: number;
  starting: number;
  ending: number;
  completed: number;
  checkedInToday: number;
  openToday: number;
  averageProgress: number;
  totalCheckins: number;
  quiet: boolean;
};

export function summarizeHomeChallengeMonth(input: {
  challenges: {
    id: string; title: string; topic: string;
    startsOn: string; endsOn: string; joined: boolean;
    myCheckinCount: number; myProgress: number;
    myStreak: number; checkedInToday: boolean;
    completedByMe: boolean; seed?: boolean;
  }[];
  now?: Date;
}): HomeChallengeMonth {
  const now = input.now ?? new Date();
  const { monthStart, nextMonthStart } = monthBounds(now);
  const seen = new Set<string>();
  const rows: HomeChallengeMonthRow[] = [];
  let progressSum = 0;
  let totalCheckins = 0;
  for (const challenge of input.challenges) {
    if (!challenge.id || seen.has(challenge.id) || !challenge.joined
      || challenge.seed) continue;
    const starts = timeOf(challenge.startsOn);
    const ends = timeOf(challenge.endsOn);
    if (!Number.isFinite(starts) || !Number.isFinite(ends)) continue;
    // Overlaps this calendar month (endsOn is a date, so allow
    // the day before monthStart to still overlap).
    if (ends < monthStart - DAY_MS || starts >= nextMonthStart) continue;
    seen.add(challenge.id);
    const progress = Math.min(100, Math.max(0, challenge.myProgress || 0));
    const checkinCount = Math.max(0, challenge.myCheckinCount || 0);
    progressSum += progress;
    totalCheckins += checkinCount;
    rows.push({
      id: challenge.id,
      title: challenge.title,
      topic: norm(challenge.topic),
      startsOn: challenge.startsOn,
      endsOn: challenge.endsOn,
      progress,
      checkinCount,
      streak: Math.max(0, challenge.myStreak || 0),
      checkedInToday: challenge.checkedInToday === true,
      completed: challenge.completedByMe === true,
      active: starts <= now.getTime() + DAY_MS
        && ends >= now.getTime() - DAY_MS,
      starting: starts >= monthStart && starts < nextMonthStart,
      ending: ends >= monthStart - DAY_MS && ends < nextMonthStart,
    });
  }
  rows.sort((a, b) => Number(b.active) - Number(a.active)
    || a.endsOn.localeCompare(b.endsOn)
    || a.title.localeCompare(b.title));
  const activeRows = rows.filter((row) => row.active && !row.completed);
  return {
    rows: rows.slice(0, 5),
    challenges: rows.length,
    active: rows.filter((row) => row.active).length,
    starting: rows.filter((row) => row.starting).length,
    ending: rows.filter((row) => row.ending).length,
    completed: rows.filter((row) => row.completed).length,
    checkedInToday: activeRows.filter(
      (row) => row.checkedInToday).length,
    openToday: activeRows.filter((row) => !row.checkedInToday).length,
    averageProgress: rows.length === 0 ? 0
      : Math.round(progressSum / rows.length),
    totalCheckins,
    quiet: rows.length === 0,
  };
}

// --- 4. Explore meetup topic trend -------------------------------------

export type MeetupTopicTrendRow = {
  topic: string;
  meetupsNext: number;
  meetupsFollowing: number;
  goingNext: number;
  freeNext: number;
  groupsNext: number;
  direction: TrendDirection;
  nextMeetupId: string;
  nextTitle: string;
  nextStartsAt: string;
};

export type MeetupTopicTrend = {
  rows: MeetupTopicTrendRow[];
  meetupsNext: number;
  meetupsFollowing: number;
  kinds: number;
  untopicedNext: number;
  untopicedFollowing: number;
  direction: TrendDirection;
  quiet: boolean;
};

export function summarizeMeetupTopicTrend(input: {
  meetups: {
    id: string; communityId: string; topic: string;
    title: string; startsAt: string; priceKrw: number;
    goingCount: number; sample?: boolean; seed?: boolean;
  }[];
  now?: Date;
}): MeetupTopicTrend {
  const now = input.now ?? new Date();
  const byTopic = new Map<string, {
    meetupsNext: number; meetupsFollowing: number;
    goingNext: number; freeNext: number;
    groupsNext: Set<string>;
    nextMeetupId: string; nextTitle: string; nextStartsAt: string;
  }>();
  const seen = new Set<string>();
  let meetupsNext = 0;
  let meetupsFollowing = 0;
  let untopicedNext = 0;
  let untopicedFollowing = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seen.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()
      || time >= now.getTime() + 56 * DAY_MS) continue;
    seen.add(meetup.id);
    const next = time < now.getTime() + 28 * DAY_MS;
    if (next) meetupsNext += 1;
    else meetupsFollowing += 1;
    const topic = norm(meetup.topic);
    if (!topic) {
      if (next) untopicedNext += 1;
      else untopicedFollowing += 1;
      continue;
    }
    const entry = byTopic.get(topic) ?? {
      meetupsNext: 0, meetupsFollowing: 0, goingNext: 0,
      freeNext: 0, groupsNext: new Set<string>(),
      nextMeetupId: '', nextTitle: '', nextStartsAt: '',
    };
    if (next) {
      entry.meetupsNext += 1;
      entry.goingNext += Math.max(0, meetup.goingCount || 0);
      if (meetup.priceKrw === 0) entry.freeNext += 1;
      if (meetup.communityId) entry.groupsNext.add(meetup.communityId);
      if (!entry.nextStartsAt || meetup.startsAt < entry.nextStartsAt) {
        entry.nextMeetupId = meetup.id;
        entry.nextTitle = meetup.title;
        entry.nextStartsAt = meetup.startsAt;
      }
    } else {
      entry.meetupsFollowing += 1;
    }
    byTopic.set(topic, entry);
  }
  const rows = [...byTopic.entries()].map(([topic, entry]) => ({
    topic,
    meetupsNext: entry.meetupsNext,
    meetupsFollowing: entry.meetupsFollowing,
    goingNext: entry.goingNext,
    freeNext: entry.freeNext,
    groupsNext: entry.groupsNext.size,
    direction: directionOf(entry.meetupsFollowing, entry.meetupsNext),
    nextMeetupId: entry.nextMeetupId,
    nextTitle: entry.nextTitle,
    nextStartsAt: entry.nextStartsAt,
  })).sort((a, b) => b.meetupsNext - a.meetupsNext
    || b.meetupsFollowing - a.meetupsFollowing
    || a.topic.localeCompare(b.topic)).slice(0, 5);
  return {
    rows,
    meetupsNext,
    meetupsFollowing,
    kinds: byTopic.size,
    untopicedNext,
    untopicedFollowing,
    direction: directionOf(meetupsFollowing, meetupsNext),
    quiet: meetupsNext + meetupsFollowing === 0,
  };
}

// --- 5. Participant follow trend ---------------------------------------

export type ParticipantFollowTrendRow = {
  userId: string;
  displayName: string;
  relation: 'mutual' | 'following' | 'follower' | 'none';
  newestLink: 'recent' | 'prior' | 'older' | 'unknown' | 'none';
  checkinCount: number;
  progress: number;
  completed: boolean;
  isCreator: boolean;
};

export type ParticipantFollowTrend = {
  rows: ParticipantFollowTrendRow[];
  participants: number;
  connected: number;
  connectedSharePercent: number;
  linksRecent: number;
  linksPrior: number;
  followingRecent: number;
  followerRecent: number;
  mutualRecent: number;
  direction: TrendDirection;
  unknownDates: number;
  quiet: boolean;
};

export function summarizeParticipantFollowTrend(input: {
  participants: {
    userId: string; displayName: string; username?: string;
    mine?: boolean; checkinCount?: number; progress?: number;
    completed?: boolean; isCreator?: boolean;
  }[];
  myUserId: string | null;
  links: {
    followerId: string; followedId: string;
    status: string; createdAt: string;
  }[] | null;
  now?: Date;
}): ParticipantFollowTrend {
  const empty: ParticipantFollowTrend = {
    rows: [], participants: 0, connected: 0,
    connectedSharePercent: 0, linksRecent: 0, linksPrior: 0,
    followingRecent: 0, followerRecent: 0, mutualRecent: 0,
    direction: 'flat', unknownDates: 0, quiet: true,
  };
  if (input.links === null || !input.myUserId) return empty;
  const now = input.now ?? new Date();
  const myId = input.myUserId;
  const others = new Map<string, (typeof input.participants)[number]>();
  for (const participant of input.participants) {
    if (!participant.userId || participant.mine
      || participant.userId === myId
      || others.has(participant.userId)) continue;
    others.set(participant.userId, participant);
  }
  type LinkState = {
    iFollow: boolean; followsMe: boolean;
    newest: number; recentDirections: Set<string>;
  };
  const byUser = new Map<string, LinkState>();
  const seenLinks = new Set<string>();
  let linksRecent = 0;
  let linksPrior = 0;
  let followingRecent = 0;
  let followerRecent = 0;
  let unknownDates = 0;
  for (const link of input.links) {
    if (link.status !== 'active') continue;
    const iFollow = link.followerId === myId
      && others.has(link.followedId);
    const followsMe = link.followedId === myId
      && others.has(link.followerId);
    if (!iFollow && !followsMe) continue;
    const otherId = iFollow ? link.followedId : link.followerId;
    const key = `${link.followerId}->${link.followedId}`;
    if (seenLinks.has(key)) continue;
    seenLinks.add(key);
    const entry = byUser.get(otherId) ?? {
      iFollow: false, followsMe: false, newest: NaN,
      recentDirections: new Set<string>(),
    };
    if (iFollow) entry.iFollow = true;
    if (followsMe) entry.followsMe = true;
    const time = timeOf(link.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) {
      unknownDates += 1;
    } else {
      if (!Number.isFinite(entry.newest) || time > entry.newest) {
        entry.newest = time;
      }
      if (time >= now.getTime() - 28 * DAY_MS) {
        linksRecent += 1;
        entry.recentDirections.add(iFollow ? 'out' : 'in');
        if (iFollow) followingRecent += 1;
        else followerRecent += 1;
      } else if (time >= now.getTime() - 56 * DAY_MS) {
        linksPrior += 1;
      }
    }
    byUser.set(otherId, entry);
  }
  let mutualRecent = 0;
  const rows: ParticipantFollowTrendRow[] = [];
  for (const [userId, participant] of others) {
    const entry = byUser.get(userId);
    if (entry && entry.recentDirections.size === 2) mutualRecent += 1;
    const newestLink: ParticipantFollowTrendRow['newestLink'] = !entry
      ? 'none'
      : !Number.isFinite(entry.newest) ? 'unknown'
        : entry.newest >= now.getTime() - 28 * DAY_MS ? 'recent'
          : entry.newest >= now.getTime() - 56 * DAY_MS ? 'prior'
            : 'older';
    rows.push({
      userId,
      displayName: participant.displayName
        || participant.username || '',
      relation: entry?.iFollow && entry?.followsMe ? 'mutual'
        : entry?.iFollow ? 'following'
          : entry?.followsMe ? 'follower' : 'none',
      newestLink,
      checkinCount: Math.max(0, participant.checkinCount || 0),
      progress: Math.min(100, Math.max(0, participant.progress || 0)),
      completed: participant.completed === true,
      isCreator: participant.isCreator === true,
    });
  }
  const linkRank = { recent: 0, prior: 1, older: 2, unknown: 3, none: 4 };
  rows.sort((a, b) => linkRank[a.newestLink] - linkRank[b.newestLink]
    || b.checkinCount - a.checkinCount
    || a.displayName.localeCompare(b.displayName));
  const connected = rows.filter((row) => row.relation !== 'none').length;
  return {
    rows: rows.slice(0, 5),
    participants: rows.length,
    connected,
    connectedSharePercent: share(connected, rows.length),
    linksRecent,
    linksPrior,
    followingRecent,
    followerRecent,
    mutualRecent,
    direction: directionOf(linksRecent, linksPrior),
    unknownDates,
    quiet: rows.length === 0,
  };
}

// --- 6. My follower month ----------------------------------------------

export type MyFollowerMonth = {
  total: number;
  newMonth: number;
  priorMonth: number;
  today: number;
  pending: number;
  mutual: number;
  mutualNewMonth: number;
  activeDays: number;
  direction: TrendDirection;
  unknownDates: number;
  quiet: boolean;
};

export function summarizeMyFollowerMonth(input: {
  followers: {
    followerId: string; status: string; createdAt: string;
  }[] | null;
  followingIds: string[] | null;
  now?: Date;
}): MyFollowerMonth {
  const empty: MyFollowerMonth = {
    total: 0, newMonth: 0, priorMonth: 0, today: 0, pending: 0,
    mutual: 0, mutualNewMonth: 0, activeDays: 0,
    direction: 'flat', unknownDates: 0, quiet: true,
  };
  if (input.followers === null) return empty;
  const now = input.now ?? new Date();
  const { monthStart, nextMonthStart, priorStart } = monthBounds(now);
  const following = input.followingIds === null
    ? null : new Set(input.followingIds);
  const seen = new Set<string>();
  const days = new Set<string>();
  const todayKey = now.toDateString();
  let total = 0;
  let newMonth = 0;
  let priorMonth = 0;
  let today = 0;
  let pending = 0;
  let mutual = 0;
  let mutualNewMonth = 0;
  let unknownDates = 0;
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
    if (!Number.isFinite(time) || time > now.getTime()) {
      unknownDates += 1;
      continue;
    }
    if (time >= monthStart && time < nextMonthStart) {
      newMonth += 1;
      const date = new Date(time);
      days.add(date.toDateString());
      if (date.toDateString() === todayKey) today += 1;
      if (isMutual) mutualNewMonth += 1;
    } else if (time >= priorStart && time < monthStart) {
      priorMonth += 1;
    }
  }
  return {
    total,
    newMonth,
    priorMonth,
    today,
    pending,
    mutual,
    mutualNewMonth,
    activeDays: days.size,
    direction: directionOf(newMonth, priorMonth),
    unknownDates,
    quiet: total === 0 && pending === 0,
  };
}

// --- Admin aggregates ----------------------------------------------------

export type Batch80AdminMetrics = {
  homeChallengeMonthChallenges: number | null;
  homeChallengeMonthMembers: number | null;
  homeChallengeMonthCheckins: number | null;
  meetupTopicTrendNext28d: number | null;
  meetupTopicTrendFollowing28d: number | null;
  meetupTopicTrendKinds: number | null;
  participantFollowTrendLinks28d: number | null;
  participantFollowTrendPrior28d: number | null;
  participantFollowTrendChallenges: number | null;
  myFollowerMonthNew: number | null;
  myFollowerMonthMembers: number | null;
  myFollowerMonthPending: number | null;
};

export const BATCH80_ADMIN_UNAVAILABLE: Batch80AdminMetrics = {
  homeChallengeMonthChallenges: null,
  homeChallengeMonthMembers: null,
  homeChallengeMonthCheckins: null,
  meetupTopicTrendNext28d: null,
  meetupTopicTrendFollowing28d: null,
  meetupTopicTrendKinds: null,
  participantFollowTrendLinks28d: null,
  participantFollowTrendPrior28d: null,
  participantFollowTrendChallenges: null,
  myFollowerMonthNew: null,
  myFollowerMonthMembers: null,
  myFollowerMonthPending: null,
};

export function summarizeBatch80AdminMetrics(input: {
  challenges: {
    id: string; startsOn: string; endsOn: string; seed?: boolean;
  }[] | null;
  checkins: {
    id: string; challengeId: string; userId: string;
    createdAt: string; reviewStatus?: string;
  }[] | null;
  meetups: {
    id: string; topic: string; startsAt: string; seed?: boolean;
  }[] | null;
  meetupTopicKnown: boolean;
  participants: { challengeId: string; userId: string }[] | null;
  follows: {
    followerId: string; followedId: string;
    status: string; createdAt: string;
  }[] | null;
  followDateKnown: boolean;
  now?: Date;
}): Batch80AdminMetrics {
  const now = input.now ?? new Date();
  const { monthStart, nextMonthStart } = monthBounds(now);

  let homeChallengeMonthChallenges: number | null = null;
  let homeChallengeMonthMembers: number | null = null;
  let homeChallengeMonthCheckins: number | null = null;
  if (input.challenges !== null && input.checkins !== null) {
    const overlapping = new Set<string>();
    for (const challenge of input.challenges) {
      if (!challenge.id || challenge.seed) continue;
      const starts = timeOf(challenge.startsOn);
      const ends = timeOf(challenge.endsOn);
      if (!Number.isFinite(starts) || !Number.isFinite(ends)) continue;
      if (ends < monthStart - DAY_MS || starts >= nextMonthStart) {
        continue;
      }
      overlapping.add(challenge.id);
    }
    const members = new Set<string>();
    const seen = new Set<string>();
    let checkins = 0;
    for (const checkin of input.checkins) {
      if (!checkin.id || seen.has(checkin.id)
        || checkin.reviewStatus === 'rejected'
        || !overlapping.has(checkin.challengeId)) continue;
      const time = timeOf(checkin.createdAt);
      if (!Number.isFinite(time) || time < monthStart
        || time >= nextMonthStart || time > now.getTime()) continue;
      seen.add(checkin.id);
      checkins += 1;
      if (checkin.userId) members.add(checkin.userId);
    }
    homeChallengeMonthChallenges = overlapping.size;
    homeChallengeMonthMembers = members.size;
    homeChallengeMonthCheckins = checkins;
  }

  let meetupTopicTrendNext28d: number | null = null;
  let meetupTopicTrendFollowing28d: number | null = null;
  let meetupTopicTrendKinds: number | null = null;
  if (input.meetups !== null && input.meetupTopicKnown) {
    const summary = summarizeMeetupTopicTrend({
      meetups: input.meetups.map((meetup) => ({
        ...meetup, communityId: '', title: '',
        priceKrw: 0, goingCount: 0,
      })),
      now,
    });
    meetupTopicTrendNext28d = summary.meetupsNext
      - summary.untopicedNext;
    meetupTopicTrendFollowing28d = summary.meetupsFollowing
      - summary.untopicedFollowing;
    meetupTopicTrendKinds = summary.kinds;
  }

  let participantFollowTrendLinks28d: number | null = null;
  let participantFollowTrendPrior28d: number | null = null;
  let participantFollowTrendChallenges: number | null = null;
  if (input.participants !== null && input.follows !== null
    && input.followDateKnown) {
    const challengesByUser = new Map<string, Set<string>>();
    for (const participant of input.participants) {
      if (!participant.challengeId || !participant.userId) continue;
      const set = challengesByUser.get(participant.userId)
        ?? new Set<string>();
      set.add(participant.challengeId);
      challengesByUser.set(participant.userId, set);
    }
    const seen = new Set<string>();
    const challenges = new Set<string>();
    let linksRecent = 0;
    let linksPrior = 0;
    for (const follow of input.follows) {
      if (follow.status !== 'active'
        || follow.followerId === follow.followedId) continue;
      const key = `${follow.followerId}->${follow.followedId}`;
      if (seen.has(key)) continue;
      const shared = [...(challengesByUser.get(follow.followerId)
        ?? [])].filter((challengeId) => challengesByUser
        .get(follow.followedId)?.has(challengeId));
      if (shared.length === 0) continue;
      const time = timeOf(follow.createdAt);
      if (!Number.isFinite(time) || time > now.getTime()) continue;
      if (time >= now.getTime() - 28 * DAY_MS) {
        seen.add(key);
        linksRecent += 1;
        for (const challengeId of shared) challenges.add(challengeId);
      } else if (time >= now.getTime() - 56 * DAY_MS) {
        seen.add(key);
        linksPrior += 1;
      }
    }
    participantFollowTrendLinks28d = linksRecent;
    participantFollowTrendPrior28d = linksPrior;
    participantFollowTrendChallenges = challenges.size;
  }

  let myFollowerMonthNew: number | null = null;
  let myFollowerMonthMembers: number | null = null;
  let myFollowerMonthPending: number | null = null;
  if (input.follows !== null && input.followDateKnown) {
    const seen = new Set<string>();
    const members = new Set<string>();
    let created = 0;
    let pending = 0;
    for (const follow of input.follows) {
      if (!follow.followerId || !follow.followedId
        || follow.followerId === follow.followedId) continue;
      const key = `${follow.followerId}->${follow.followedId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (follow.status === 'pending') {
        pending += 1;
        continue;
      }
      if (follow.status !== 'active') continue;
      const time = timeOf(follow.createdAt);
      if (!Number.isFinite(time) || time < monthStart
        || time >= nextMonthStart || time > now.getTime()) continue;
      created += 1;
      members.add(follow.followedId);
    }
    myFollowerMonthNew = created;
    myFollowerMonthMembers = members.size;
    myFollowerMonthPending = pending;
  }

  return {
    homeChallengeMonthChallenges,
    homeChallengeMonthMembers,
    homeChallengeMonthCheckins,
    meetupTopicTrendNext28d,
    meetupTopicTrendFollowing28d,
    meetupTopicTrendKinds,
    participantFollowTrendLinks28d,
    participantFollowTrendPrior28d,
    participantFollowTrendChallenges,
    myFollowerMonthNew,
    myFollowerMonthMembers,
    myFollowerMonthPending,
  };
}
