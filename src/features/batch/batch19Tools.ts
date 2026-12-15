/**
 * Batch unit 19 pure logic, no migration:
 * 1. Group meetup attendance rate: event_attendance marks
 *    (attended / no_show) already exist for past meetups and
 *    managers can read every mark for their group, so the
 *    rate derives client-side. No marks means no rate, never
 *    a made-up 0% or 100%.
 * 2. Feed topic collections: posts already carry topics, so
 *    per-topic post / author / reaction counts and the last
 *    7 days of activity derive from the loaded feed. Sample
 *    posts never count.
 * 3. Invite performance card: my referral history summary
 *    (total / 7d / 30d / link kind) already loads on the
 *    profile, so pace, momentum, link-kind share, and the
 *    next milestone derive from it. There is no click data,
 *    so no conversion rate is faked.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0.
 */

const DAY_MS = 24 * 3600_000;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

// --- 1. Group meetup attendance rate -----------------------------

export type AttendanceMarkRow = {
  eventId: string;
  status: 'attended' | 'no_show' | string;
};

export type GroupAttendanceMeetup = {
  id: string;
  title: string;
  startsAt: string;
  past: boolean;
  goingCount: number;
  sample?: boolean;
  seed?: boolean;
};

export type MeetupAttendanceRate = {
  id: string;
  title: string;
  startsAt: string;
  attended: number;
  noShow: number;
  marked: number;
  /** attended / marked as a percent, null when unmarked. */
  ratePercent: number | null;
};

export type GroupAttendanceSummary = {
  /** Past real meetups considered. */
  pastMeetups: number;
  /** Past meetups with at least one attendance mark. */
  markedMeetups: number;
  attended: number;
  noShow: number;
  marked: number;
  /** Overall attended / marked percent; null with no marks. */
  ratePercent: number | null;
  /** Distinct members marked attended at least once. */
  attendedMembers: number;
  /** Recent marked meetups, newest first. */
  recent: MeetupAttendanceRate[];
};

export function summarizeGroupAttendance(input: {
  meetups: GroupAttendanceMeetup[];
  marks: (AttendanceMarkRow & { userId?: string })[];
  limit?: number;
}): GroupAttendanceSummary {
  const past = input.meetups.filter(
    (meetup) => meetup.past && !meetup.sample && !meetup.seed,
  );
  const pastIds = new Set(past.map((meetup) => meetup.id));
  const byEvent = new Map<string, { attended: number; noShow: number }>();
  const attendedMembers = new Set<string>();
  let attended = 0;
  let noShow = 0;
  for (const mark of input.marks) {
    if (!pastIds.has(mark.eventId)) continue;
    if (mark.status !== 'attended' && mark.status !== 'no_show') continue;
    const entry = byEvent.get(mark.eventId) ?? { attended: 0, noShow: 0 };
    if (mark.status === 'attended') {
      entry.attended += 1;
      attended += 1;
      if (mark.userId) attendedMembers.add(mark.userId);
    } else {
      entry.noShow += 1;
      noShow += 1;
    }
    byEvent.set(mark.eventId, entry);
  }
  const marked = attended + noShow;
  const recent = past
    .filter((meetup) => byEvent.has(meetup.id))
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
    .slice(0, Math.max(0, input.limit ?? 5))
    .map((meetup) => {
      const entry = byEvent.get(meetup.id)!;
      const total = entry.attended + entry.noShow;
      return {
        id: meetup.id,
        title: meetup.title,
        startsAt: meetup.startsAt,
        attended: entry.attended,
        noShow: entry.noShow,
        marked: total,
        ratePercent: total > 0 ? round1((entry.attended / total) * 100) : null,
      };
    });
  return {
    pastMeetups: past.length,
    markedMeetups: byEvent.size,
    attended,
    noShow,
    marked,
    ratePercent: marked > 0 ? round1((attended / marked) * 100) : null,
    attendedMembers: attendedMembers.size,
    recent,
  };
}

// --- 2. Feed topic collections -----------------------------------

export type TopicCollectionPost = {
  id: string;
  authorId: string;
  topics: string[];
  likeCount: number;
  commentCount: number;
  createdAt: string;
  sample?: boolean;
};

export type TopicCollection = {
  topic: string;
  postCount: number;
  authorCount: number;
  reactions: number;
  /** Posts inside the recent window. */
  recentCount: number;
  latestAt: string | null;
};

