/**
 * Batch unit 76 pure logic, six units in one PR, no migration:
 * 1. Home my-interest week: activity around my declared
 *    interests over the last 7 days against the prior 7,
 *    plus meetups coming in the next 7. Loaded real rows
 *    only; sample, seed and scheduled rows never count.
 * 2. Explore group topic trend: real groups by topic with
 *    their meetup supply in the next 28 days against the
 *    following 28. Scheduled supply, not search demand.
 *    Member counts sum only where readable.
 * 3. Meetup attendee interest trend: declared interests of
 *    members who RSVP'd in the last 7 days against earlier
 *    joiners, by share of each cohort. Undated RSVPs stay
 *    unknown and are never placed in a cohort.
 * 4. Group board photo trend: photo posts over the last
 *    four weeks against the prior four. Announcements are
 *    excluded and stated.
 * 5. Challenge participant follow summary: readable follow
 *    links between me and the other participants only.
 *    Other members' follow graphs are not read, and private
 *    profiles' interests stay unknown.
 * 6. My meetup month: this calendar month against last
 *    month from my RSVP and hosting rows. RSVP-based, not
 *    an attendance record, and the panel says so.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, titles, topics
 * and bodies are never reported.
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

function inPastWindow(time: number, now: Date, days: number): boolean {
  return Number.isFinite(time)
    && time >= now.getTime() - days * DAY_MS
    && time <= now.getTime();
}

export type TrendDirection = 'up' | 'down' | 'flat' | 'new';

function directionOf(current: number, prior: number): TrendDirection {
  if (current > 0 && prior === 0) return 'new';
  if (current > prior) return 'up';
  if (current < prior) return 'down';
  return 'flat';
}

// --- 1. Home my-interest week ------------------------------------------

export type MyInterestWeekRow = {
  interest: string;
  posts7d: number;
  postsPrior7d: number;
  direction: TrendDirection;
  reactions7d: number;
  authors7d: number;
  meetupsNext7d: number;
  goingNext7d: number;
  challengesSoon: number;
  groups: number;
  nextMeetupId: string;
  nextMeetupTitle: string;
};

export type MyInterestWeek = {
  rows: MyInterestWeekRow[];
  interests: number;
  activeInterests: number;
  posts7d: number;
  postsPrior7d: number;
  meetupsNext7d: number;
  challengesSoon: number;
  groups: number;
  quiet: boolean;
};

export function summarizeMyInterestWeek(input: {
  interests: string[];
  posts: {
    id: string; authorId: string; createdAt: string;
    topics?: string[]; likeCount?: number; commentCount?: number;
    sample?: boolean; scheduledAt?: string | null;
  }[];
  meetups: {
    id: string; topic: string; title: string; startsAt: string;
    goingCount?: number; sample?: boolean; seed?: boolean;
  }[];
  challenges: {
    id: string; topic: string; startsOn: string; endsOn: string;
    seed?: boolean;
  }[];
  groups: {
    id: string; topic: string; sample?: boolean; seed?: boolean;
    status?: string;
  }[];
  now?: Date;
}): MyInterestWeek {
  const now = input.now ?? new Date();
  const interests = [...new Set(
    (input.interests ?? []).map(norm).filter(Boolean))];
  type Entry = Omit<MyInterestWeekRow, 'direction' | 'authors7d'> & {
    authors: Set<string>; nextAt: string;
  };
  const byInterest = new Map<string, Entry>();
  for (const interest of interests) {
    byInterest.set(interest, {
      interest, posts7d: 0, postsPrior7d: 0, reactions7d: 0,
      authors: new Set<string>(), meetupsNext7d: 0, goingNext7d: 0,
      challengesSoon: 0, groups: 0, nextMeetupId: '',
      nextMeetupTitle: '', nextAt: '',
    });
  }
  const seenPosts = new Set<string>();
  for (const post of input.posts) {
    if (!post.id || seenPosts.has(post.id) || post.sample
      || post.scheduledAt) continue;
    const time = timeOf(post.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()
      || time < now.getTime() - 14 * DAY_MS) continue;
    seenPosts.add(post.id);
    const recent = inPastWindow(time, now, 7);
    const reactions = Math.max(0, post.likeCount || 0)
      + Math.max(0, post.commentCount || 0);
    for (const topic of new Set(
      (post.topics ?? []).map(norm).filter(Boolean))) {
      const entry = byInterest.get(topic);
      if (!entry) continue;
      if (recent) {
        entry.posts7d += 1;
        entry.reactions7d += reactions;
        if (post.authorId) entry.authors.add(post.authorId);
      } else {
        entry.postsPrior7d += 1;
      }
    }
  }
  const seenMeetups = new Set<string>();
  for (const meetup of input.meetups) {
    if (!meetup.id || seenMeetups.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    const entry = byInterest.get(norm(meetup.topic));
    if (!entry) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()
      || time > now.getTime() + 7 * DAY_MS) continue;
    seenMeetups.add(meetup.id);
    entry.meetupsNext7d += 1;
    entry.goingNext7d += Math.max(0, meetup.goingCount || 0);
    if (!entry.nextAt || meetup.startsAt < entry.nextAt) {
      entry.nextAt = meetup.startsAt;
      entry.nextMeetupId = meetup.id;
      entry.nextMeetupTitle = meetup.title;
    }
  }
  const seenChallenges = new Set<string>();
  for (const challenge of input.challenges) {
    if (!challenge.id || seenChallenges.has(challenge.id)
      || challenge.seed) continue;
    const entry = byInterest.get(norm(challenge.topic));
    if (!entry) continue;
    const starts = timeOf(challenge.startsOn);
    const ends = timeOf(challenge.endsOn);
    if (!Number.isFinite(starts) || !Number.isFinite(ends)) continue;
    // Active now or starting within the next 7 days.
    if (ends < now.getTime() - DAY_MS
      || starts > now.getTime() + 7 * DAY_MS) continue;
    seenChallenges.add(challenge.id);
    entry.challengesSoon += 1;
  }
  const seenGroups = new Set<string>();
  for (const group of input.groups) {
    if (!group.id || seenGroups.has(group.id) || group.sample
      || group.seed || group.status === 'archived') continue;
    const entry = byInterest.get(norm(group.topic));
    if (!entry) continue;
    seenGroups.add(group.id);
    entry.groups += 1;
  }
  const rows = [...byInterest.values()]
    .map(({ authors, nextAt: _nextAt, ...row }): MyInterestWeekRow => ({
      ...row,
      authors7d: authors.size,
      direction: directionOf(row.posts7d, row.postsPrior7d),
    }))
    .sort((a, b) => (b.posts7d + b.meetupsNext7d + b.challengesSoon)
      - (a.posts7d + a.meetupsNext7d + a.challengesSoon)
      || b.reactions7d - a.reactions7d
      || a.interest.localeCompare(b.interest))
    .slice(0, 5);
  const posts7d = rows.reduce((sum, row) => sum + row.posts7d, 0);
  const postsPrior7d = rows.reduce(
    (sum, row) => sum + row.postsPrior7d, 0);
  const meetupsNext7d = rows.reduce(
    (sum, row) => sum + row.meetupsNext7d, 0);
  const challengesSoon = rows.reduce(
    (sum, row) => sum + row.challengesSoon, 0);
  const groups = rows.reduce((sum, row) => sum + row.groups, 0);
  return {
    rows,
    interests: interests.length,
    activeInterests: rows.filter((row) => row.posts7d > 0
      || row.meetupsNext7d > 0 || row.challengesSoon > 0).length,
    posts7d,
    postsPrior7d,
    meetupsNext7d,
    challengesSoon,
    groups,
    quiet: interests.length === 0
      || (posts7d === 0 && postsPrior7d === 0 && meetupsNext7d === 0
        && challengesSoon === 0),
  };
}

// --- 2. Explore group topic trend --------------------------------------

export type GroupTopicTrendRow = {
  topic: string;
  groups: number;
  newGroups28d: number;
  next28d: number;
  following28d: number;
  direction: TrendDirection;
  going: number;
  knownMembers: number;
  unknownMemberGroups: number;
  myGroups: number;
  representativeGroupId: string;
  representativeGroupName: string;
};

export type GroupTopicTrend = {
  rows: GroupTopicTrendRow[];
  groups: number;
  topics: number;
  next28d: number;
  following28d: number;
  newGroups28d: number;
  unassignedMeetups: number;
  quiet: boolean;
};

export function summarizeGroupTopicTrend(input: {
  groups: {
    id: string; name: string; topic: string;
    memberCount: number | null; upcomingCount?: number;
    createdAt?: string; member?: boolean; mine?: boolean;
    sample?: boolean; seed?: boolean; status?: string;
  }[];
  meetups: {
    id: string; communityId: string; startsAt: string;
    goingCount?: number; sample?: boolean; seed?: boolean;
  }[];
  now?: Date;
}): GroupTopicTrend {
  const now = input.now ?? new Date();
  type Entry = Omit<GroupTopicTrendRow,
    'direction' | 'representativeGroupId' | 'representativeGroupName'> & {
    representativeGroupId: string;
    representativeGroupName: string;
    representativeUpcoming: number;
  };
  const byTopic = new Map<string, Entry>();
  const topicByGroup = new Map<string, string>();
  const seenGroups = new Set<string>();
  let groups = 0;
  let newGroups28d = 0;
  for (const group of input.groups) {
    if (!group.id || seenGroups.has(group.id) || group.sample
      || group.seed || group.status === 'archived') continue;
    const topic = norm(group.topic);
    if (!topic) continue;
    seenGroups.add(group.id);
    topicByGroup.set(group.id, topic);
    groups += 1;
    const entry = byTopic.get(topic) ?? {
      topic, groups: 0, newGroups28d: 0, next28d: 0, following28d: 0,
      going: 0, knownMembers: 0, unknownMemberGroups: 0, myGroups: 0,
      representativeGroupId: group.id,
      representativeGroupName: group.name,
      representativeUpcoming: -1,
    };
    entry.groups += 1;
    if (group.createdAt
      && inPastWindow(timeOf(group.createdAt), now, 28)) {
      entry.newGroups28d += 1;
      newGroups28d += 1;
    }
    if (group.memberCount === null || group.memberCount === undefined) {
      entry.unknownMemberGroups += 1;
    } else {
      entry.knownMembers += Math.max(0, group.memberCount);
    }
    if (group.member || group.mine) entry.myGroups += 1;
    const upcoming = Math.max(0, group.upcomingCount || 0);
    if (upcoming > entry.representativeUpcoming) {
      entry.representativeUpcoming = upcoming;
      entry.representativeGroupId = group.id;
      entry.representativeGroupName = group.name;
    }
    byTopic.set(topic, entry);
  }
  const seenMeetups = new Set<string>();
  let next28d = 0;
  let following28d = 0;
  let unassignedMeetups = 0;
  for (const meetup of input.meetups) {
    if (!meetup.id || seenMeetups.has(meetup.id) || meetup.sample
      || meetup.seed) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < now.getTime()
      || time > now.getTime() + 56 * DAY_MS) continue;
    seenMeetups.add(meetup.id);
    const topic = topicByGroup.get(meetup.communityId);
    if (!topic) {
      unassignedMeetups += 1;
      continue;
    }
    const entry = byTopic.get(topic);
    if (!entry) continue;
    if (time <= now.getTime() + 28 * DAY_MS) {
      entry.next28d += 1;
      entry.going += Math.max(0, meetup.goingCount || 0);
      next28d += 1;
    } else {
      entry.following28d += 1;
      following28d += 1;
    }
  }
  const rows = [...byTopic.values()]
    .map(({ representativeUpcoming: _upcoming, ...row }):
      GroupTopicTrendRow => ({
      ...row,
      direction: directionOf(row.following28d, row.next28d),
    }))
    .sort((a, b) => (b.next28d + b.following28d)
      - (a.next28d + a.following28d)
      || b.groups - a.groups
      || a.topic.localeCompare(b.topic))
    .slice(0, 5);
  return {
    rows,
    groups,
    topics: byTopic.size,
    next28d,
    following28d,
    newGroups28d,
    unassignedMeetups,
    quiet: groups === 0,
  };
}

// --- 3. Meetup attendee interest trend ---------------------------------

export type AttendeeInterestTrendRow = {
  interest: string;
  recent: number;
  earlier: number;
  total: number;
  recentSharePercent: number;
  earlierSharePercent: number;
  direction: TrendDirection;
  mine: boolean;
};

export type AttendeeInterestTrend = {
  rows: AttendeeInterestTrendRow[];
  attendees: number;
  recentAttendees: number;
  earlierAttendees: number;
  unknownDate: number;
  withInterests: number;
  kinds: number;
  quiet: boolean;
};

export function summarizeAttendeeInterestTrend(input: {
  attendees: {
    userId: string; interests?: string[];
    visibility?: string | null; mine?: boolean;
  }[];
  rsvpDates: { userId: string; createdAt: string }[];
  myInterests: string[];
  now?: Date;
}): AttendeeInterestTrend {
  const now = input.now ?? new Date();
  const dateByUser = new Map<string, number>();
  for (const row of input.rsvpDates) {
    const time = timeOf(row.createdAt);
    if (!row.userId || !Number.isFinite(time)
      || time > now.getTime()) continue;
    const prior = dateByUser.get(row.userId);
    if (prior === undefined || time < prior) {
      dateByUser.set(row.userId, time);
    }
  }
  const myInterests = new Set(
    (input.myInterests ?? []).map(norm).filter(Boolean));
  type Entry = { recent: number; earlier: number };
  const byInterest = new Map<string, Entry>();
  const seen = new Set<string>();
  let attendees = 0;
  let recentAttendees = 0;
  let earlierAttendees = 0;
  let unknownDate = 0;
  let withInterests = 0;
  for (const attendee of input.attendees) {
    if (!attendee.userId || seen.has(attendee.userId)) continue;
    seen.add(attendee.userId);
    attendees += 1;
    const interests = attendee.visibility === 'private'
      && !attendee.mine ? []
      : [...new Set(
        (attendee.interests ?? []).map(norm).filter(Boolean))];
    if (interests.length > 0) withInterests += 1;
    const time = dateByUser.get(attendee.userId);
    if (time === undefined) {
      unknownDate += 1;
      continue;
    }
    const recent = inPastWindow(time, now, 7);
    if (recent) recentAttendees += 1;
    else earlierAttendees += 1;
    for (const interest of interests) {
      const entry = byInterest.get(interest)
        ?? { recent: 0, earlier: 0 };
      if (recent) entry.recent += 1;
      else entry.earlier += 1;
      byInterest.set(interest, entry);
    }
  }
  const rows = [...byInterest.entries()]
    .map(([interest, entry]): AttendeeInterestTrendRow => {
      const recentSharePercent = share(entry.recent, recentAttendees);
      const earlierSharePercent = share(
        entry.earlier, earlierAttendees);
      return {
        interest,
        recent: entry.recent,
        earlier: entry.earlier,
        total: entry.recent + entry.earlier,
        recentSharePercent,
        earlierSharePercent,
        direction: entry.recent > 0 && entry.earlier === 0 ? 'new'
          : recentSharePercent > earlierSharePercent ? 'up'
            : recentSharePercent < earlierSharePercent ? 'down'
              : 'flat',
        mine: myInterests.has(interest),
      };
    })
    .sort((a, b) => b.total - a.total
      || b.recent - a.recent
      || a.interest.localeCompare(b.interest))
    .slice(0, 5);
  return {
    rows,
    attendees,
    recentAttendees,
    earlierAttendees,
    unknownDate,
    withInterests,
    kinds: byInterest.size,
    quiet: attendees < 2 || byInterest.size === 0
      || recentAttendees + earlierAttendees === 0,
  };
}

// --- 4. Group board photo trend ----------------------------------------

export type BoardPhotoTrendWeek = {
  label: 'thisWeek' | 'weeksAgo1' | 'weeksAgo2' | 'weeksAgo3';
  posts: number;
  photoPosts: number;
  authors: number;
  sharePercent: number;
};

export type BoardPhotoTrend = {
  weeks: BoardPhotoTrendWeek[];
  posts28d: number;
  photoPosts28d: number;
  sharePercent: number;
  priorPhotoPosts28d: number;
  direction: TrendDirection;
  authors28d: number;
  categories28d: number;
  topCategory: string;
  latestPhotoPostId: string;
  latestPhotoAuthor: string;
  quiet: boolean;
};

export function summarizeBoardPhotoTrend(input: {
  posts: {
    id: string; userId: string; displayName?: string;
    createdAt: string; kind?: string; category?: string;
    photoUrl?: string | null; photoPath?: string | null;
  }[];
  now?: Date;
}): BoardPhotoTrend {
  const now = input.now ?? new Date();
  const labels: BoardPhotoTrendWeek['label'][] = [
    'weeksAgo3', 'weeksAgo2', 'weeksAgo1', 'thisWeek',
  ];
  const buckets = labels.map(() => ({
    posts: 0, photoPosts: 0, authors: new Set<string>(),
  }));
  const seen = new Set<string>();
  const authors28d = new Set<string>();
  const categoryCounts = new Map<string, number>();
  let priorPhotoPosts28d = 0;
  let priorPosts28d = 0;
  let latestPhotoPostId = '';
  let latestPhotoAuthor = '';
  let latestAt = '';
  for (const post of input.posts) {
    if (!post.id || seen.has(post.id)
      || post.kind === 'announcement') continue;
    const time = timeOf(post.createdAt);
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const ageDays = (now.getTime() - time) / DAY_MS;
    if (ageDays >= 56) continue;
    seen.add(post.id);
    const hasPhoto = !!(post.photoUrl || post.photoPath);
    if (ageDays >= 28) {
      priorPosts28d += 1;
      if (hasPhoto) priorPhotoPosts28d += 1;
      continue;
    }
    const index = 3 - Math.min(3, Math.floor(ageDays / 7));
    const bucket = buckets[index];
    bucket.posts += 1;
    if (hasPhoto) {
      bucket.photoPosts += 1;
      if (post.userId) {
        bucket.authors.add(post.userId);
        authors28d.add(post.userId);
      }
      const category = norm(post.category ?? '');
      if (category) {
        categoryCounts.set(
          category, (categoryCounts.get(category) ?? 0) + 1);
      }
      if (post.createdAt > latestAt) {
        latestAt = post.createdAt;
        latestPhotoPostId = post.id;
        latestPhotoAuthor = post.displayName ?? '';
      }
    }
  }
  const weeks = buckets.map((bucket, index): BoardPhotoTrendWeek => ({
    label: labels[index],
    posts: bucket.posts,
    photoPosts: bucket.photoPosts,
    authors: bucket.authors.size,
    sharePercent: share(bucket.photoPosts, bucket.posts),
  }));
  const posts28d = weeks.reduce((sum, week) => sum + week.posts, 0);
  const photoPosts28d = weeks.reduce(
    (sum, week) => sum + week.photoPosts, 0);
  const topCategory = [...categoryCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0]
    ?? '';
  return {
    weeks,
    posts28d,
    photoPosts28d,
    sharePercent: share(photoPosts28d, posts28d),
    priorPhotoPosts28d,
    direction: directionOf(photoPosts28d, priorPhotoPosts28d),
    authors28d: authors28d.size,
    categories28d: categoryCounts.size,
    topCategory,
    latestPhotoPostId,
    latestPhotoAuthor,
    quiet: posts28d === 0 && priorPosts28d === 0,
  };
}

// --- 5. Challenge participant follow summary ---------------------------

export type ParticipantFollowRow = {
  userId: string;
  displayName: string;
  relation: 'mutual' | 'following' | 'follower' | 'none';
  sharedInterests: string[];
  checkinCount: number;
  progress: number;
  completed: boolean;
  isCreator: boolean;
};

export type ParticipantFollowSummary = {
  rows: ParticipantFollowRow[];
  participants: number;
  following: number;
  followers: number;
  mutual: number;
  notYet: number;
  connectedSharePercent: number;
  connectedActive: number;
  quiet: boolean;
};

export function summarizeParticipantFollowSummary(input: {
  participants: {
    userId: string; displayName: string; username?: string;
    mine?: boolean; checkinCount?: number; progress?: number;
    completed?: boolean; isCreator?: boolean;
    interests?: string[]; visibility?: string | null;
  }[];
  myUserId: string | null;
  myInterests: string[];
  followingIds: string[];
  followerIds: string[];
}): ParticipantFollowSummary {
  const following = new Set(input.followingIds);
  const followers = new Set(input.followerIds);
  const myInterests = new Set(
    (input.myInterests ?? []).map(norm).filter(Boolean));
  const seen = new Set<string>();
  const rows: ParticipantFollowRow[] = [];
  let followingCount = 0;
  let followerCount = 0;
  let mutual = 0;
  let connectedActive = 0;
  for (const participant of input.participants) {
    if (!participant.userId || seen.has(participant.userId)
      || participant.mine
      || participant.userId === input.myUserId) continue;
    seen.add(participant.userId);
    const iFollow = following.has(participant.userId);
    const followsMe = followers.has(participant.userId);
    if (iFollow) followingCount += 1;
    if (followsMe) followerCount += 1;
    if (iFollow && followsMe) mutual += 1;
    const checkinCount = Math.max(0, participant.checkinCount || 0);
    if ((iFollow || followsMe) && checkinCount > 0) {
      connectedActive += 1;
    }
    const shared = participant.visibility === 'private' ? []
      : [...new Set(
        (participant.interests ?? []).map(norm).filter(Boolean))]
        .filter((interest) => myInterests.has(interest));
    rows.push({
      userId: participant.userId,
      displayName: participant.displayName
        || participant.username || '',
      relation: iFollow && followsMe ? 'mutual'
        : iFollow ? 'following'
          : followsMe ? 'follower' : 'none',
      sharedInterests: shared,
      checkinCount,
      progress: Math.min(100, Math.max(0, participant.progress || 0)),
      completed: participant.completed === true,
      isCreator: participant.isCreator === true,
    });
  }
  const rank = { mutual: 0, following: 1, follower: 2, none: 3 };
  rows.sort((a, b) => rank[a.relation] - rank[b.relation]
    || b.sharedInterests.length - a.sharedInterests.length
    || b.checkinCount - a.checkinCount
    || a.displayName.localeCompare(b.displayName));
  const participants = rows.length;
  const connected = rows.filter(
    (row) => row.relation !== 'none').length;
  return {
    rows: rows.slice(0, 5),
    participants,
    following: followingCount,
    followers: followerCount,
    mutual,
    notYet: participants - connected,
    connectedSharePercent: share(connected, participants),
    connectedActive,
    quiet: participants === 0,
  };
}

// --- 6. My meetup month ------------------------------------------------

export type MyMeetupMonthRow = {
  id: string;
  title: string;
  communityName: string;
  startsAt: string;
  status: 'going' | 'waitlisted' | 'hosting';
};

export type MyMeetupMonth = {
  rows: MyMeetupMonthRow[];
  going: number;
  waitlisted: number;
  hosting: number;
  priorGoing: number;
  priorHosting: number;
  direction: TrendDirection;
  groups: number;
  weekend: number;
  activeDays: number;
  nextTitle: string;
  nextStartsAt: string;
  quiet: boolean;
};

export function summarizeMyMeetupMonth(input: {
  meetups: {
    id: string; title: string; communityId: string;
    communityName?: string; startsAt: string;
    myStatus?: string; hosting?: boolean; seed?: boolean;
  }[] | null;
  now?: Date;
}): MyMeetupMonth {
  const now = input.now ?? new Date();
  const monthStart = new Date(
    now.getFullYear(), now.getMonth(), 1).getTime();
  const nextMonthStart = new Date(
    now.getFullYear(), now.getMonth() + 1, 1).getTime();
  const priorStart = new Date(
    now.getFullYear(), now.getMonth() - 1, 1).getTime();
  const seen = new Set<string>();
  const groups = new Set<string>();
  const days = new Set<string>();
  const rows: MyMeetupMonthRow[] = [];
  let going = 0;
  let waitlisted = 0;
  let hosting = 0;
  let priorGoing = 0;
  let priorHosting = 0;
  let weekend = 0;
  let nextTitle = '';
  let nextStartsAt = '';
  for (const meetup of input.meetups ?? []) {
    if (!meetup.id || seen.has(meetup.id) || meetup.seed) continue;
    const time = timeOf(meetup.startsAt);
    if (!Number.isFinite(time) || time < priorStart
      || time >= nextMonthStart) continue;
    const isHosting = meetup.hosting === true;
    const status = isHosting ? 'hosting'
      : meetup.myStatus === 'going' ? 'going'
        : meetup.myStatus === 'waitlisted' ? 'waitlisted' : null;
    if (!status) continue;
    seen.add(meetup.id);
    if (time < monthStart) {
      if (status === 'hosting') priorHosting += 1;
      else if (status === 'going') priorGoing += 1;
      continue;
    }
    if (status === 'hosting') hosting += 1;
    else if (status === 'going') going += 1;
    else waitlisted += 1;
    if (meetup.communityId) groups.add(meetup.communityId);
    const date = new Date(time);
    days.add(date.toDateString());
    if (date.getDay() === 0 || date.getDay() === 6) weekend += 1;
    if (time >= now.getTime() && status !== 'waitlisted'
      && (!nextStartsAt || meetup.startsAt < nextStartsAt)) {
      nextStartsAt = meetup.startsAt;
      nextTitle = meetup.title;
    }
    rows.push({
      id: meetup.id,
      title: meetup.title,
      communityName: meetup.communityName ?? '',
      startsAt: meetup.startsAt,
      status,
    });
  }
  rows.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return {
    rows: rows.slice(0, 5),
    going,
    waitlisted,
    hosting,
    priorGoing,
    priorHosting,
    direction: directionOf(
      going + hosting, priorGoing + priorHosting),
    groups: groups.size,
    weekend,
    activeDays: days.size,
    nextTitle,
    nextStartsAt,
    quiet: going + waitlisted + hosting + priorGoing
      + priorHosting === 0,
  };
}

// --- Admin aggregates (counts only) ------------------------------------

export type Batch76AdminMetrics = {
  interestWeekPosts7d: number | null;
  interestWeekAuthors7d: number | null;
  interestWeekKinds7d: number | null;
  groupTopicTrendGroups: number | null;
  groupTopicTrendNext28d: number | null;
  groupTopicTrendFollowing28d: number | null;
  attendeeInterestTrendRecent7d: number | null;
  attendeeInterestTrendEarlier: number | null;
  attendeeInterestTrendKinds: number | null;
  boardPhotoTrend28d: number | null;
  boardPhotoTrendPrior28d: number | null;
  boardPhotoTrendAuthors28d: number | null;
  participantFollowSummaryMembers: number | null;
  participantFollowSummaryPairs: number | null;
  participantFollowSummaryChallenges: number | null;
  myMeetupMonthGoing: number | null;
  myMeetupMonthWaitlisted: number | null;
  myMeetupMonthHosts: number | null;
};

export const BATCH76_ADMIN_UNAVAILABLE: Batch76AdminMetrics = {
  interestWeekPosts7d: null,
  interestWeekAuthors7d: null,
  interestWeekKinds7d: null,
  groupTopicTrendGroups: null,
  groupTopicTrendNext28d: null,
  groupTopicTrendFollowing28d: null,
  attendeeInterestTrendRecent7d: null,
  attendeeInterestTrendEarlier: null,
  attendeeInterestTrendKinds: null,
  boardPhotoTrend28d: null,
  boardPhotoTrendPrior28d: null,
  boardPhotoTrendAuthors28d: null,
  participantFollowSummaryMembers: null,
  participantFollowSummaryPairs: null,
  participantFollowSummaryChallenges: null,
  myMeetupMonthGoing: null,
  myMeetupMonthWaitlisted: null,
  myMeetupMonthHosts: null,
};

export function summarizeBatch76AdminMetrics(input: {
  posts: { id: string; userId: string; createdAt: string }[] | null;
  topics: { postId: string; topic: string }[] | null;
  communities: {
    id: string; topic: string; status?: string; seed?: boolean;
  }[] | null;
  communityTopicKnown: boolean;
  events: {
    id: string; communityId: string; startsAt: string;
    createdBy?: string; seed?: boolean;
  }[] | null;
  rsvps: {
    eventId: string; userId: string; status: string;
    createdAt: string;
  }[] | null;
  rsvpDateKnown: boolean;
  profiles: {
    id: string; interests: string[]; visibility?: string | null;
  }[] | null;
  boardPosts: {
    id: string; userId: string; createdAt: string;
    kind?: string; hasPhoto: boolean;
  }[] | null;
  boardPhotoKnown: boolean;
  participants: { challengeId: string; userId: string }[] | null;
  follows: {
    followerId: string; followedId: string; status: string;
  }[] | null;
  now?: Date;
}): Batch76AdminMetrics {
  const now = input.now ?? new Date();
  const metrics: Batch76AdminMetrics = { ...BATCH76_ADMIN_UNAVAILABLE };

  if (input.posts !== null && input.topics !== null) {
    const authorByPost = new Map<string, string>();
    const recentIds = new Set<string>();
    for (const post of input.posts) {
      if (!post.id || authorByPost.has(post.id)) continue;
      authorByPost.set(post.id, post.userId);
      if (inPastWindow(timeOf(post.createdAt), now, 7)) {
        recentIds.add(post.id);
      }
    }
    const tagged = new Set<string>();
    const authors = new Set<string>();
    const kinds = new Set<string>();
    for (const row of input.topics) {
      if (!recentIds.has(row.postId)) continue;
      const topic = norm(row.topic);
      if (!topic) continue;
      tagged.add(row.postId);
      kinds.add(topic);
      const author = authorByPost.get(row.postId);
      if (author) authors.add(author);
    }
    metrics.interestWeekPosts7d = tagged.size;
    metrics.interestWeekAuthors7d = authors.size;
    metrics.interestWeekKinds7d = kinds.size;
  }

  const topicByCommunity = new Map<string, string>();
  if (input.communities !== null && input.communityTopicKnown) {
    for (const community of input.communities) {
      if (!community.id || community.seed
        || community.status === 'archived') continue;
      const topic = norm(community.topic);
      if (!topic) continue;
      topicByCommunity.set(community.id, topic);
    }
    metrics.groupTopicTrendGroups = topicByCommunity.size;
  }

  const monthStart = new Date(
    now.getFullYear(), now.getMonth(), 1).getTime();
  const nextMonthStart = new Date(
    now.getFullYear(), now.getMonth() + 1, 1).getTime();
  const monthEventIds = new Set<string>();
  if (input.events !== null) {
    const seen = new Set<string>();
    const hosts = new Set<string>();
    let next28d = 0;
    let following28d = 0;
    for (const event of input.events) {
      if (!event.id || seen.has(event.id) || event.seed) continue;
      const time = timeOf(event.startsAt);
      if (!Number.isFinite(time)) continue;
      seen.add(event.id);
      if (time >= monthStart && time < nextMonthStart) {
        monthEventIds.add(event.id);
        if (event.createdBy) hosts.add(event.createdBy);
      }
      if (input.communities !== null && input.communityTopicKnown
        && topicByCommunity.has(event.communityId)
        && time >= now.getTime()
        && time <= now.getTime() + 56 * DAY_MS) {
        if (time <= now.getTime() + 28 * DAY_MS) next28d += 1;
        else following28d += 1;
      }
    }
    metrics.myMeetupMonthHosts = hosts.size;
    if (input.communities !== null && input.communityTopicKnown) {
      metrics.groupTopicTrendNext28d = next28d;
      metrics.groupTopicTrendFollowing28d = following28d;
    }
  }

  if (input.rsvps !== null) {
    if (input.events !== null) {
      let going = 0;
      let waitlisted = 0;
      const seen = new Set<string>();
      for (const rsvp of input.rsvps) {
        const key = `${rsvp.eventId}:${rsvp.userId}`;
        if (!rsvp.eventId || !rsvp.userId || seen.has(key)
          || !monthEventIds.has(rsvp.eventId)) continue;
        seen.add(key);
        if (rsvp.status === 'going') going += 1;
        else if (rsvp.status === 'waitlisted') waitlisted += 1;
      }
      metrics.myMeetupMonthGoing = going;
      metrics.myMeetupMonthWaitlisted = waitlisted;
    }
    if (input.rsvpDateKnown) {
      const seen = new Set<string>();
      const cohortUsers = new Set<string>();
      let recent = 0;
      let earlier = 0;
      for (const rsvp of input.rsvps) {
        const key = `${rsvp.eventId}:${rsvp.userId}`;
        if (!rsvp.eventId || !rsvp.userId || seen.has(key)
          || rsvp.status !== 'going') continue;
        const time = timeOf(rsvp.createdAt);
        if (!Number.isFinite(time) || time > now.getTime()) continue;
        seen.add(key);
        cohortUsers.add(rsvp.userId);
        if (inPastWindow(time, now, 7)) recent += 1;
        else earlier += 1;
      }
      metrics.attendeeInterestTrendRecent7d = recent;
      metrics.attendeeInterestTrendEarlier = earlier;
      if (input.profiles !== null) {
        const kinds = new Set<string>();
        for (const profile of input.profiles) {
          if (!cohortUsers.has(profile.id)
            || profile.visibility === 'private') continue;
          for (const interest of profile.interests ?? []) {
            const value = norm(interest);
            if (value) kinds.add(value);
          }
        }
        metrics.attendeeInterestTrendKinds = kinds.size;
      }
    }
  }

  if (input.boardPosts !== null && input.boardPhotoKnown) {
    const seen = new Set<string>();
    const authors = new Set<string>();
    let current = 0;
    let prior = 0;
    for (const post of input.boardPosts) {
      if (!post.id || seen.has(post.id) || !post.hasPhoto
        || post.kind === 'announcement') continue;
      const time = timeOf(post.createdAt);
      if (!Number.isFinite(time) || time > now.getTime()) continue;
      const ageDays = (now.getTime() - time) / DAY_MS;
      if (ageDays >= 56) continue;
      seen.add(post.id);
      if (ageDays < 28) {
        current += 1;
        if (post.userId) authors.add(post.userId);
      } else {
        prior += 1;
      }
    }
    metrics.boardPhotoTrend28d = current;
    metrics.boardPhotoTrendPrior28d = prior;
    metrics.boardPhotoTrendAuthors28d = authors.size;
  }

  if (input.participants !== null) {
    const byChallenge = new Map<string, Set<string>>();
    const members = new Set<string>();
    for (const participant of input.participants) {
      if (!participant.challengeId || !participant.userId) continue;
      const set = byChallenge.get(participant.challengeId)
        ?? new Set<string>();
      set.add(participant.userId);
      byChallenge.set(participant.challengeId, set);
      members.add(participant.userId);
    }
    metrics.participantFollowSummaryMembers = members.size;
    if (input.follows !== null) {
      const pairs = new Set<string>();
      const challenges = new Set<string>();
      for (const follow of input.follows) {
        if (!follow.followerId || !follow.followedId
          || follow.followerId === follow.followedId
          || follow.status !== 'active') continue;
        for (const [challengeId, users] of byChallenge) {
          if (users.has(follow.followerId)
            && users.has(follow.followedId)) {
            pairs.add(`${follow.followerId}:${follow.followedId}`);
            challenges.add(challengeId);
          }
        }
      }
      metrics.participantFollowSummaryPairs = pairs.size;
      metrics.participantFollowSummaryChallenges = challenges.size;
    }
  }

  return metrics;
}
