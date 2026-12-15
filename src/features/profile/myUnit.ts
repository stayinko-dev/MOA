/**
 * MY unit pure logic: menu structure, activity summary, support
 * request validation, and admin MY metrics. Kept free of Supabase so
 * the rules are unit-testable and shared by the MY screen, the admin
 * dashboard, and the support queue.
 *
 * Instagram/Facebook-standard shape: MY is a hub with three groups —
 * my activity, settings, and help & contact — instead of one long
 * scroll. Every number here is derived from rows the member (or the
 * admin aggregate RPC) can actually read; unknown stays null
 * ("preparing"), never a fake zero.
 */

export type MyMenuKey = 'activity' | 'settings' | 'help';

export const MY_MENU: { key: MyMenuKey; anchor: string }[] = [
  { key: 'activity', anchor: 'my-activity' },
  { key: 'settings', anchor: 'my-settings' },
  { key: 'help', anchor: 'my-help' },
];

export type MyActivityInput = {
  /** Null while loading or after a load failure. */
  postCount: number | null;
  savedCount: number | null;
  badgeCount: number | null;
  followerCount: number | null;
  followingCount: number | null;
  blockedCount: number | null;
};

export type MyActivitySummary = MyActivityInput & {
  /** True when every known count is zero: a calm empty state. */
  quiet: boolean;
  /** True when at least one count could not be read. */
  partial: boolean;
};

function cleanCount(value: number | null): number | null {
  if (value === null || !Number.isFinite(value) || value < 0) return null;
  return Math.floor(value);
}

/**
 * Activity summary card numbers. A count that failed to load stays
 * null so the card shows "—" instead of pretending the member has
 * nothing; the quiet empty state only appears when every readable
 * count is really zero.
 */
export function summarizeMyActivity(input: MyActivityInput): MyActivitySummary {
  const summary: MyActivityInput = {
    postCount: cleanCount(input.postCount),
    savedCount: cleanCount(input.savedCount),
    badgeCount: cleanCount(input.badgeCount),
    followerCount: cleanCount(input.followerCount),
    followingCount: cleanCount(input.followingCount),
    blockedCount: cleanCount(input.blockedCount),
  };
  const values = Object.values(summary);
  return {
    ...summary,
    quiet: values.every((value) => value === 0),
    partial: values.some((value) => value === null),
  };
}

// ------------------------------------------------------------ support

export const SUPPORT_CATEGORIES = [
  'account', 'meetup', 'challenge', 'group', 'safety', 'other',
] as const;

export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export type SupportStatus = 'open' | 'reviewing' | 'answered' | 'closed';

export const SUPPORT_STATUSES: SupportStatus[] = [
  'open', 'reviewing', 'answered', 'closed',
];

export const SUPPORT_SUBJECT_MAX = 120;
export const SUPPORT_BODY_MAX = 2000;

export type SupportDraft = {
  category: string;
  subject: string;
  body: string;
};

export type SupportValidation =
  | { ok: true; category: SupportCategory; subject: string; body: string }
  | { ok: false; error: 'category' | 'subject' | 'body' };

/**
 * Client-side mirror of the support_requests checks in
 * 20261215_my_unit.sql, so the member gets a field-level message
 * before anything is sent. The database re-checks everything.
 */
export function validateSupportDraft(draft: SupportDraft): SupportValidation {
  const category = SUPPORT_CATEGORIES.find((value) => value === draft.category);
  if (!category) return { ok: false, error: 'category' };
  const subject = draft.subject.trim();
  if (subject.length < 2 || subject.length > SUPPORT_SUBJECT_MAX) {
    return { ok: false, error: 'subject' };
  }
  const body = draft.body.trim();
  if (body.length < 5 || body.length > SUPPORT_BODY_MAX) {
    return { ok: false, error: 'body' };
  }
  return { ok: true, category, subject, body };
}

export type SupportRequestRow = {
  id: string;
  category: string;
  subject: string;
  body: string;
  status: string;
  adminReply: string | null;
  createdAt: string;
  updatedAt: string;
};

export function normalizeSupportStatus(status: string): SupportStatus {
  return SUPPORT_STATUSES.includes(status as SupportStatus)
    ? status as SupportStatus
    : 'open';
}

/** Open = still needs the team: open or reviewing, oldest first. */
export function sortSupportQueue<T extends { status: string; createdAt: string }>(
  rows: T[],
): T[] {
  const rank = (status: string) => {
    const normalized = normalizeSupportStatus(status);
    return normalized === 'open' ? 0
      : normalized === 'reviewing' ? 1
        : normalized === 'answered' ? 2 : 3;
  };
  return [...rows].sort((a, b) => {
    const byRank = rank(a.status) - rank(b.status);
    if (byRank !== 0) return byRank;
    const byDate = a.createdAt.localeCompare(b.createdAt);
    return rank(a.status) <= 1 ? byDate : -byDate;
  });
}

// ------------------------------------------------------------ admin

export type MyAdminMetrics = {
  supportTotal: number | null;
  supportOpen: number | null;
  supportAnswered: number | null;
  savedPosts: number | null;
  blocks: number | null;
};

export const MY_ADMIN_UNAVAILABLE: MyAdminMetrics = {
  supportTotal: null,
  supportOpen: null,
  supportAnswered: null,
  savedPosts: null,
  blocks: null,
};

/**
 * Shape the admin_my_metrics() RPC payload. Anything missing or
 * malformed stays null ("preparing") instead of a fake zero; the RPC
 * itself only returns aggregate counts, never support bodies or who
 * saved/blocked whom.
 */
export function summarizeMyAdminMetrics(payload: unknown): MyAdminMetrics {
  if (!payload || typeof payload !== 'object') return { ...MY_ADMIN_UNAVAILABLE };
  const row = payload as Record<string, unknown>;
  const num = (key: string): number | null => {
    const value = row[key];
    return typeof value === 'number' && Number.isFinite(value) && value >= 0
      ? Math.floor(value)
      : null;
  };
  return {
    supportTotal: num('support_total'),
    supportOpen: num('support_open'),
    supportAnswered: num('support_answered'),
    savedPosts: num('saved_posts'),
    blocks: num('blocks'),
  };
}