export function summarizeTopicCollections(input: {
  posts: TopicCollectionPost[];
  windowDays?: number;
  now?: Date;
  limit?: number;
}): TopicCollection[] {
  const nowMs = (input.now ?? new Date()).getTime();
  const windowMs = (input.windowDays ?? 7) * DAY_MS;
  const byTopic = new Map<string, {
    postCount: number;
    authors: Set<string>;
    reactions: number;
    recentCount: number;
    latestAt: string | null;
  }>();
  for (const post of input.posts) {
    if (post.sample) continue;
    const at = Date.parse(post.createdAt);
    for (const topic of new Set(post.topics.filter(Boolean))) {
      const entry = byTopic.get(topic) ?? {
        postCount: 0, authors: new Set<string>(), reactions: 0,
        recentCount: 0, latestAt: null,
      };
      entry.postCount += 1;
      if (post.authorId) entry.authors.add(post.authorId);
      entry.reactions += Math.max(0, post.likeCount)
        + Math.max(0, post.commentCount);
      if (!Number.isNaN(at) && at <= nowMs && at >= nowMs - windowMs) {
        entry.recentCount += 1;
      }
      if (!entry.latestAt || post.createdAt > entry.latestAt) {
        entry.latestAt = post.createdAt;
      }
      byTopic.set(topic, entry);
    }
  }
  return [...byTopic.entries()]
    .map(([topic, entry]) => ({
      topic,
      postCount: entry.postCount,
      authorCount: entry.authors.size,
      reactions: entry.reactions,
      recentCount: entry.recentCount,
      latestAt: entry.latestAt,
    }))
    .sort((a, b) => b.recentCount - a.recentCount
      || b.postCount - a.postCount
      || b.reactions - a.reactions
      || a.topic.localeCompare(b.topic))
    .slice(0, Math.max(0, input.limit ?? 8));
}

// --- 3. Invite performance card ----------------------------------

export const INVITE_MILESTONES = [1, 3, 5, 10, 25, 50, 100] as const;

export type InvitePerformance = {
  total: number;
  last7d: number;
  last30d: number;
  /** Joins per week at the 30-day pace; null with no joins. */
  pacePerWeek: number | null;
  /**
   * Last 7 days vs the weekly average of the prior 23 days.
   * 'new' when there is no prior pace to compare against.
   */
  momentum: 'up' | 'steady' | 'down' | 'new' | 'quiet';
  /** Share of joins via meetup/group links, percent; null at 0. */
  communitySharePercent: number | null;
  /** Next milestone total, null past the last one. */
  nextMilestone: number | null;
  /** Joins still needed for the next milestone. */
  remainingToMilestone: number | null;
  /** Progress from the previous milestone, 0-100. */
  milestoneProgressPercent: number;
};

export function summarizeInvitePerformance(history: {
  total: number;
  last7d: number;
  last30d: number;
  communityLinked: number;
  friendOnly: number;
}): InvitePerformance {
  const total = Math.max(0, history.total);
  const last7d = Math.max(0, Math.min(history.last7d, total));
  const last30d = Math.max(last7d, Math.min(history.last30d, total));
  const prior23d = last30d - last7d;
  const priorWeekly = prior23d / (23 / 7);

  let momentum: InvitePerformance['momentum'];
  if (total === 0 || last30d === 0) momentum = 'quiet';
  else if (prior23d === 0) momentum = 'new';
  else if (last7d > priorWeekly * 1.25) momentum = 'up';
  else if (last7d < priorWeekly * 0.75) momentum = 'down';
  else momentum = 'steady';

  const nextMilestone = INVITE_MILESTONES.find((m) => total < m) ?? null;
  const previousMilestone = [...INVITE_MILESTONES]
    .reverse().find((m) => total >= m) ?? 0;
  const milestoneProgressPercent = nextMilestone === null
    ? 100
    : round1(
      ((total - previousMilestone) / (nextMilestone - previousMilestone))
      * 100,
    );

  return {
    total,
    last7d,
    last30d,
    pacePerWeek: last30d > 0 ? round1(last30d / (30 / 7)) : null,
    momentum,
    communitySharePercent: total > 0
      ? round1((Math.max(0, history.communityLinked) / total) * 100)
      : null,
    nextMilestone,
    remainingToMilestone: nextMilestone === null
      ? null
      : nextMilestone - total,
    milestoneProgressPercent,
  };
}

// --- Admin aggregates --------------------------------------------

export type Batch19AdminMetrics = {
  /** Attendance marks on group meetups in the last 90 days. */
  groupAttendanceMarks90d: number | null;
  /** attended / marked percent in 90 days; null with no marks. */
  groupAttendanceRate90d: number | null;
  /** Distinct groups with a marked meetup in 90 days. */
  groupsWithAttendance90d: number | null;
  /** Posts carrying at least one topic in the last 7 days. */
  topicPosts7d: number | null;
  /** Distinct topics used in the last 7 days. */
  activeTopics7d: number | null;
  /** Distinct authors of topic posts in the last 7 days. */
  topicAuthors7d: number | null;
  /** Inviters with at least 3 invite joins overall. */
  inviteRepeatInviters: number | null;
  /** Inviters with an invite join in the last 30 days. */
  inviteActiveInviters30d: number | null;
  /** Most invite joins by one inviter; count only, no identity. */
  inviteTopInviterJoins: number | null;
};

