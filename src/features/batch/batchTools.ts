/**
 * Batch unit 1 pure helpers: comment sorting, member
 * recommendations, and my schedule. Everything derives from rows
 * the member can already read (no new schema, no migration).
 * Recommendations only surface members with a real shared signal
 * (interest, area, or recent activity) and always carry the reason,
 * Instagram/Facebook "suggested for you" style.
 */

// ------------------------------------------------------------- comments

export type CommentSortMode = 'oldest' | 'newest' | 'discussed';

export type SortableComment = {
  id: string;
  createdAt: string;
  replies: { createdAt: string }[];
};

/**
 * Sort top-level comments. Replies always stay oldest-first inside
 * their thread so a conversation reads in order whichever mode the
 * roots use. 'discussed' puts threads with the most replies first,
 * newest root breaking ties.
 */
export function sortComments<T extends SortableComment>(
  comments: T[],
  mode: CommentSortMode,
): T[] {
  const time = (value: string) => {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  };
  return [...comments].sort((a, b) => {
    if (mode === 'discussed' && a.replies.length !== b.replies.length) {
      return b.replies.length - a.replies.length;
    }
    return mode === 'oldest'
      ? time(a.createdAt) - time(b.createdAt)
      : time(b.createdAt) - time(a.createdAt);
  });
}

export type MyCommentRow = {
  id: string;
  postId: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  postBody: string;
};

export function summarizeMyComments(rows: MyCommentRow[]): {
  total: number;
  replies: number;
  posts: number;
} {
  return {
    total: rows.length,
    replies: rows.filter((row) => row.parentId !== null).length,
    posts: new Set(rows.map((row) => row.postId)).size,
  };
}

// ------------------------------------------------------ member recommend

export type MemberCandidate = {
  id: string;
  username: string;
  displayName: string;
  city: string;
  interests: string[];
  visibility: 'public' | 'followers' | 'private';
  /** Real recent activity counts (posts in the loaded window). */
  recentPosts: number;
};

export type MemberRecommendation = MemberCandidate & {
  sharedInterests: string[];
  sameCity: boolean;
  score: number;
};

/**
 * Rank members worth following. Declared shared interests weigh
 * most, then same area, then recent activity (capped so volume
 * alone never outranks a shared interest). Members with no shared
 * signal are not recommended at all — no fake suggestions. Self,
 * already-followed, and blocked members are excluded by the caller
 * passing their ids.
 */
export function recommendMembers(
  candidates: MemberCandidate[],
  me: { id: string; interests: string[]; city: string },
  excludeIds: ReadonlySet<string>,
  limit = 8,
): MemberRecommendation[] {
  const myInterests = new Set(me.interests);
  const myCity = me.city.trim().toLowerCase();
  const seen = new Set<string>();
  const ranked: MemberRecommendation[] = [];
  for (const candidate of candidates) {
    if (candidate.id === me.id || excludeIds.has(candidate.id)) continue;
    if (seen.has(candidate.id)) continue;
    seen.add(candidate.id);
    const sharedInterests = candidate.interests.filter((t) => myInterests.has(t));
    const sameCity = myCity.length > 0
      && candidate.city.trim().toLowerCase() === myCity;
    if (sharedInterests.length === 0 && !sameCity) continue;
    const score = sharedInterests.length * 10
      + (sameCity ? 4 : 0)
      + Math.min(Math.max(candidate.recentPosts, 0), 5);
    ranked.push({ ...candidate, sharedInterests, sameCity, score });
  }
  return ranked
    .sort((a, b) => b.score - a.score
      || a.displayName.localeCompare(b.displayName))
    .slice(0, Math.max(0, limit));
}

// ------------------------------------------------------------ my schedule

export type ScheduleItem = {
  kind: 'meetup' | 'challenge';
  id: string;
  title: string;
  /** ISO timestamp the item starts (meetup) or ends (challenge). */
  at: string;
  detail: string;
};

export type ScheduleMeetupInput = {
  id: string;
  title: string;
  startsAt: string;
  location: string | null;
  mine: boolean;
  rsvpedByMe: boolean;
  waitlistedByMe: boolean;
  sample: boolean;
  seed?: boolean;
};

export type ScheduleChallengeInput = {
  id: string;
  title: string;
  endsOn: string;
  phase: 'upcoming' | 'active' | 'ended';
  joined: boolean;
  mine: boolean;
  checkedInToday: boolean;
  seed?: boolean;
};

/**
 * My upcoming schedule: meetups I host or RSVP'd to (waitlist kept,
 * labeled by the caller through detail), plus challenges I joined
 * or created that have not ended. Sample/seed rows never appear.
 * Sorted soonest first; past meetups drop off.
 */
