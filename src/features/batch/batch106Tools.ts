/**
 * Batch unit 106: admin error weekday distribution, mutual-block
 * status, report/sanction/audit hour distributions and an overall
 * operations summary. No migration: reuses the batch 99/101 rows.
 * Anything unreadable stays null ("preparing"), never a fake zero.
 * Member ids are shortened before display. Hours and weekdays use
 * UTC from the stored timestamp, stated on screen.
 */
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import type { B101BlockRow } from './batch101Tools';
import { maskId } from './batch102Tools';

const DAY_MS = 86_400_000;

function inWindow(createdAt: string, now: Date, fromDays: number, toDays: number) {
  const age = now.getTime() - new Date(createdAt).getTime();
  return Number.isFinite(age) && age >= fromDays * DAY_MS && age < toDays * DAY_MS;
}

function validTime(createdAt: string): number | null {
  const time = new Date(createdAt).getTime();
  return Number.isFinite(time) ? time : null;
}

function weekdaySummary<T extends { createdAt: string }>(
  rows: T[] | null, now: Date,
) {
  if (rows === null) return null;
  const days = new Array<number>(7).fill(0);
  let invalid = 0;
  for (const row of rows) {
    const time = validTime(row.createdAt);
    if (time === null) { invalid += 1; continue; }
    days[new Date(time).getUTCDay()] += 1;
  }
  const valid = rows.length - invalid;
  const weekend = days[0] + days[6];
  const peakDay = valid ? days.indexOf(Math.max(...days)) : null;
  const peakCount = valid ? Math.max(...days) : 0;
  return {
    total: rows.length, valid, invalid, days, weekend,
    weekendShare: valid ? Math.round((weekend / valid) * 100) : 0,
    peakDay, peakCount,
    peakShare: valid ? Math.round((peakCount / valid) * 100) : 0,
    last28d: rows.filter((r) => inWindow(r.createdAt, now, 0, 28)).length,
  };
}

/** 1. Error weekday distribution (UTC weekdays). */
export function summarizeB106ErrorWeekdays(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  const base = weekdaySummary(rows, now);
  if (base === null || rows === null) return null;
  return {
    ...base,
    server: rows.filter((r) => r.kind === 'server').length,
    weekendServer: rows.filter((r) => {
      const time = validTime(r.createdAt);
      if (time === null) return false;
      const day = new Date(time).getUTCDay();
      return (day === 0 || day === 6) && r.kind === 'server';
    }).length,
  };
}

/** 2. Mutual-block status: pairs who blocked each other.
 *  Member ids are shortened before display. RLS-readable scope. */
export function summarizeB106MutualBlocks(
  rows: B101BlockRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const directed = new Map<string, B101BlockRow[]>();
  for (const row of rows) {
    if (!row.blockerId || !row.blockedId || row.blockerId === row.blockedId) continue;
    const key = `${row.blockerId}>${row.blockedId}`;
    directed.set(key, [...(directed.get(key) ?? []), row]);
  }
  const seen = new Set<string>();
  const pairs: {
    a: string; b: string; total: number; last14d: number;
  }[] = [];
  for (const [key, list] of directed) {
    const [a, b] = key.split('>');
    const pairKey = [a, b].sort().join('|');
    if (seen.has(pairKey)) continue;
    const reverse = directed.get(`${b}>${a}`);
    if (!reverse) continue;
    seen.add(pairKey);
    const both = [...list, ...reverse];
    pairs.push({
      a: maskId(a), b: maskId(b), total: both.length,
      last14d: both.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
    });
  }
  pairs.sort((x, y) => y.total - x.total || y.last14d - x.last14d);
  const members = new Set<string>();
  for (const pair of pairs) { members.add(pair.a); members.add(pair.b); }
  const mutualRows = pairs.reduce((sum, pair) => sum + pair.total, 0);
  return {
    total: rows.length,
    pairs: pairs.length,
    members: members.size,
    mutualRows,
    mutualShare: rows.length ? Math.round((mutualRows / rows.length) * 100) : 0,
    recentPairs: pairs.filter((p) => p.last14d > 0).length,
    last14d: rows.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
    ranked: pairs.slice(0, 8),
  };
}

function hourSummary<T extends { createdAt: string }>(
  rows: T[] | null, now: Date,
) {
  if (rows === null) return null;
  const hours = new Array<number>(24).fill(0);
  let invalid = 0;
  for (const row of rows) {
    const time = validTime(row.createdAt);
    if (time === null) { invalid += 1; continue; }
    hours[new Date(time).getUTCHours()] += 1;
  }
  const bucket = (from: number, to: number) => hours
    .slice(from, to).reduce((sum, count) => sum + count, 0);
  const valid = rows.length - invalid;
  const peakHour = valid ? hours.indexOf(Math.max(...hours)) : null;
  const peakCount = valid ? Math.max(...hours) : 0;
  return {
    total: rows.length, valid, invalid, hours,
    night: bucket(0, 6), morning: bucket(6, 12),
    afternoon: bucket(12, 18), evening: bucket(18, 24),
    peakHour, peakCount,
    peakShare: valid ? Math.round((peakCount / valid) * 100) : 0,
    last28d: rows.filter((r) => inWindow(r.createdAt, now, 0, 28)).length,
  };
}

/** 3. Report hour distribution (UTC hours). */
export function summarizeB106ReportHours(
  rows: B99ReportRow[] | null, now = new Date(),
) {
  const base = hourSummary(rows, now);
  if (base === null || rows === null) return null;
  return {
    ...base,
    open: rows.filter(
      (r) => r.status === 'open' || r.status === 'reviewing').length,
  };
}

