import { regionOfLocation } from '../explore/exploreBrowse';

/**
 * Batch unit 58 pure logic, six units in one PR, no migration:
 * 1. Feed comment-heavy posts: real loaded posts ranked by
 *    comment count, with discussion share facts. Samples
 *    and scheduled posts never count.
 * 2. Explore groups by region: a group has no region of
 *    its own, so its region comes from where its upcoming
 *    meetups actually happen (regionOfLocation). Groups
 *    without a located upcoming meetup stay unplaced.
 * 3. Host's other meetups: other loaded meetups by the
 *    same host (created_by), upcoming first. Only the
 *    meetups already loaded are counted, and the panel
 *    says so.
 * 4. Group member anniversaries: active members whose
 *    next join milestone (100-day steps and yearly) lands
 *    within 30 days, from the member join date. Unknown
 *    join dates stay unknown.
 * 5. Challenge participant activity: who checked in
 *    today / in 7 days, who never started, photo and
 *    review facts from loaded progress and check-ins.
 *    Rejected check-ins never count as activity.
 * 6. My attendance record boost: monthly trend, attended
 *    streaks, most-visited group and weekday from my
 *    past going meetups and host attendance marks.
 *    Unmarked meetups are not treated as no-shows.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, bodies, topics
 * and region names are never reported.
 */

const DAY_MS = 86_400_000;

function timeOf(value: string): number {
  return new Date(value).getTime();
}

function within(value: string, since: number, now: Date): boolean {
  const time = timeOf(value);
  return Number.isFinite(time) && time >= since && time <= now.getTime();
}

function dayNumber(key: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(key ?? '');
  if (!match) return null;
  return Math.floor(Date.UTC(
    Number(match[1]), Number(match[2]) - 1, Number(match[3])) / DAY_MS);
}