export function buildMySchedule(
  meetups: ScheduleMeetupInput[],
  challenges: ScheduleChallengeInput[],
  now = new Date(),
): ScheduleItem[] {
  const items: ScheduleItem[] = [];
  for (const meetup of meetups) {
    if (meetup.sample || meetup.seed) continue;
    if (!meetup.mine && !meetup.rsvpedByMe && !meetup.waitlistedByMe) continue;
    if (Date.parse(meetup.startsAt) < now.getTime()) continue;
    items.push({
      kind: 'meetup',
      id: meetup.id,
      title: meetup.title,
      at: meetup.startsAt,
      detail: meetup.waitlistedByMe && !meetup.rsvpedByMe && !meetup.mine
        ? 'waitlisted'
        : (meetup.location ?? ''),
    });
  }
  for (const challenge of challenges) {
    if (challenge.seed || challenge.phase === 'ended') continue;
    if (!challenge.joined && !challenge.mine) continue;
    items.push({
      kind: 'challenge',
      id: challenge.id,
      title: challenge.title,
      at: `${challenge.endsOn}T23:59:59`,
      detail: challenge.checkedInToday ? 'checked-in' : 'check-in-pending',
    });
  }
  return items.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

export type ScheduleCalendarDay = {
  date: string; // YYYY-MM-DD local
  day: number;
  inMonth: boolean;
  items: ScheduleItem[];
};

/**
 * Month grid (Sunday start, like the explore calendar) with my
 * schedule items pinned to their local day.
 */
export function scheduleCalendar(
  items: ScheduleItem[],
  year: number,
  monthIndex: number,
): ScheduleCalendarDay[] {
  const byDate = new Map<string, ScheduleItem[]>();
  for (const item of items) {
    const parsed = new Date(item.at);
    if (Number.isNaN(parsed.getTime())) continue;
    const key = [
      parsed.getFullYear(),
      String(parsed.getMonth() + 1).padStart(2, '0'),
      String(parsed.getDate()).padStart(2, '0'),
    ].join('-');
    byDate.set(key, [...(byDate.get(key) ?? []), item]);
  }
  const first = new Date(year, monthIndex, 1);
  const start = new Date(year, monthIndex, 1 - first.getDay());
  const days: ScheduleCalendarDay[] = [];
  for (let offset = 0; offset < 42; offset += 1) {
    const date = new Date(
      start.getFullYear(), start.getMonth(), start.getDate() + offset,
    );
    const key = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');
    days.push({
      date: key,
      day: date.getDate(),
      inMonth: date.getMonth() === monthIndex,
      items: byDate.get(key) ?? [],
    });
    if (offset >= 34 && date.getMonth() !== monthIndex
      && date.getDay() === 6) break;
  }
  return days;
}

// ------------------------------------------------------------ admin side

export type BatchAdminMetrics = {
  comments7d: number | null;
  commentReplies: number | null;
  commentAuthors7d: number | null;
  follows7d: number | null;
  distinctFollowers: number | null;
  scheduleUpcomingMeetups: number | null;
  scheduleActiveChallengeMembers: number | null;
};

export const BATCH_ADMIN_UNAVAILABLE: BatchAdminMetrics = {
  comments7d: null,
  commentReplies: null,
  commentAuthors7d: null,
  follows7d: null,
  distinctFollowers: null,
  scheduleUpcomingMeetups: null,
  scheduleActiveChallengeMembers: null,
};

/**
 * Aggregate counts only. Comment/follow bodies and who-follows-whom
 * are never exposed; a null input (rows unreadable) stays null
 * instead of becoming a fake zero.
 */
export function summarizeBatchAdminMetrics(input: {
  comments: { createdAt: string; parentId: string | null; authorId: string }[] | null;
  follows: { createdAt: string; followerId: string }[] | null;
  upcomingMeetups: number | null;
  activeChallengeMembers: number | null;
  now?: Date;
}): BatchAdminMetrics {
  const now = input.now ?? new Date();
  const weekAgo = now.getTime() - 7 * 24 * 3600_000;
  const recent = (value: string) => Date.parse(value) >= weekAgo;
  return {
    comments7d: input.comments === null
      ? null
      : input.comments.filter((row) => recent(row.createdAt)).length,
    commentReplies: input.comments === null
      ? null
      : input.comments.filter((row) => row.parentId !== null).length,
    commentAuthors7d: input.comments === null
      ? null
      : new Set(
        input.comments.filter((row) => recent(row.createdAt))
          .map((row) => row.authorId),
      ).size,
    follows7d: input.follows === null
      ? null
      : input.follows.filter((row) => recent(row.createdAt)).length,
    distinctFollowers: input.follows === null
      ? null
      : new Set(input.follows.map((row) => row.followerId)).size,
    scheduleUpcomingMeetups: input.upcomingMeetups,
    scheduleActiveChallengeMembers: input.activeChallengeMembers,
  };
}