/** 4. Sanction hour distribution (UTC hours). */
export function summarizeB106SanctionHours(
  rows: B99SanctionRow[] | null, now = new Date(),
) {
  const base = hourSummary(rows, now);
  if (base === null || rows === null) return null;
  return {
    ...base,
    active: rows.filter((r) => !r.revokedAt && (!r.suspendedUntil
      || new Date(r.suspendedUntil).getTime() > now.getTime())).length,
    permanent: rows.filter((r) => !r.suspendedUntil).length,
    revoked: rows.filter((r) => r.revokedAt).length,
  };
}

/** 5. Audit hour distribution (UTC hours). */
export function summarizeB106AuditHours(
  rows: B99AuditRow[] | null, now = new Date(),
) {
  const base = hourSummary(rows, now);
  if (base === null || rows === null) return null;
  return {
    ...base,
    admins: new Set(rows.map((r) => r.adminId).filter(Boolean)).size,
    actions: new Set(rows.map((r) => r.action).filter(Boolean)).size,
  };
}

/** 6. Overall operations summary: all-time totals per source over
 *  the loaded rows. A source that cannot be read stays null. */
export function summarizeB106OverallOps(input: {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
}, now = new Date()) {
  const total = <T,>(rows: T[] | null) => (rows === null ? null : rows.length);
  const errors = total(input.errors);
  const reports = total(input.reports);
  const sanctions = total(input.sanctions);
  const audit = total(input.audit);
  const blocks = total(input.blocks);
  const openReports = input.reports === null ? null : input.reports.filter(
    (r) => r.status === 'open' || r.status === 'reviewing').length;
  const activeSanctions = input.sanctions === null ? null
    : input.sanctions.filter((r) => !r.revokedAt && (!r.suspendedUntil
      || new Date(r.suspendedUntil).getTime() > now.getTime())).length;
  const revoked = input.sanctions === null ? null
    : input.sanctions.filter((r) => r.revokedAt).length;
  const errors7d = input.errors === null ? null
    : input.errors.filter((r) => inWindow(r.createdAt, now, 0, 7)).length;
  const attention = [
    (errors7d ?? 0) > 0,
    (openReports ?? 0) > 0,
    (activeSanctions ?? 0) > 0,
  ].filter(Boolean).length;
  return {
    errors, reports, sanctions, audit, blocks,
    openReports, activeSanctions, revoked, errors7d, attention,
    readableSources: [errors, reports, sanctions, audit, blocks]
      .filter((source) => source !== null).length,
  };
}

export type Batch106AdminMetrics = {
  b106ErrWeekdayTotal: number | null;
  b106ErrWeekendShare: number | null;
  b106ErrPeakCount: number | null;
  b106MutualPairs: number | null;
  b106MutualMembers: number | null;
  b106MutualShare: number | null;
  b106ReportHourTotal: number | null;
  b106ReportPeakHour: number | null;
  b106ReportPeakShare: number | null;
  b106SanctionHourTotal: number | null;
  b106SanctionPeakHour: number | null;
  b106SanctionPeakShare: number | null;
  b106AuditHourTotal: number | null;
  b106AuditPeakHour: number | null;
  b106AuditPeakShare: number | null;
  b106OverallErrors: number | null;
  b106OverallReports: number | null;
  b106OverallAttention: number | null;
};

export const BATCH106_ADMIN_UNAVAILABLE: Batch106AdminMetrics = {
  b106ErrWeekdayTotal: null, b106ErrWeekendShare: null,
  b106ErrPeakCount: null, b106MutualPairs: null,
  b106MutualMembers: null, b106MutualShare: null,
  b106ReportHourTotal: null, b106ReportPeakHour: null,
  b106ReportPeakShare: null, b106SanctionHourTotal: null,
  b106SanctionPeakHour: null, b106SanctionPeakShare: null,
  b106AuditHourTotal: null, b106AuditPeakHour: null,
  b106AuditPeakShare: null, b106OverallErrors: null,
  b106OverallReports: null, b106OverallAttention: null,
};

export function summarizeBatch106AdminMetrics(input: {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
}, now = new Date()): Batch106AdminMetrics {
  const errDays = summarizeB106ErrorWeekdays(input.errors, now);
  const mutual = summarizeB106MutualBlocks(input.blocks, now);
  const reportHours = summarizeB106ReportHours(input.reports, now);
  const sanctionHours = summarizeB106SanctionHours(input.sanctions, now);
  const auditHours = summarizeB106AuditHours(input.audit, now);
  const overall = summarizeB106OverallOps(input, now);
  return {
    b106ErrWeekdayTotal: errDays?.total ?? null,
    b106ErrWeekendShare: errDays?.weekendShare ?? null,
    b106ErrPeakCount: errDays?.peakCount ?? null,
    b106MutualPairs: mutual?.pairs ?? null,
    b106MutualMembers: mutual?.members ?? null,
    b106MutualShare: mutual?.mutualShare ?? null,
    b106ReportHourTotal: reportHours?.total ?? null,
    b106ReportPeakHour: reportHours?.peakHour ?? null,
    b106ReportPeakShare: reportHours?.peakShare ?? null,
    b106SanctionHourTotal: sanctionHours?.total ?? null,
    b106SanctionPeakHour: sanctionHours?.peakHour ?? null,
    b106SanctionPeakShare: sanctionHours?.peakShare ?? null,
    b106AuditHourTotal: auditHours?.total ?? null,
    b106AuditPeakHour: auditHours?.peakHour ?? null,
    b106AuditPeakShare: auditHours?.peakShare ?? null,
    b106OverallErrors: overall.errors,
    b106OverallReports: overall.reports,
    b106OverallAttention: overall.readableSources ? overall.attention : null,
  };
}
