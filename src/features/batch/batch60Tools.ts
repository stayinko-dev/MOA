/**
 * Batch unit 60 pure logic, six units in one PR, no migration:
 * 1-2. Launch checklist docs and the admin launch-readiness
 *    panel refreshed to the PR #143 state (docs + batch21
 *    gates; no logic here).
 * 3. Feed new-comment highlight: newest / most-replied /
 *    most-detailed comments from the thread already loaded
 *    in the post detail. Bodies are shown truncated exactly
 *    as written, never summarized.
 * 4. Explore meetups starting today: real meetups starting
 *    today (local day), upcoming first, with free / seats /
 *    going facts. Samples and seeds never count.
 * 5. Group member regions: active members grouped by the
 *    city they put on their profile. Private profiles and
 *    missing cities stay unknown, never guessed.
 * 6. My challenge record: my own counted check-ins in this
 *    challenge — totals, photo share, streaks, gaps and the
 *    next milestone. Rejected check-ins never count.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Names, cities, titles
 * and bodies are never reported.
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

// --- 3. Feed new-comment highlight ------------------------------------

export type CommentHighlightKind = 'newest' | 'replied' | 'detailed';

export type CommentHighlightRow = {
  kind: CommentHighlightKind;
  commentId: string;
  displayName: string;
  excerpt: string;
  createdAt: string;
  replies: number;
  isReply: boolean;
};

export type NewCommentHighlight = {
  rows: CommentHighlightRow[];
  total: number;
  today: number;
  last7d: number;
  commenters7d: number;
  replies: number;
  quiet: boolean;
};

type CommentLike = {
  id: string;
  authorId: string;
  displayName: string;
  body: string;
  createdAt: string;
  parentId: string | null;
  replies?: CommentLike[];
};

export function summarizeNewCommentHighlight(input: {
  comments: CommentLike[];
  now?: Date;
}): NewCommentHighlight {
  const now = input.now ?? new Date();
  const today = localDayOf(now.getTime());
  const flat: CommentLike[] = [];
  for (const comment of input.comments) {
    flat.push(comment);
    for (const reply of comment.replies ?? []) flat.push(reply);
  }
  const valid = flat.filter(
    (comment) => Number.isFinite(timeOf(comment.createdAt))
      && timeOf(comment.createdAt) <= now.getTime());
  const recent = valid.filter(
    (comment) => timeOf(comment.createdAt) > now.getTime() - 7 * DAY_MS);
  const replyCount = new Map<string, number>();
  for (const comment of valid) {
    if (comment.parentId) {
      replyCount.set(
        comment.parentId, (replyCount.get(comment.parentId) ?? 0) + 1);
    }
  }
  const excerptOf = (body: string) => {
    const text = body.trim().replace(/\s+/g, ' ');
    return text.length > 80 ? `${text.slice(0, 80)}…` : text;
  };
  const picks: { kind: CommentHighlightKind; comment: CommentLike }[] = [];
  const used = new Set<string>();
  const pick = (
    kind: CommentHighlightKind,
    sorted: CommentLike[],
    eligible: (comment: CommentLike) => boolean,
  ) => {
    const found = sorted.find(
      (comment) => !used.has(comment.id) && eligible(comment));
    if (found) {
      used.add(found.id);
      picks.push({ kind, comment: found });
    }
  };
  pick('newest',
    [...valid].sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt)),
    () => true);
  pick('replied',
    [...valid].sort((a, b) =>
      (replyCount.get(b.id) ?? 0) - (replyCount.get(a.id) ?? 0)
      || timeOf(b.createdAt) - timeOf(a.createdAt)),
    (comment) => (replyCount.get(comment.id) ?? 0) > 0);
  pick('detailed',
    [...valid].sort((a, b) =>
      b.body.trim().length - a.body.trim().length
      || timeOf(b.createdAt) - timeOf(a.createdAt)),
    (comment) => comment.body.trim().length >= 40);
  return {
    rows: picks.map(({ kind, comment }) => ({
      kind,
      commentId: comment.id,
      displayName: comment.displayName,
      excerpt: excerptOf(comment.body),
      createdAt: comment.createdAt,
      replies: replyCount.get(comment.id) ?? 0,
      isReply: !!comment.parentId,
    })),
    total: valid.length,
    today: valid.filter(
      (comment) => localDayOf(timeOf(comment.createdAt)) === today).length,
    last7d: recent.length,
    commenters7d: new Set(
      recent.map((comment) => comment.authorId).filter(Boolean)).size,
    replies: valid.filter((comment) => !!comment.parentId).length,
    quiet: valid.length < 2,
  };
}

// --- 4. Explore meetups starting today --------------------------------

export type TodayMeetupRow = {
  id: string;
  title: string;
  startsAt: string;
  location: string | null;
  topic: string;
  free: boolean;
  seatsLeft: number | null;
  goingCount: number;
  mine: boolean;
};

export type TodayMeetups = {
  rows: TodayMeetupRow[];
  total: number;
  upcoming: number;
  started: number;
  free: number;
  withSeats: number;
  full: number;
  goingTotal: number;
  topics: number;
  quiet: boolean;
};

export function summarizeTodayMeetups(input: {
  meetups: {
    id: string; title: string; startsAt: string;
    location: string | null; topic: string; capacity: number | null;
    priceKrw: number; goingCount: number; rsvpedByMe: boolean;
    mine: boolean; sample: boolean; seed?: boolean;
  }[];
  now?: Date;
}): TodayMeetups {
  const now = input.now ?? new Date();
  const today = localDayOf(now.getTime());
  const todays = input.meetups.filter((meetup) => !meetup.sample
    && !meetup.seed && Number.isFinite(timeOf(meetup.startsAt))
    && localDayOf(timeOf(meetup.startsAt)) === today);
  const upcoming = todays.filter(
    (meetup) => timeOf(meetup.startsAt) >= now.getTime());
  const seatsLeftOf = (meetup: typeof todays[number]) =>
    meetup.capacity === null ? null
      : Math.max(0, meetup.capacity - Math.max(0, meetup.goingCount));
  return {
    rows: [...upcoming]
      .sort((a, b) => timeOf(a.startsAt) - timeOf(b.startsAt)
        || b.goingCount - a.goingCount)
      .slice(0, 4)
      .map((meetup) => ({
        id: meetup.id,
        title: meetup.title,
        startsAt: meetup.startsAt,
        location: meetup.location,
        topic: meetup.topic,
        free: meetup.priceKrw === 0,
        seatsLeft: seatsLeftOf(meetup),
        goingCount: Math.max(0, meetup.goingCount),
        mine: meetup.mine || meetup.rsvpedByMe,
      })),
    total: todays.length,
    upcoming: upcoming.length,
    started: todays.length - upcoming.length,
    free: todays.filter((meetup) => meetup.priceKrw === 0).length,
    withSeats: upcoming.filter(
      (meetup) => (seatsLeftOf(meetup) ?? 1) > 0).length,
    full: upcoming.filter(
      (meetup) => seatsLeftOf(meetup) === 0).length,
    goingTotal: todays.reduce(
      (sum, meetup) => sum + Math.max(0, meetup.goingCount), 0),
    topics: new Set(
      todays.map((meetup) => meetup.topic.trim()).filter(Boolean)).size,
    quiet: todays.length === 0,
  };
}

// --- 5. Group member regions ------------------------------------------

export type MemberRegionRow = {
  region: string;
  members: number;
  sharePercent: number;
};

export type GroupMemberRegions = {
  rows: MemberRegionRow[];
  known: number;
  unknown: number;
  kinds: number;
  topSharePercent: number;
  sameRegionPairs: number;
  myRegion: string | null;
  myRegionMembers: number;
  quiet: boolean;
};

export function summarizeGroupMemberRegions(input: {
  members: {
    userId: string; status: string; mine?: boolean;
    city?: string; visibility?: string | null;
  }[];
}): GroupMemberRegions {
  const active = input.members.filter(
    (member) => member.status === 'active');
  const seen = new Set<string>();
  const byRegion = new Map<string, number>();
  let known = 0;
  let myRegion: string | null = null;
  for (const member of active) {
    if (seen.has(member.userId)) continue;
    seen.add(member.userId);
    const city = (member.city ?? '').trim();
    // A private profile's city is not ours to aggregate for
    // other members; my own row still counts for myself.
    const readable = city !== ''
      && (member.mine || member.visibility !== 'private');
    if (!readable) continue;
    known += 1;
    byRegion.set(city, (byRegion.get(city) ?? 0) + 1);
    if (member.mine) myRegion = city;
  }
  const rows = [...byRegion.entries()]
    .map(([region, members]) => ({
      region,
      members,
      sharePercent: known === 0 ? 0
        : Math.round((members / known) * 100),
    }))
    .sort((a, b) => b.members - a.members
      || a.region.localeCompare(b.region))
    .slice(0, 5);
  return {
    rows,
    known,
    unknown: seen.size - known,
    kinds: byRegion.size,
    topSharePercent: rows[0]?.sharePercent ?? 0,
    sameRegionPairs: [...byRegion.values()].reduce(
      (sum, count) => sum + (count * (count - 1)) / 2, 0),
    myRegion,
    myRegionMembers: myRegion ? (byRegion.get(myRegion) ?? 0) : 0,
    quiet: known === 0,
  };
}

// --- 6. My challenge record -------------------------------------------

const RECORD_MILESTONES = [7, 14, 30, 50, 100, 200, 365];

export type MyChallengeRecord = {
  total: number;
  photoCount: number;
  photoSharePercent: number;
  captionAverage: number;
  last7d: number;
  last30d: number;
  firstDate: string | null;
  lastDate: string | null;
  longestStreak: number;
  currentStreak: number;
  longestGapDays: number;
  activeWeeks: number;
  nextMilestone: number | null;
  milestoneRemaining: number;
  quiet: boolean;
};

export function summarizeMyChallengeRecord(input: {
  checkins: {
    checkinDate: string; body: string; hasPhoto: boolean;
    mine: boolean; reviewStatus: string | null;
  }[];
  now?: Date;
}): MyChallengeRecord {
  const now = input.now ?? new Date();
  const today = localDayOf(now.getTime());
  const mine = input.checkins.filter(
    (checkin) => checkin.mine && checkin.reviewStatus !== 'rejected'
      && dayNumber(checkin.checkinDate) !== null);
  const days = [...new Set(
    mine.map((checkin) => dayNumber(checkin.checkinDate) as number),
  )].sort((a, b) => a - b);
  let longestStreak = 0;
  let run = 0;
  let longestGapDays = 0;
  for (let i = 0; i < days.length; i += 1) {
    run = i > 0 && days[i] === days[i - 1] + 1 ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    if (i > 0) {
      longestGapDays = Math.max(
        longestGapDays, days[i] - days[i - 1] - 1);
    }
  }
  let currentStreak = 0;
  const daySet = new Set(days);
  let cursor = daySet.has(today) ? today
    : daySet.has(today - 1) ? today - 1 : null;
  while (cursor !== null && daySet.has(cursor)) {
    currentStreak += 1;
    cursor -= 1;
  }
  const total = days.length;
  const nextMilestone = RECORD_MILESTONES.find(
    (milestone) => milestone > total) ?? null;
  const dateKey = (day: number) =>
    new Date(day * DAY_MS).toISOString().slice(0, 10);
  return {
    total,
    photoCount: mine.filter((checkin) => checkin.hasPhoto).length,
    photoSharePercent: mine.length === 0 ? 0
      : Math.round(
        (mine.filter((checkin) => checkin.hasPhoto).length
          / mine.length) * 100),
    captionAverage: mine.length === 0 ? 0
      : Math.round(mine.reduce(
        (sum, checkin) => sum + checkin.body.trim().length, 0)
        / mine.length),
    last7d: days.filter((day) => day > today - 7 && day <= today).length,
    last30d: days.filter((day) => day > today - 30 && day <= today).length,
    firstDate: days.length ? dateKey(days[0]) : null,
    lastDate: days.length ? dateKey(days[days.length - 1]) : null,
    longestStreak,
    currentStreak,
    longestGapDays,
    activeWeeks: new Set(days.map((day) => Math.floor(day / 7))).size,
    nextMilestone,
    milestoneRemaining: nextMilestone === null ? 0
      : nextMilestone - total,
    quiet: total === 0,
  };
}

// --- Admin aggregates -------------------------------------------------

export type Batch60AdminMetrics = {
  commentHighlightComments7d: number | null;
  commentHighlightCommenters7d: number | null;
  commentHighlightReplies7d: number | null;
  todayMeetupsToday: number | null;
  todayMeetupsGoing: number | null;
  todayMeetupsFree: number | null;
  groupRegionMembersKnown: number | null;
  groupRegionKinds: number | null;
  groupRegionGroups: number | null;
  myRecordCheckins30d: number | null;
  myRecordPhoto30d: number | null;
  myRecordMembers30d: number | null;
};

export const BATCH60_ADMIN_UNAVAILABLE: Batch60AdminMetrics = {
  commentHighlightComments7d: null,
  commentHighlightCommenters7d: null,
  commentHighlightReplies7d: null,
  todayMeetupsToday: null,
  todayMeetupsGoing: null,
  todayMeetupsFree: null,
  groupRegionMembersKnown: null,
  groupRegionKinds: null,
  groupRegionGroups: null,
  myRecordCheckins30d: null,
  myRecordPhoto30d: null,
  myRecordMembers30d: null,
};

export function summarizeBatch60AdminMetrics(input: {
  comments: {
    userId: string; parentId: string | null; createdAt: string;
  }[] | null;
  /** False when the comment parent column could not be read. */
  commentParentKnown: boolean;
  events: {
    id: string; startsAt: string; priceKrw: number | null;
    seed?: boolean;
  }[] | null;
  /** False when the event price could not be read. */
  eventPriceKnown: boolean;
  rsvps: {
    eventId: string; userId: string; status: string;
  }[] | null;
  members: {
    communityId: string; userId: string; status: string;
  }[] | null;
  profiles: {
    id: string; city: string | null; visibility: string | null;
  }[] | null;
  /** False when city/visibility could not be read. */
  profileRegionKnown: boolean;
  checkins: {
    userId: string; checkinDate: string;
    hasPhoto: boolean | null; reviewStatus: string | null;
  }[] | null;
  /** False when photo/review columns could not be read. */
  checkinDetailKnown: boolean;
  now?: Date;
}): Batch60AdminMetrics {
  const now = input.now ?? new Date();
  const today = localDayOf(now.getTime());
  const since7 = now.getTime() - 7 * DAY_MS;

  let commentHighlightComments7d: number | null = null;
  let commentHighlightCommenters7d: number | null = null;
  let commentHighlightReplies7d: number | null = null;
  if (input.comments) {
    const recent = input.comments.filter((comment) =>
      timeOf(comment.createdAt) > since7
      && timeOf(comment.createdAt) <= now.getTime());
    commentHighlightComments7d = recent.length;
    commentHighlightCommenters7d = new Set(
      recent.map((comment) => comment.userId).filter(Boolean)).size;
    if (input.commentParentKnown) {
      commentHighlightReplies7d = recent.filter(
        (comment) => !!comment.parentId).length;
    }
  }

  let todayMeetupsToday: number | null = null;
  let todayMeetupsGoing: number | null = null;
  let todayMeetupsFree: number | null = null;
  if (input.events) {
    const todays = input.events.filter((event) => !event.seed
      && Number.isFinite(timeOf(event.startsAt))
      && localDayOf(timeOf(event.startsAt)) === today);
    todayMeetupsToday = todays.length;
    if (input.eventPriceKnown) {
      todayMeetupsFree = todays.filter(
        (event) => event.priceKrw === 0).length;
    }
    if (input.rsvps) {
      const ids = new Set(todays.map((event) => event.id));
      todayMeetupsGoing = new Set(input.rsvps
        .filter((rsvp) => rsvp.status === 'going' && ids.has(rsvp.eventId))
        .map((rsvp) => `${rsvp.eventId}:${rsvp.userId}`)).size;
    }
  }

  let groupRegionMembersKnown: number | null = null;
  let groupRegionKinds: number | null = null;
  let groupRegionGroups: number | null = null;
  if (input.members && input.profiles && input.profileRegionKnown) {
    const cityByUser = new Map<string, string>();
    for (const profile of input.profiles) {
      const city = (profile.city ?? '').trim();
      if (city && profile.visibility !== 'private') {
        cityByUser.set(profile.id, city);
      }
    }
    const active = input.members.filter(
      (member) => member.status === 'active'
        && cityByUser.has(member.userId));
    groupRegionMembersKnown = new Set(active.map(
      (member) => `${member.communityId}:${member.userId}`)).size;
    groupRegionKinds = new Set(active.map(
      (member) => cityByUser.get(member.userId))).size;
    groupRegionGroups = new Set(
      active.map((member) => member.communityId)).size;
  }

  let myRecordCheckins30d: number | null = null;
  let myRecordPhoto30d: number | null = null;
  let myRecordMembers30d: number | null = null;
  if (input.checkins) {
    const recent = input.checkins.filter((checkin) => {
      const day = dayNumber(checkin.checkinDate);
      return day !== null && day > today - 30 && day <= today
        && (!input.checkinDetailKnown
          || checkin.reviewStatus !== 'rejected');
    });
    myRecordCheckins30d = recent.length;
    myRecordMembers30d = new Set(
      recent.map((checkin) => checkin.userId).filter(Boolean)).size;
    if (input.checkinDetailKnown) {
      myRecordPhoto30d = recent.filter(
        (checkin) => checkin.hasPhoto === true).length;
    }
  }

  return {
    commentHighlightComments7d,
    commentHighlightCommenters7d,
    commentHighlightReplies7d,
    todayMeetupsToday,
    todayMeetupsGoing,
    todayMeetupsFree,
    groupRegionMembersKnown,
    groupRegionKinds,
    groupRegionGroups,
    myRecordCheckins30d,
    myRecordPhoto30d,
    myRecordMembers30d,
  };
}
