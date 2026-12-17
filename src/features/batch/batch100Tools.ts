/**
 * Batch unit 100: launch docs/panel refresh to PR #183, admin error
 * trend, security report trend, sanction expiry queue and audit log
 * CSV export. No migration: reuses the batch 99 rows (client_errors,
 * reports, member_sanctions, admin_audit_log). Anything unreadable
 * stays null ("preparing"), never a fake zero.
 */
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';

const DAY_MS = 86_400_000;

export type B100DayBucket = { daysAgo: number; count: number };

/** Daily counts for the last `days` days, oldest first. Future or
 *  unparseable timestamps are ignored rather than guessed. */
export function dailyBuckets(
  createdAts: string[], days: number, now = new Date(),
): B100DayBucket[] {
  const buckets = Array.from({ length: days }, (_, i) => ({
    daysAgo: days - 1 - i, count: 0,
  }));
  const t = now.getTime();
  for (const createdAt of createdAts) {
    const at = new Date(createdAt).getTime();
    if (!Number.isFinite(at) || at > t) continue;
    const age = Math.floor((t - at) / DAY_MS);
    if (age < days) buckets[days - 1 - age].count += 1;
  }
  return buckets;
}

function trendDirection(last: number, prior: number) {
  if (prior === 0) return last === 0 ? 'flat' as const : 'new' as const;
  if (last > prior) return 'up' as const;
  if (last < prior) return 'down' as const;
  return 'flat' as const;
}

function inWindow(createdAt: string, now: Date, fromDays: number, toDays: number) {
  const age = now.getTime() - new Date(createdAt).getTime();
  return age >= fromDays * DAY_MS && age < toDays * DAY_MS;
}

function kindTrend<T extends { createdAt: string }>(
  rows: T[], keyOf: (row: T) => string, now: Date, limit = 6,
) {
  const map = new Map<string, { key: string; last14: number; prior14: number }>();
  for (const row of rows) {
    const key = keyOf(row);
    if (!key) continue;
    const entry = map.get(key) ?? { key, last14: 0, prior14: 0 };
    if (inWindow(row.createdAt, now, 0, 14)) entry.last14 += 1;
    else if (inWindow(row.createdAt, now, 14, 28)) entry.prior14 += 1;
    else continue;
    map.set(key, entry);
  }
  return [...map.values()]
    .sort((a, b) => b.last14 - a.last14 || b.prior14 - a.prior14
      || a.key.localeCompare(b.key))
    .slice(0, limit);
}

/** 3. Admin error trend: last 14 days vs the prior 14, by kind. */
export function summarizeB100ErrorTrend(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const last14 = rows.filter((r) => inWindow(r.createdAt, now, 0, 14)).length;
  const prior14 = rows.filter((r) => inWindow(r.createdAt, now, 14, 28)).length;
  const daily = dailyBuckets(rows.map((r) => r.createdAt), 14, now);
  const busiest = daily.reduce(
    (best, day) => (day.count > best.count ? day : best), daily[0]);
  return {
    last14,
    prior14,
    delta: last14 - prior14,
    direction: trendDirection(last14, prior14),
    daily,
    busiestDaysAgo: busiest.count ? busiest.daysAgo : null,
    busiestCount: busiest.count,
    byKind: kindTrend(rows, (r) => r.kind, now),
    serverLast14: rows.filter(
      (r) => r.kind === 'server' && inWindow(r.createdAt, now, 0, 14)).length,
  };
}

