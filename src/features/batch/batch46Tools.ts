/**
 * Batch unit 46 pure logic, no migration:
 * 1. Meetup review-request inbox: the server already
 *    materializes one review_request notification per past
 *    meetup (14-day window, deduped forever, only when the
 *    member opens notifications). Clients cannot insert
 *    notifications for anyone, and there is no repeat or
 *    push sender, so this unit only surfaces the pending
 *    requests at the top of the inbox with a device-only
 *    "later" snooze. Snoozing hides the card on this device;
 *    it never deletes or marks the notification read.
 * 2. Group activity report share: the monthly recap numbers
 *    (batch 34) become a shareable text report. Aggregates
 *    only — no member names, no post bodies. A quiet month
 *    is reported as quiet instead of being dressed up.
 * 3. Challenge cheer comments, strengthened: quick cheer
 *    phrases that append to the existing draft once, and a
 *    summary over the loaded cheers (total, cheerers, mine,
 *    most-cheered check-in, check-ins with no cheer yet).
 *    Cheers stay ordinary comments; no reactions table is
 *    invented.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Snooze state, report
 * text, and cheer bodies are never reported.
 */

// --- 1. Review-request inbox ----------------------------------------

export const REVIEW_SNOOZE_KEY = 'moa-review-request-snooze-v1';
export const REVIEW_SNOOZE_DAYS = 3;

export type ReviewRequestRow = {
  id: string;
  type: string;
  eventId: string | null;
  targetLabel: string | null;
  read: boolean;
  createdAt: string;
};

export type ReviewRequestItem = {
  id: string;
  eventId: string | null;
  targetLabel: string | null;
  read: boolean;
  /** Whole days since the request arrived; 0 = today. */
  waitingDays: number;
};

export type ReviewRequestInbox = {
  total: number;
  unread: number;
  /** Days the oldest unread request has waited; null if none. */
  oldestUnreadDays: number | null;
  /** Unread first, oldest first inside each group. */
  items: ReviewRequestItem[];
  /** True while the device snooze is still running. */
  snoozed: boolean;
  /** Card should render: something pending and not snoozed. */
  visible: boolean;
};

