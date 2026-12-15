import {
  REPORT_REASONS, type BlockedMember, type MyReport, type ReportReason,
} from './safetyApi';

/**
 * Safety & blocking unit pure logic: blocked-list search/sort, report
 * reason parsing, and admin safety aggregates. Everything derives from
 * rows the existing schema already stores (blocks, reports) — no new
 * table or column, so no SQL run is needed for this unit.
 */

export type BlockedSort = 'recent' | 'name';

/**
 * Search + sort my blocked list. Members whose profile is hidden by the
 * block itself have no name/username; they stay in the unfiltered list
 * (so they can still be unblocked) and only drop out of a text search
 * they cannot match.
 */
export function filterBlockedMembers(
  members: BlockedMember[],
  query: string,
  sort: BlockedSort,
): BlockedMember[] {
  const needle = query.trim().toLowerCase().replace(/^@/, '');
  const matched = needle
    ? members.filter((member) =>
      member.displayName.toLowerCase().includes(needle)
      || member.username.toLowerCase().includes(needle))
    : [...members];
  matched.sort((a, b) => {
    if (sort === 'name') {
      const byName = (a.displayName || a.username)
        .localeCompare(b.displayName || b.username);
      if (byName !== 0) return byName;
    }
    return b.blockedAt.localeCompare(a.blockedAt);
  });
  return matched;
}

/**
 * Reports store "category: detail" in one reason column. Recover the
 * category for display; anything unrecognized reads as 'other' rather
 * than leaking free text into lists and aggregates.
 */
export function parseReportReason(reason: string): ReportReason {
  const head = reason.split(':')[0]?.trim().toLowerCase() ?? '';
  return (REPORT_REASONS as readonly string[]).includes(head)
    ? head as ReportReason
    : 'other';
}

export type MyReportSummary = {
  total: number;
  pending: number;
  closed: number;
};

/** Pending = still open/reviewing; closed = resolved/dismissed. */
export function summarizeMyReports(reports: MyReport[]): MyReportSummary {
  const pending = reports.filter(
    (report) => report.status === 'open' || report.status === 'reviewing',
  ).length;
  return { total: reports.length, pending, closed: reports.length - pending };
}

export type AdminSafetyReportRow = {
  reason: string;
  status: string;
  createdAt: string;
};

export type AdminSafetyMetrics = {
  total: number;
  last7d: number;
  pending: number;
  closed: number;
  /** Share of closed reports among all reports; null with no reports,
   *  so the dashboard shows preparing instead of a fake 0%. */
  closedRate: number | null;
  /** Most frequent reason category count (the category itself stays in
   *  the report queue; the dashboard only needs the volume signal). */
  topReasonCount: number;
};

/**
 * Aggregate safety volume for the admin dashboard. Counts only — who
 * reported whom never leaves the report queue.
 */
export function summarizeAdminSafetyMetrics(
  rows: AdminSafetyReportRow[],
  now = Date.now(),
): AdminSafetyMetrics {
  const weekAgo = now - 7 * 24 * 3600_000;
  const byReason = new Map<ReportReason, number>();
  let last7d = 0;
  let pending = 0;
  rows.forEach((row) => {
    if (new Date(row.createdAt).getTime() >= weekAgo) last7d += 1;
    if (row.status === 'open' || row.status === 'reviewing') pending += 1;
    const reason = parseReportReason(row.reason);
    byReason.set(reason, (byReason.get(reason) ?? 0) + 1);
  });
  const closed = rows.length - pending;
  return {
    total: rows.length,
    last7d,
    pending,
    closed,
    closedRate: rows.length === 0 ? null : closed / rows.length,
    topReasonCount: Math.max(0, ...byReason.values()),
  };
}