function todayKeyOf(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// --- 1. Feed comment-heavy posts -------------------------------------

export type CommentHeavyRow = {
  id: string;
  displayName: string;
  excerpt: string;
  commentCount: number;
  likeCount: number;
  topics: string[];
  ageDays: number;
};

export type CommentHeavyPosts = {
  rows: CommentHeavyRow[];
  discussedPosts: number;
  totalComments: number;
  discussedShare: number;
  discussed7d: number;
  authors: number;
  topTopic: { topic: string; posts: number } | null;
  quiet: boolean;
};

export function summarizeCommentHeavyPosts(input: {
  posts: {
    id: string; authorId: string; displayName: string; body: string;
    createdAt: string; commentCount: number; likeCount: number;
    topics: string[]; sample: boolean; scheduledAt: string | null;
  }[];
  now?: Date;
}): CommentHeavyPosts {
  const now = input.now ?? new Date();
  const real = input.posts.filter((post) => !post.sample
    && !(post.scheduledAt && timeOf(post.scheduledAt) > now.getTime()));
  const discussed = real.filter((post) => post.commentCount > 0);
  const byTopic = new Map<string, number>();
  for (const post of discussed) {
    for (const topic of new Set(post.topics)) {
      byTopic.set(topic, (byTopic.get(topic) ?? 0) + 1);
    }
  }
  const topTopic = [...byTopic.entries()]
    .map(([topic, posts]) => ({ topic, posts }))
    .sort((a, b) => b.posts - a.posts
      || a.topic.localeCompare(b.topic))[0] ?? null;
  return {
    rows: [...discussed]
      .sort((a, b) => b.commentCount - a.commentCount
        || b.likeCount - a.likeCount
        || timeOf(b.createdAt) - timeOf(a.createdAt))
      .slice(0, 4)
      .map((post) => ({
        id: post.id,
        displayName: post.displayName,
        excerpt: post.body.trim().slice(0, 60),
        commentCount: post.commentCount,
        likeCount: Math.max(0, post.likeCount),
        topics: post.topics,
        ageDays: Math.max(0, Math.floor(
          (now.getTime() - timeOf(post.createdAt)) / DAY_MS)),
      })),
    discussedPosts: discussed.length,
    totalComments: discussed.reduce(
      (sum, post) => sum + post.commentCount, 0),
    discussedShare: real.length === 0 ? 0
      : Math.round((discussed.length / real.length) * 100),
    discussed7d: discussed.filter(
      (post) => within(post.createdAt, now.getTime() - 7 * DAY_MS, now),
    ).length,
    authors: new Set(discussed.map((post) => post.authorId)).size,
    topTopic,
    quiet: discussed.length === 0,
  };
}

// --- 2. Explore groups by region -------------------------------------

export type RegionGroupRow = {
  region: string;
  groups: number;
  upcomingMeetups: number;
  openJoin: number;
  topGroups: { id: string; name: string; topic: string }[];
};

export type GroupsByRegion = {
  rows: RegionGroupRow[];
  regions: number;
  groupsPlaced: number;
  groupsUnplaced: number;
  locatedMeetups: number;
  quiet: boolean;
};

export function summarizeGroupsByRegion(input: {
  groups: {
    id: string; name: string; topic: string; joinPolicy: string;
    upcomingCount: number; sample: boolean; seed?: boolean;
    status?: string;
  }[];
  meetups: {
    communityId: string; location: string | null; startsAt: string;
    sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): GroupsByRegion {
  const now = input.now ?? new Date();
  const realGroups = input.groups.filter(
    (group) => !group.sample && !group.seed
      && group.status !== 'archived');
  const groupIds = new Set(realGroups.map((group) => group.id));
  const regionCountsByGroup = new Map<string, Map<string, number>>();
  const meetupsByRegion = new Map<string, number>();
  let locatedMeetups = 0;
  for (const meetup of input.meetups) {
    if (meetup.sample || meetup.seed) continue;
    if (!groupIds.has(meetup.communityId)) continue;
    const starts = timeOf(meetup.startsAt);
    if (!Number.isFinite(starts) || starts < now.getTime()) continue;
    const region = regionOfLocation(meetup.location);
    if (!region) continue;
    locatedMeetups += 1;
    meetupsByRegion.set(region, (meetupsByRegion.get(region) ?? 0) + 1);
    const counts = regionCountsByGroup.get(meetup.communityId)
      ?? new Map<string, number>();
    counts.set(region, (counts.get(region) ?? 0) + 1);
    regionCountsByGroup.set(meetup.communityId, counts);
  }
  const byRegion = new Map<string, typeof realGroups>();
  for (const group of realGroups) {
    const counts = regionCountsByGroup.get(group.id);
    if (!counts || counts.size === 0) continue;
    const region = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
    const list = byRegion.get(region) ?? [];
    list.push(group);
    byRegion.set(region, list);
  }
  const rows = [...byRegion.entries()]
    .map(([region, groups]) => ({
      region,
      groups: groups.length,
      upcomingMeetups: meetupsByRegion.get(region) ?? 0,
      openJoin: groups.filter(
        (group) => group.joinPolicy === 'open').length,
      topGroups: [...groups]
        .sort((a, b) => b.upcomingCount - a.upcomingCount
          || a.name.localeCompare(b.name))
        .slice(0, 3)
        .map((group) => ({
          id: group.id, name: group.name, topic: group.topic,
        })),
    }))
    .sort((a, b) => b.groups - a.groups
      || b.upcomingMeetups - a.upcomingMeetups
      || a.region.localeCompare(b.region))
    .slice(0, 5);
  const placed = [...byRegion.values()]
    .reduce((sum, groups) => sum + groups.length, 0);
  return {
    rows,
    regions: byRegion.size,
    groupsPlaced: placed,
    groupsUnplaced: realGroups.length - placed,
    locatedMeetups,
    quiet: placed === 0,
  };
}

// --- 3. Host's other meetups -----------------------------------------

export type HostOtherRow = {
  id: string;
  title: string;
  communityName: string;
  topic: string;
  startsAt: string;
  goingCount: number;
  free: boolean;
  sameGroup: boolean;
};

export type HostOtherMeetups = {
  rows: HostOtherRow[];
  upcomingCount: number;
  pastCount: number;
  upcomingGoing: number;
  freeUpcoming: number;
  otherGroups: number;
  quiet: boolean;
};

export function summarizeHostOtherMeetups(input: {
  meetups: {
    id: string; communityId: string; communityName: string;
    topic: string; title: string; startsAt: string;
    goingCount: number; priceKrw: number; sample: boolean;
    seed?: boolean; hostId?: string | null;
  }[];
  currentId: string;
  hostId: string | null | undefined;
  communityId: string;
  now?: Date;
}): HostOtherMeetups {
  const now = input.now ?? new Date();
  const others = !input.hostId ? [] : input.meetups.filter(
    (meetup) => meetup.id !== input.currentId
      && !meetup.sample && !meetup.seed
      && meetup.hostId === input.hostId);
  const upcoming = others
    .filter((meetup) => timeOf(meetup.startsAt) >= now.getTime())
    .sort((a, b) => timeOf(a.startsAt) - timeOf(b.startsAt));
  return {
    rows: upcoming.slice(0, 4).map((meetup) => ({
      id: meetup.id,
      title: meetup.title,
      communityName: meetup.communityName,
      topic: meetup.topic,
      startsAt: meetup.startsAt,
      goingCount: Math.max(0, meetup.goingCount),
      free: meetup.priceKrw <= 0,
      sameGroup: meetup.communityId === input.communityId,
    })),
    upcomingCount: upcoming.length,
    pastCount: others.length - upcoming.length,
    upcomingGoing: upcoming.reduce(
      (sum, meetup) => sum + Math.max(0, meetup.goingCount), 0),
    freeUpcoming: upcoming.filter(
      (meetup) => meetup.priceKrw <= 0).length,
    otherGroups: new Set(others
      .map((meetup) => meetup.communityId)
      .filter((id) => id !== input.communityId)).size,
    quiet: others.length === 0,
  };
}

// --- 4. Group member anniversaries -----------------------------------

export type AnniversaryRow = {
  userId: string;
  displayName: string;
  role: string;
  daysSince: number;
  milestoneDays: number;
  inDays: number;
  yearly: boolean;
};

export type MemberAnniversaries = {
  rows: AnniversaryRow[];
  activeMembers: number;
  unknownJoinDate: number;
  upcoming30d: number;
  todayCount: number;
  longestDays: number;
  quiet: boolean;
};

/** Next 100-day or yearly milestone strictly after daysSince. */
export function nextMilestone(
  daysSince: number,
): { milestoneDays: number; yearly: boolean } {
  const hundred = (Math.floor(daysSince / 100) + 1) * 100;
  const year = (Math.floor(daysSince / 365) + 1) * 365;
  return hundred <= year
    ? { milestoneDays: hundred, yearly: false }
    : { milestoneDays: year, yearly: true };
}

export function summarizeMemberAnniversaries(input: {
  members: {
    userId: string; displayName: string; role: string;
    status: string; joinedAt?: string | null;
  }[];
  now?: Date;
}): MemberAnniversaries {
  const now = input.now ?? new Date();
  const today = dayNumber(todayKeyOf(now)) ?? 0;
  const active = input.members.filter(
    (member) => member.status === 'active');
  const seen = new Set<string>();
  const rows: AnniversaryRow[] = [];
  let unknownJoinDate = 0;
  let longestDays = 0;
  for (const member of active) {
    if (seen.has(member.userId)) continue;
    seen.add(member.userId);
    const joinedDay = member.joinedAt
      ? dayNumber(member.joinedAt.slice(0, 10)) : null;
    if (joinedDay === null || joinedDay > today) {
      unknownJoinDate += 1;
      continue;
    }
    const daysSince = today - joinedDay;
    longestDays = Math.max(longestDays, daysSince);
    const { milestoneDays, yearly } = nextMilestone(daysSince);
    const inDays = milestoneDays - daysSince;
    if (inDays <= 30) {
      rows.push({
        userId: member.userId,
        displayName: member.displayName,
        role: member.role,
        daysSince,
        milestoneDays,
        inDays,
        yearly,
      });
    }
  }
  rows.sort((a, b) => a.inDays - b.inDays
    || b.milestoneDays - a.milestoneDays
    || a.displayName.localeCompare(b.displayName));
  return {
    rows: rows.slice(0, 5),
    activeMembers: seen.size,
    unknownJoinDate,
    upcoming30d: rows.length,
    todayCount: rows.filter((row) => row.inDays === 0).length,
    longestDays,
    quiet: seen.size === 0,
  };
}

// --- 5. Challenge participant activity --------------------------------

export type ParticipantActivity = {
  participants: number;
  active7d: number;
  checkedToday: number;
  neverStarted: number;
  completed: number;
  averageProgress: number;
  photoCheckins: number;
  pendingReview: number;
  rejected: number;
  topStreak: number;
  quiet: boolean;
};

export function summarizeParticipantActivity(input: {
  participants: {
    userId: string; checkinCount: number; progress: number;
    streak: number; completed: boolean;
  }[];
  checkins: {
    userId: string; checkinDate: string; reviewStatus: string;
    hasPhoto: boolean;
  }[];
  now?: Date;
}): ParticipantActivity {
  const now = input.now ?? new Date();
  const today = dayNumber(todayKeyOf(now)) ?? 0;
  const counting = input.checkins.filter(
    (checkin) => checkin.reviewStatus !== 'rejected');
  const active7d = new Set(counting.filter((checkin) => {
    const day = dayNumber(checkin.checkinDate);
    return day !== null && day > today - 7 && day <= today;
  }).map((checkin) => checkin.userId));
  const checkedToday = new Set(counting.filter(
    (checkin) => dayNumber(checkin.checkinDate) === today,
  ).map((checkin) => checkin.userId));
  const participants = input.participants;
  return {
    participants: participants.length,
    active7d: active7d.size,
    checkedToday: checkedToday.size,
    neverStarted: participants.filter(
      (participant) => participant.checkinCount === 0).length,
    completed: participants.filter(
      (participant) => participant.completed).length,
    averageProgress: participants.length === 0 ? 0
      : Math.round(participants.reduce(
        (sum, participant) => sum + participant.progress, 0)
        / participants.length),
    photoCheckins: counting.filter(
      (checkin) => checkin.hasPhoto).length,
    pendingReview: input.checkins.filter(
      (checkin) => checkin.reviewStatus === 'pending').length,
    rejected: input.checkins.filter(
      (checkin) => checkin.reviewStatus === 'rejected').length,
    topStreak: participants.reduce(
      (max, participant) => Math.max(max, participant.streak), 0),
    quiet: participants.length === 0,
  };
}

// --- 6. My attendance record boost -----------------------------------

export type AttendanceBoost = {
  pastGoing: number;
  attended: number;
  noShow: number;
  unmarked: number;
  rate: number | null;
  rate90d: number | null;
  thisMonthAttended: number;
  lastMonthAttended: number;
  currentStreak: number;
  longestStreak: number;
  topCommunity: { name: string; attended: number } | null;
  strongestWeekday: number | null;
  quiet: boolean;
};

export function summarizeAttendanceBoost(input: {
  rows: {
    communityName: string; startsAt: string;
    mark: 'attended' | 'no_show' | null;
  }[];
  now?: Date;
}): AttendanceBoost {
  const now = input.now ?? new Date();
  const past = input.rows
    .filter((row) => {
      const at = timeOf(row.startsAt);
      return Number.isFinite(at) && at < now.getTime();
    })
    .sort((a, b) => timeOf(a.startsAt) - timeOf(b.startsAt));
  const attended = past.filter((row) => row.mark === 'attended');
  const noShow = past.filter((row) => row.mark === 'no_show').length;
  const marked = attended.length + noShow;
  const since90d = now.getTime() - 90 * DAY_MS;
  const marked90d = past.filter(
    (row) => row.mark !== null && timeOf(row.startsAt) >= since90d);
  const attended90d = marked90d.filter(
    (row) => row.mark === 'attended').length;
  const monthKey = (date: Date) =>
    `${date.getFullYear()}-${date.getMonth()}`;
  const thisMonth = monthKey(now);
  const lastMonthDate = new Date(
    now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonth = monthKey(lastMonthDate);
  const inMonth = (row: { startsAt: string }, key: string) =>
    monthKey(new Date(row.startsAt)) === key;
  // Streaks run over marked meetups only; unmarked ones neither
  // extend nor break a streak because nobody recorded them.
  const markedRows = past.filter((row) => row.mark !== null);
  let longestStreak = 0;
  let run = 0;
  for (const row of markedRows) {
    run = row.mark === 'attended' ? run + 1 : 0;
    longestStreak = Math.max(longestStreak, run);
  }
  let currentStreak = 0;
  for (let i = markedRows.length - 1; i >= 0; i -= 1) {
    if (markedRows[i].mark !== 'attended') break;
    currentStreak += 1;
  }
  const byCommunity = new Map<string, number>();
  const byWeekday = [0, 0, 0, 0, 0, 0, 0];
  for (const row of attended) {
    if (row.communityName) {
      byCommunity.set(row.communityName,
        (byCommunity.get(row.communityName) ?? 0) + 1);
    }
    byWeekday[new Date(row.startsAt).getDay()] += 1;
  }
  const topCommunity = [...byCommunity.entries()]
    .map(([name, count]) => ({ name, attended: count }))
    .sort((a, b) => b.attended - a.attended
      || a.name.localeCompare(b.name))[0] ?? null;
  return {
    pastGoing: past.length,
    attended: attended.length,
    noShow,
    unmarked: past.length - marked,
    rate: marked === 0 ? null
      : Math.round((attended.length / marked) * 100),
    rate90d: marked90d.length === 0 ? null
      : Math.round((attended90d / marked90d.length) * 100),
    thisMonthAttended: attended.filter(
      (row) => inMonth(row, thisMonth)).length,
    lastMonthAttended: attended.filter(
      (row) => inMonth(row, lastMonth)).length,
    currentStreak,
    longestStreak,
    topCommunity,
    strongestWeekday: attended.length === 0 ? null
      : byWeekday.indexOf(Math.max(...byWeekday)),
    quiet: past.length === 0,
  };
}

// --- Admin aggregates ------------------------------------------------

export type Batch58AdminMetrics = {
  commentHeavyPosts7d: number | null;
  commentHeavyComments7d: number | null;
  commentHeavyAuthors7d: number | null;
  regionGroupsUpcoming: number | null;
  regionKindsUpcoming: number | null;
  regionMeetupsLocatedUpcoming: number | null;
  hostOtherHostsUpcoming: number | null;
  hostOtherMeetupsUpcoming: number | null;
  hostOtherGoingUpcoming: number | null;
  anniversaryMembers30d: number | null;
  anniversaryGroups30d: number | null;
  anniversaryActiveMembers: number | null;
  participantActive7d: number | null;
  participantCheckedToday: number | null;
  participantNeverStarted: number | null;
  attendanceBoostAttended90d: number | null;
  attendanceBoostMembers90d: number | null;
  attendanceBoostRate90d: number | null;
};

export const BATCH58_ADMIN_UNAVAILABLE: Batch58AdminMetrics = {
  commentHeavyPosts7d: null,
  commentHeavyComments7d: null,
  commentHeavyAuthors7d: null,
  regionGroupsUpcoming: null,
  regionKindsUpcoming: null,
  regionMeetupsLocatedUpcoming: null,
  hostOtherHostsUpcoming: null,
  hostOtherMeetupsUpcoming: null,
  hostOtherGoingUpcoming: null,
  anniversaryMembers30d: null,
  anniversaryGroups30d: null,
  anniversaryActiveMembers: null,
  participantActive7d: null,
  participantCheckedToday: null,
  participantNeverStarted: null,
  attendanceBoostAttended90d: null,
  attendanceBoostMembers90d: null,
  attendanceBoostRate90d: null,
};

export function summarizeBatch58AdminMetrics(input: {
  posts: { id: string; authorId: string; createdAt: string }[] | null;
  comments: { postId: string; createdAt: string }[] | null;
  communities: {
    id: string; status: string; seed?: boolean;
  }[] | null;
  events: {
    id: string; communityId: string; hostId: string | null;
    location: string | null; startsAt: string; seed?: boolean;
  }[] | null;
  /** False when location/created_by could not be read. */
  eventDetailKnown: boolean;
  rsvps: { eventId: string; userId: string; status: string }[] | null;
  members: {
    communityId: string; userId: string; status: string;
    createdAt: string | null;
  }[] | null;
  /** False when the member join date could not be read. */
  memberDateKnown: boolean;
  challenges: {
    id: string; startsOn: string; endsOn: string; seed?: boolean;
  }[] | null;
  participants: { challengeId: string; userId: string }[] | null;
  checkins: {
    challengeId: string; userId: string; checkinDate: string;
  }[] | null;
  attendance: {
    eventId: string; userId: string; status: string;
  }[] | null;
  now?: Date;
}): Batch58AdminMetrics {
  const now = input.now ?? new Date();
  const since7d = now.getTime() - 7 * DAY_MS;
  const since90d = now.getTime() - 90 * DAY_MS;
  const today = dayNumber(todayKeyOf(now)) ?? 0;

  let commentHeavyPosts7d: number | null = null;
  let commentHeavyComments7d: number | null = null;
  let commentHeavyAuthors7d: number | null = null;
  if (input.posts && input.comments) {
    const commentsByPost = new Map<string, number>();
    for (const comment of input.comments) {
      commentsByPost.set(comment.postId,
        (commentsByPost.get(comment.postId) ?? 0) + 1);
    }
    const heavy = input.posts.filter((post) =>
      within(post.createdAt, since7d, now)
      && (commentsByPost.get(post.id) ?? 0) >= 3);
    commentHeavyPosts7d = heavy.length;
    commentHeavyComments7d = heavy.reduce(
      (sum, post) => sum + (commentsByPost.get(post.id) ?? 0), 0);
    commentHeavyAuthors7d = new Set(
      heavy.map((post) => post.authorId).filter(Boolean)).size;
  }

  let regionGroupsUpcoming: number | null = null;
  let regionKindsUpcoming: number | null = null;
  let regionMeetupsLocatedUpcoming: number | null = null;
  let hostOtherHostsUpcoming: number | null = null;
  let hostOtherMeetupsUpcoming: number | null = null;
  let hostOtherGoingUpcoming: number | null = null;
  if (input.events && input.eventDetailKnown) {
    const upcoming = input.events.filter((event) => !event.seed
      && Number.isFinite(timeOf(event.startsAt))
      && timeOf(event.startsAt) >= now.getTime());
    const located = upcoming.filter(
      (event) => regionOfLocation(event.location) !== null);
    regionMeetupsLocatedUpcoming = located.length;
    regionKindsUpcoming = new Set(
      located.map((event) => regionOfLocation(event.location))).size;
    if (input.communities) {
      const liveIds = new Set(input.communities
        .filter((community) => !community.seed
          && community.status !== 'archived')
        .map((community) => community.id));
      regionGroupsUpcoming = new Set(located
        .map((event) => event.communityId)
        .filter((id) => liveIds.has(id))).size;
    }
    const byHost = new Map<string, typeof upcoming>();
    for (const event of upcoming) {
      if (!event.hostId) continue;
      const list = byHost.get(event.hostId) ?? [];
      list.push(event);
      byHost.set(event.hostId, list);
    }
    const repeatHosts = [...byHost.values()]
      .filter((events) => events.length >= 2);
    hostOtherHostsUpcoming = repeatHosts.length;
    hostOtherMeetupsUpcoming = repeatHosts.reduce(
      (sum, events) => sum + events.length, 0);
    if (input.rsvps) {
      const repeatIds = new Set(repeatHosts.flat()
        .map((event) => event.id));
      hostOtherGoingUpcoming = new Set(input.rsvps
        .filter((rsvp) => rsvp.status === 'going'
          && repeatIds.has(rsvp.eventId))
        .map((rsvp) => `${rsvp.eventId}:${rsvp.userId}`)).size;
    }
  }

  let anniversaryMembers30d: number | null = null;
  let anniversaryGroups30d: number | null = null;
  let anniversaryActiveMembers: number | null = null;
  if (input.members) {
    const active = input.members.filter(
      (member) => member.status === 'active');
    anniversaryActiveMembers = new Set(active
      .map((member) => `${member.communityId}:${member.userId}`)).size;
    if (input.memberDateKnown) {
      const due = active.filter((member) => {
        if (!member.createdAt) return false;
        const joinedDay = dayNumber(member.createdAt.slice(0, 10));
        if (joinedDay === null || joinedDay > today) return false;
        const daysSince = today - joinedDay;
        return nextMilestone(daysSince).milestoneDays - daysSince <= 30;
      });
      anniversaryMembers30d = new Set(due
        .map((member) => `${member.communityId}:${member.userId}`)).size;
      anniversaryGroups30d = new Set(
        due.map((member) => member.communityId)).size;
    }
  }

  let participantActive7d: number | null = null;
  let participantCheckedToday: number | null = null;
  let participantNeverStarted: number | null = null;
  if (input.challenges && input.participants && input.checkins) {
    const activeIds = new Set(input.challenges.filter((challenge) => {
      if (challenge.seed) return false;
      const start = dayNumber(challenge.startsOn);
      const end = dayNumber(challenge.endsOn);
      return start !== null && end !== null
        && start <= today && end >= today;
    }).map((challenge) => challenge.id));
    const activeCheckins = input.checkins.filter(
      (checkin) => activeIds.has(checkin.challengeId));
    participantActive7d = new Set(activeCheckins.filter((checkin) => {
      const day = dayNumber(checkin.checkinDate);
      return day !== null && day > today - 7 && day <= today;
    }).map((checkin) => `${checkin.challengeId}:${checkin.userId}`)).size;
    participantCheckedToday = new Set(activeCheckins.filter(
      (checkin) => dayNumber(checkin.checkinDate) === today,
    ).map((checkin) => `${checkin.challengeId}:${checkin.userId}`)).size;
    const started = new Set(activeCheckins.map(
      (checkin) => `${checkin.challengeId}:${checkin.userId}`));
    const participantKeys = new Set(input.participants
      .filter((participant) => activeIds.has(participant.challengeId))
      .map((participant) =>
        `${participant.challengeId}:${participant.userId}`));
    participantNeverStarted = [...participantKeys]
      .filter((key) => !started.has(key)).length;
  }

  let attendanceBoostAttended90d: number | null = null;
  let attendanceBoostMembers90d: number | null = null;
  let attendanceBoostRate90d: number | null = null;
  if (input.attendance && input.events) {
    const startsByEvent = new Map(input.events.map(
      (event) => [event.id, timeOf(event.startsAt)]));
    const recent = input.attendance.filter((row) => {
      const starts = startsByEvent.get(row.eventId);
      return starts !== undefined && Number.isFinite(starts)
        && starts >= since90d && starts < now.getTime();
    });
    const attended = recent.filter((row) => row.status === 'attended');
    attendanceBoostAttended90d = attended.length;
    attendanceBoostMembers90d = new Set(
      attended.map((row) => row.userId).filter(Boolean)).size;
    attendanceBoostRate90d = recent.length === 0 ? null
      : Math.round((attended.length / recent.length) * 100);
  }

  return {
    commentHeavyPosts7d,
    commentHeavyComments7d,
    commentHeavyAuthors7d,
    regionGroupsUpcoming,
    regionKindsUpcoming,
    regionMeetupsLocatedUpcoming,
    hostOtherHostsUpcoming,
    hostOtherMeetupsUpcoming,
    hostOtherGoingUpcoming,
    anniversaryMembers30d,
    anniversaryGroups30d,
    anniversaryActiveMembers,
    participantActive7d,
    participantCheckedToday,
    participantNeverStarted,
    attendanceBoostAttended90d,
    attendanceBoostMembers90d,
    attendanceBoostRate90d,
  };
}