export const BATCH19_ADMIN_UNAVAILABLE: Batch19AdminMetrics = {
  groupAttendanceMarks90d: null,
  groupAttendanceRate90d: null,
  groupsWithAttendance90d: null,
  topicPosts7d: null,
  activeTopics7d: null,
  topicAuthors7d: null,
  inviteRepeatInviters: null,
  inviteActiveInviters30d: null,
  inviteTopInviterJoins: null,
};

export type Batch19AdminInput = {
  /** Past group meetups (id + community), or null. */
  groupMeetups: {
    id: string;
    communityId: string;
    startsAt: string;
    seed: boolean;
  }[] | null;
  /** Attendance marks, or null before the trust migration. */
  attendanceMarks: AttendanceMarkRow[] | null;
  /** Topic rows joined to their post, or null. */
  topicRows: {
    postId: string;
    topic: string;
    authorId: string;
    postCreatedAt: string;
  }[] | null;
  /** Referral rows (inviter + when), or null. */
  referrals: { referrerId: string; createdAt: string }[] | null;
  now?: Date;
};

export function summarizeBatch19AdminMetrics(
  input: Batch19AdminInput,
): Batch19AdminMetrics {
  const nowMs = (input.now ?? new Date()).getTime();

  let groupAttendanceMarks90d: number | null = null;
  let groupAttendanceRate90d: number | null = null;
  let groupsWithAttendance90d: number | null = null;
  if (input.groupMeetups && input.attendanceMarks) {
    const recent = new Map<string, string>();
    for (const meetup of input.groupMeetups) {
      if (meetup.seed || !meetup.communityId) continue;
      const at = Date.parse(meetup.startsAt);
      if (Number.isNaN(at) || at > nowMs || at < nowMs - 90 * DAY_MS) {
        continue;
      }
      recent.set(meetup.id, meetup.communityId);
    }
    let attended = 0;
    let marked = 0;
    const groups = new Set<string>();
    for (const mark of input.attendanceMarks) {
      const communityId = recent.get(mark.eventId);
      if (!communityId) continue;
      if (mark.status !== 'attended' && mark.status !== 'no_show') continue;
      marked += 1;
      if (mark.status === 'attended') attended += 1;
      groups.add(communityId);
    }
    groupAttendanceMarks90d = marked;
    groupAttendanceRate90d = marked > 0
      ? round1((attended / marked) * 100)
      : null;
    groupsWithAttendance90d = groups.size;
  }

  let topicPosts7d: number | null = null;
  let activeTopics7d: number | null = null;
  let topicAuthors7d: number | null = null;
  if (input.topicRows) {
    const posts = new Set<string>();
    const topics = new Set<string>();
    const authors = new Set<string>();
    for (const row of input.topicRows) {
      const at = Date.parse(row.postCreatedAt);
      if (Number.isNaN(at) || at > nowMs || at < nowMs - 7 * DAY_MS) {
        continue;
      }
      if (row.postId) posts.add(row.postId);
      if (row.topic) topics.add(row.topic);
      if (row.authorId) authors.add(row.authorId);
    }
    topicPosts7d = posts.size;
    activeTopics7d = topics.size;
    topicAuthors7d = authors.size;
  }

  let inviteRepeatInviters: number | null = null;
  let inviteActiveInviters30d: number | null = null;
  let inviteTopInviterJoins: number | null = null;
  if (input.referrals) {
    const byInviter = new Map<string, number>();
    const active30d = new Set<string>();
    for (const row of input.referrals) {
      if (!row.referrerId) continue;
      byInviter.set(row.referrerId, (byInviter.get(row.referrerId) ?? 0) + 1);
      const at = Date.parse(row.createdAt);
      if (!Number.isNaN(at) && at <= nowMs && at >= nowMs - 30 * DAY_MS) {
        active30d.add(row.referrerId);
      }
    }
    inviteRepeatInviters = [...byInviter.values()]
      .filter((count) => count >= 3).length;
    inviteActiveInviters30d = active30d.size;
    inviteTopInviterJoins = byInviter.size > 0
      ? Math.max(...byInviter.values())
      : 0;
  }

  return {
    groupAttendanceMarks90d,
    groupAttendanceRate90d,
    groupsWithAttendance90d,
    topicPosts7d,
    activeTopics7d,
    topicAuthors7d,
    inviteRepeatInviters,
    inviteActiveInviters30d,
    inviteTopInviterJoins,
  };
}