/** 4. Security report trend: volume, open load and reasons by period. */
export function summarizeB100ReportTrend(
  rows: B99ReportRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const last = rows.filter((r) => inWindow(r.createdAt, now, 0, 14));
  const prior14 = rows.filter(
    (r) => inWindow(r.createdAt, now, 14, 28)).length;
  const open = last.filter(
    (r) => r.status === 'open' || r.status === 'reviewing').length;
  return {
    last14: last.length,
    prior14,
    delta: last.length - prior14,
    direction: trendDirection(last.length, prior14),
    openLast14: open,
    closedLast14: last.length - open,
    daily: dailyBuckets(rows.map((r) => r.createdAt), 14, now),
    byReason: kindTrend(rows, (r) => r.reason, now),
    byType: kindTrend(rows, (r) => r.targetType, now),
    repeatTargets14: (() => {
      const counts = new Map<string, number>();
      for (const row of last) {
        const key = `${row.targetType}:${row.targetId}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      return [...counts.values()].filter((c) => c >= 2).length;
    })(),
  };
}

/** 5. Sanction expiry queue: soonest expiry first, plus already
 *  expired rows that were never revoked (they need a check, the
 *  sanction itself no longer blocks by time). */
export function summarizeB100SanctionExpiry(
  rows: B99SanctionRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const t = now.getTime();
  const timed = rows.filter((r) => !r.revokedAt && r.suspendedUntil);
  const active = timed.filter(
    (r) => new Date(r.suspendedUntil!).getTime() > t);
  const queue = [...active]
    .sort((a, b) => a.suspendedUntil!.localeCompare(b.suspendedUntil!))
    .slice(0, 10)
    .map((row) => ({
      ...row,
      daysLeft: Math.ceil(
        (new Date(row.suspendedUntil!).getTime() - t) / DAY_MS),
    }));
  const within = (days: number) => active.filter(
    (r) => new Date(r.suspendedUntil!).getTime() - t <= days * DAY_MS).length;
  return {
    activeTimed: active.length,
    expiring24h: within(1),
    expiring7d: within(7),
    expiring30d: within(30),
    expiredNotRevoked: timed.filter(
      (r) => new Date(r.suspendedUntil!).getTime() <= t).length,
    permanent: rows.filter((r) => !r.revokedAt && !r.suspendedUntil).length,
    membersExpiring7d: new Set(active
      .filter((r) => new Date(r.suspendedUntil!).getTime() - t <= 7 * DAY_MS)
      .map((r) => r.userId)).size,
    queue,
  };
}

function csvCell(value: string): string {
  // Guard against spreadsheet formula injection from stored text.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** 6. Audit log CSV export. Admin ids and target ids are included
 *  because this is the admin's own action record; no member content
 *  or message bodies exist in these rows. */
export function buildB100AuditCsv(rows: B99AuditRow[]): string {
  const header = 'created_at,admin_id,action,target_type,target_id';
  const lines = [...rows]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((row) => [
      row.createdAt, row.adminId, row.action, row.targetType,
      row.targetId ?? '',
    ].map(csvCell).join(','));
  return [header, ...lines].join('\n');
}

export function summarizeB100AuditExport(
  rows: B99AuditRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  return {
    total: rows.length,
    last30d: rows.filter((r) => inWindow(r.createdAt, now, 0, 30)).length,
    actions: new Set(rows.map((r) => r.action)).size,
    admins: new Set(rows.map((r) => r.adminId)).size,
    oldestAt: rows.length
      ? rows.map((r) => r.createdAt).sort()[0] : null,
    newestAt: rows.length
      ? rows.map((r) => r.createdAt).sort().at(-1)! : null,
  };
}

export type Batch100AdminMetrics = {
  b100ErrTrend14d: number | null;
  b100ErrTrendPrior14d: number | null;
  b100ErrTrendServer14d: number | null;
  b100ReportTrend14d: number | null;
  b100ReportTrendPrior14d: number | null;
  b100ReportTrendOpen14d: number | null;
  b100Expiry24h: number | null;
  b100Expiry7d: number | null;
  b100ExpiryExpired: number | null;
  b100AuditExportTotal: number | null;
  b100AuditExport30d: number | null;
  b100AuditExportActions: number | null;
};

export const BATCH100_ADMIN_UNAVAILABLE: Batch100AdminMetrics = {
  b100ErrTrend14d: null, b100ErrTrendPrior14d: null,
  b100ErrTrendServer14d: null, b100ReportTrend14d: null,
  b100ReportTrendPrior14d: null, b100ReportTrendOpen14d: null,
  b100Expiry24h: null, b100Expiry7d: null, b100ExpiryExpired: null,
  b100AuditExportTotal: null, b100AuditExport30d: null,
  b100AuditExportActions: null,
};

export function summarizeBatch100AdminMetrics(input: {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
}, now = new Date()): Batch100AdminMetrics {
  const errors = summarizeB100ErrorTrend(input.errors, now);
  const reports = summarizeB100ReportTrend(input.reports, now);
  const expiry = summarizeB100SanctionExpiry(input.sanctions, now);
  const audit = summarizeB100AuditExport(input.audit, now);
  return {
    b100ErrTrend14d: errors?.last14 ?? null,
    b100ErrTrendPrior14d: errors?.prior14 ?? null,
    b100ErrTrendServer14d: errors?.serverLast14 ?? null,
    b100ReportTrend14d: reports?.last14 ?? null,
    b100ReportTrendPrior14d: reports?.prior14 ?? null,
    b100ReportTrendOpen14d: reports?.openLast14 ?? null,
    b100Expiry24h: expiry?.expiring24h ?? null,
    b100Expiry7d: expiry?.expiring7d ?? null,
    b100ExpiryExpired: expiry?.expiredNotRevoked ?? null,
    b100AuditExportTotal: audit?.total ?? null,
    b100AuditExport30d: audit?.last30d ?? null,
    b100AuditExportActions: audit?.actions ?? null,
  };
}