export function parseReviewSnooze(raw: string | null): number {
  if (!raw) return 0;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function reviewSnoozeUntil(now: Date): number {
  return now.getTime() + REVIEW_SNOOZE_DAYS * 86_400_000;
}

export function summarizeReviewRequests(input: {
  notifications: ReviewRequestRow[];
  snoozedUntil?: number;
  now?: Date;
}): ReviewRequestInbox {
  const now = input.now ?? new Date();
  const seen = new Set<string>();
  const items: ReviewRequestItem[] = [];
  for (const row of input.notifications) {
    if (row.type !== 'review_request' || !row.id || seen.has(row.id)) {
      continue;
    }
    seen.add(row.id);
    const time = new Date(row.createdAt).getTime();
    const waitingDays = Number.isFinite(time)
      ? Math.max(0, Math.floor((now.getTime() - time) / 86_400_000))
      : 0;
    items.push({
      id: row.id,
      eventId: row.eventId,
      targetLabel: row.targetLabel?.trim() || null,
      read: row.read,
      waitingDays,
    });
  }
  items.sort((a, b) => {
    if (a.read !== b.read) return a.read ? 1 : -1;
    return b.waitingDays - a.waitingDays;
  });
  const unreadItems = items.filter((item) => !item.read);
  const snoozed = (input.snoozedUntil ?? 0) > now.getTime();
  return {
    total: items.length,
    unread: unreadItems.length,
    oldestUnreadDays: unreadItems.length > 0
      ? Math.max(...unreadItems.map((item) => item.waitingDays))
      : null,
    items,
    snoozed,
    visible: unreadItems.length > 0 && !snoozed,
  };
}

// --- 2. Group activity report share ---------------------------------

export type GroupReportInput = {
  groupName: string;
  /** Already-localized month label, e.g. "2026년 12월". */
  monthLabel: string;
  posts: number;
  postsDelta: number;
  meetups: number;
  meetupsDelta: number;
  authors: number;
  newMembers: number;
  photoPosts: number;
  goingTotal: number;
  /** Already-localized category label, or null. */
  topCategoryLabel: string | null;
  topCategoryCount: number;
  quiet: boolean;
};

export type GroupReportLines = {
  title: string;
  quiet: string;
  posts: string;
  meetups: string;
  authors: string;
  newMembers: string;
  photoPosts: string;
  going: string;
  topCategory: string;
  deltaUp: string;
  deltaDown: string;
  deltaSame: string;
  footer: string;
};

function reportDelta(
  delta: number,
  lines: GroupReportLines,
): string {
  if (delta > 0) return lines.deltaUp.replace('{count}', String(delta));
  if (delta < 0) {
    return lines.deltaDown.replace('{count}', String(-delta));
  }
  return lines.deltaSame;
}

/**
 * Plain-text monthly report for the share sheet / clipboard.
 * Aggregates only; a quiet month says so in one line instead
 * of listing zeroes as achievements.
 */
export function buildGroupReportText(
  input: GroupReportInput,
  lines: GroupReportLines,
): string {
  const title = lines.title
    .replace('{group}', input.groupName.trim() || 'MOAFANS')
    .replace('{month}', input.monthLabel);
  if (input.quiet) {
    return [title, lines.quiet, lines.footer].join('\n');
  }
  const body = [
    lines.posts
      .replace('{count}', String(input.posts))
      .replace('{delta}', reportDelta(input.postsDelta, lines)),
    lines.meetups
      .replace('{count}', String(input.meetups))
      .replace('{delta}', reportDelta(input.meetupsDelta, lines)),
    lines.authors.replace('{count}', String(input.authors)),
    lines.newMembers.replace('{count}', String(input.newMembers)),
    lines.photoPosts.replace('{count}', String(input.photoPosts)),
    lines.going.replace('{count}', String(input.goingTotal)),
  ];
  if (input.topCategoryLabel && input.topCategoryCount > 0) {
    body.push(lines.topCategory
      .replace('{category}', input.topCategoryLabel)
      .replace('{count}', String(input.topCategoryCount)));
  }
  return [title, ...body, lines.footer].join('\n');
}

// --- 3. Challenge cheer comments ------------------------------------

export const CHEER_MAX_LENGTH = 500;

/**
 * Append a quick cheer phrase to the draft once. Re-tapping
 * the same phrase is a no-op, and the result never exceeds
 * the comment length cap the form enforces.
 */
export function appendCheerPhrase(
  draft: string,
  phrase: string,
): string {
  const clean = phrase.trim();
  if (!clean) return draft;
  if (draft.includes(clean)) return draft;
  const joined = draft.trim() ? `${draft.trim()} ${clean}` : clean;
  return joined.slice(0, CHEER_MAX_LENGTH);
}

export type CheerRow = {
  id: string;
  checkinId: string;
  userId: string;
  mine: boolean;
};

export type CheerSummary = {
  total: number;
  cheerers: number;
  myCount: number;
  /** Check-ins (of the loaded ones) with no cheer yet. */
  uncheeredCheckins: number;
  /** Most-cheered loaded check-in; null when there are none. */
  topCheckinId: string | null;
  topCheckinCheers: number;
};

export function summarizeCheers(input: {
  byCheckin: Record<string, CheerRow[]>;
  /** Loaded check-in ids; cheers outside them are ignored. */
  checkinIds: string[];
}): CheerSummary {
  const loaded = new Set(input.checkinIds);
  const seen = new Set<string>();
  let total = 0;
  let myCount = 0;
  const cheerers = new Set<string>();
  let topCheckinId: string | null = null;
  let topCheckinCheers = 0;
  let uncheeredCheckins = 0;
  for (const checkinId of input.checkinIds) {
    const rows = (input.byCheckin[checkinId] ?? []).filter((row) => {
      if (!row.id || seen.has(row.id) || !loaded.has(row.checkinId)) {
        return false;
      }
      seen.add(row.id);
      return true;
    });
    if (rows.length === 0) uncheeredCheckins += 1;
    if (rows.length > topCheckinCheers) {
      topCheckinCheers = rows.length;
      topCheckinId = checkinId;
    }
    for (const row of rows) {
      total += 1;
      if (row.userId) cheerers.add(row.userId);
      if (row.mine) myCount += 1;
    }
  }
  return {
    total,
    cheerers: cheerers.size,
    myCount,
    uncheeredCheckins,
    topCheckinId,
    topCheckinCheers,
  };
}

// --- Admin aggregates ------------------------------------------------

export type Batch46AdminMetrics = {
  reviewRequests7d: number | null;
  reviewRequestUnread: number | null;
  reviewRequestMembers7d: number | null;
  reportGroups30d: number | null;
  reportBoardPosts30d: number | null;
  reportNewMembers30d: number | null;
  cheerComments7d: number | null;
  cheerAuthors7d: number | null;
  cheeredCheckins7d: number | null;
};

export const BATCH46_ADMIN_UNAVAILABLE: Batch46AdminMetrics = {
  reviewRequests7d: null,
  reviewRequestUnread: null,
  reviewRequestMembers7d: null,
  reportGroups30d: null,
  reportBoardPosts30d: null,
  reportNewMembers30d: null,
  cheerComments7d: null,
  cheerAuthors7d: null,
  cheeredCheckins7d: null,
};

export function summarizeBatch46AdminMetrics(input: {
  reviewRequests: {
    userId: string | null;
    readAt: string | null;
    createdAt: string;
  }[] | null;
  boardPosts: {
    communityId: string | null;
    createdAt: string;
  }[] | null;
  newMembers: { joinedAt: string | null }[] | null;
  cheers: {
    userId: string | null;
    checkinId: string | null;
    createdAt: string;
  }[] | null;
  now?: Date;
}): Batch46AdminMetrics {
  const now = input.now ?? new Date();
  const since7d = now.getTime() - 7 * 86_400_000;
  const since30d = now.getTime() - 30 * 86_400_000;
  const at = (value: string | null) => (
    value ? new Date(value).getTime() : Number.NaN
  );
  const within = (value: string | null, since: number) => {
    const time = at(value);
    return Number.isFinite(time) && time >= since
      && time <= now.getTime();
  };

  let reviewRequests7d: number | null = null;
  let reviewRequestUnread: number | null = null;
  let reviewRequestMembers7d: number | null = null;
  if (input.reviewRequests) {
    const recent = input.reviewRequests.filter(
      (row) => within(row.createdAt, since7d));
    reviewRequests7d = recent.length;
    reviewRequestUnread = input.reviewRequests.filter(
      (row) => !row.readAt).length;
    reviewRequestMembers7d = new Set(
      recent.map((row) => row.userId).filter(Boolean),
    ).size;
  }

  let reportGroups30d: number | null = null;
  let reportBoardPosts30d: number | null = null;
  if (input.boardPosts) {
    const recent = input.boardPosts.filter(
      (row) => within(row.createdAt, since30d));
    reportBoardPosts30d = recent.length;
    reportGroups30d = new Set(
      recent.map((row) => row.communityId).filter(Boolean),
    ).size;
  }
  const reportNewMembers30d = input.newMembers === null ? null
    : input.newMembers.filter(
      (row) => within(row.joinedAt, since30d)).length;

  let cheerComments7d: number | null = null;
  let cheerAuthors7d: number | null = null;
  let cheeredCheckins7d: number | null = null;
  if (input.cheers) {
    const recent = input.cheers.filter(
      (row) => within(row.createdAt, since7d));
    cheerComments7d = recent.length;
    cheerAuthors7d = new Set(
      recent.map((row) => row.userId).filter(Boolean),
    ).size;
    cheeredCheckins7d = new Set(
      recent.map((row) => row.checkinId).filter(Boolean),
    ).size;
  }

  return {
    reviewRequests7d,
    reviewRequestUnread,
    reviewRequestMembers7d,
    reportGroups30d,
    reportBoardPosts30d,
    reportNewMembers30d,
    cheerComments7d,
    cheerAuthors7d,
    cheeredCheckins7d,
  };
}
