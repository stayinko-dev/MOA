/**
 * Invite & share unit: share-copy composition and invite-history /
 * admin aggregates over the existing referral_codes + referrals rows
 * (20261214_social_growth_unit.sql). No new schema: a meetup/group
 * invite reuses the community invite link, a challenge invite reuses
 * the friend invite link, and every aggregate below is derived from
 * rows the caller may already read. Who invited whom is only ever
 * shown to the inviter themselves; admin numbers are counts only.
 */

export type InviteShareKind = 'friend' | 'meetup' | 'group' | 'challenge';

export type InviteShareDetails = {
  /** Meetup title, group name, or challenge title. */
  name: string;
  /** Human-readable date/time or period, when there is one. */
  when?: string | null;
  /** Meetup location label, when there is one. */
  where?: string | null;
  /** Topic/interest label, when there is one. */
  topic?: string | null;
};

/**
 * Fill an EN/KO share template ({name} {when} {where} {topic}).
 * A line whose placeholders all resolved to empty is dropped, so a
 * meetup without a location never shares a dangling label or
 * separator. Pure.
 */
export function fillInviteShareText(
  template: string, details: InviteShareDetails,
): string {
  const values: Record<string, string> = {
    name: details.name.trim(),
    when: (details.when ?? '').trim(),
    where: (details.where ?? '').trim(),
    topic: (details.topic ?? '').trim(),
  };
  return template
    .split('\n')
    .map((line) => {
      const placeholders = [...line.matchAll(/\{(\w+)\}/g)]
        .map((match) => match[1]);
      const filled = line.replace(
        /\{(\w+)\}/g, (_match, key: string) => values[key] ?? '',
      );
      // Drop a line that only carried placeholders which came out
      // empty (leaving at most separators/punctuation behind).
      if (placeholders.length > 0
        && placeholders.every((key) => !values[key])
        && !/[0-9A-Za-z\u00C0-\uFFFF]/.test(
          filled.replace(/[·:：\-–—|/]/g, ''),
        )) {
        return '';
      }
      return filled.replace(/\s{2,}/g, ' ').trim();
    })
    .filter(Boolean)
    .join('\n');
}

export type InviteRow = {
  createdAt: string;
  /** Set when the invite link also pointed at a community. */
  communityId: string | null;
};

export type InviteHistorySummary = {
  total: number;
  last7d: number;
  last30d: number;
  /** Joined through a meetup/group invite link. */
  communityLinked: number;
  /** Joined through the plain friend invite link. */
  friendOnly: number;
};

const DAY_MS = 24 * 3600_000;

function withinDays(createdAt: string, now: Date, days: number): boolean {
  const at = new Date(createdAt).getTime();
  if (Number.isNaN(at)) return false;
  return at <= now.getTime() && at >= now.getTime() - days * DAY_MS;
}

/** My invite history from my own referral rows. Pure. */
export function summarizeInviteHistory(
  rows: InviteRow[], now = new Date(),
): InviteHistorySummary {
  return {
    total: rows.length,
    last7d: rows.filter((row) => withinDays(row.createdAt, now, 7)).length,
    last30d: rows.filter((row) => withinDays(row.createdAt, now, 30)).length,
    communityLinked: rows.filter((row) => row.communityId).length,
    friendOnly: rows.filter((row) => !row.communityId).length,
  };
}

/** Most recent invite rows first, capped for display. Pure. */
export function recentInviteRows<T extends InviteRow>(
  rows: T[], limit = 5,
): T[] {
  const at = (row: InviteRow) => {
    const time = new Date(row.createdAt).getTime();
    return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
  };
  return [...rows]
    .sort((a, b) => at(b) - at(a))
    .slice(0, Math.max(0, limit));
}

export type AdminInviteRow = InviteRow & { referrerId: string };

export type AdminInviteMetrics = InviteHistorySummary & {
  /** Members who have invited at least one joined friend. */
  distinctInviters: number;
};

/**
 * Admin invite aggregates. Counts only: the distinct-inviter count is
 * derived here and individual inviter/invitee pairs never leave this
 * function. Pure.
 */
export function summarizeAdminInviteMetrics(
  rows: AdminInviteRow[], now = new Date(),
): AdminInviteMetrics {
  return {
    ...summarizeInviteHistory(rows, now),
    distinctInviters: new Set(rows.map((row) => row.referrerId)).size,
  };
}
