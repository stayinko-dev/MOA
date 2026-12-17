/**
 * Batch unit 105: admin error hour distribution, blocked-member
 * status, report/sanction/audit weekday distributions and a yearly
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

/** 1. Error hour distribution: when errors land (UTC hours). */
export function summarizeB105ErrorHours(
  rows: B99ErrorRow[] | null, now = new Date(),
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
    total: rows.length,
    valid,
    invalid,
    night: bucket(0, 6),
    morning: bucket(6, 12),
    afternoon: bucket(12, 18),
    evening: bucket(18, 24),
    peakHour,
    peakCount,
    peakShare: valid ? Math.round((peakCount / valid) * 100) : 0,
    last7d: rows.filter((r) => inWindow(r.createdAt, now, 0, 7)).length,
    server: rows.filter((r) => r.kind === 'server').length,
    hours,
  };
}

/** 2. Blocked-member status: who gets blocked repeatedly.
 *  Member ids are shortened before display. RLS-readable scope. */
export function summarizeB105BlockedMembers(
  rows: B101BlockRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byBlocked = new Map<string, B101BlockRow[]>();
  for (const row of rows) {
    if (!row.blockedId) continue;
    byBlocked.set(row.blockedId, [...(byBlocked.get(row.blockedId) ?? []), row]);
  }
  const pairs = new Set(rows.map((r) => `${r.blockerId}>${r.blockedId}`));
  const mutual = [...pairs].filter((pair) => {
    const [a, b] = pair.split('>');
    return a < b && pairs.has(`${b}>${a}`);
  }).length;
  const ranked = [...byBlocked.entries()]
    .map(([blockedId, list]) => ({
      member: maskId(blockedId),
      total: list.length,
      blockers: new Set(list.map((r) => r.blockerId).filter(Boolean)).size,
      last14d: list.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
    }))
    .sort((a, b) => b.total - a.total || b.blockers - a.blockers);
  return {
    total: rows.length,
    blockedMembers: byBlocked.size,
    blockers: new Set(rows.map((r) => r.blockerId).filter(Boolean)).size,
    repeat3: ranked.filter((r) => r.total >= 3).length,
    repeat5: ranked.filter((r) => r.total >= 5).length,
    maxBlocks: ranked[0]?.total ?? 0,
    topShare: rows.length && ranked.length
      ? Math.round((ranked[0].total / rows.length) * 100) : 0,
    mutual,
    last14d: rows.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
    ranked: ranked.slice(0, 8),
  };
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
    total: rows.length,
    valid,
    invalid,
    days,
    weekend,
    weekendShare: valid ? Math.round((weekend / valid) * 100) : 0,
    peakDay,
    peakCount,
    peakShare: valid ? Math.round((peakCount / valid) * 100) : 0,
    last28d: rows.filter((r) => inWindow(r.createdAt, now, 0, 28)).length,
  };
}

/** 3. Report weekday distribution (UTC weekdays). */
export function summarizeB105ReportWeekdays(
  rows: B99ReportRow[] | null, now = new Date(),
) {
  const base = weekdaySummary(rows, now);
  if (base === null || rows === null) return null;
  return {
    ...base,
    open: rows.filter(
      (r) => r.status === 'open' || r.status === 'reviewing').length,
    weekendOpen: rows.filter((r) => {
      const time = validTime(r.createdAt);
      if (time === null) return false;
      const day = new Date(time).getUTCDay();
      return (day === 0 || day === 6)
        && (r.status === 'open' || r.status === 'reviewing');
    }).length,
  };
}

/** 4. Sanction weekday distribution (UTC weekdays). */
export function summarizeB105SanctionWeekdays(
  rows: B99SanctionRow[] | null, now = new Date(),
) {
  const base = weekdaySummary(rows, now);
  if (base === null || rows === null) return null;
  return {
    ...base,
    active: rows.filter((r) => !r.revokedAt && (!r.suspendedUntil
      || new Date(r.suspendedUntil).getTime() > now.getTime())).length,
    permanent: rows.filter((r) => !r.suspendedUntil).length,
    revoked: rows.filter((r) => r.revokedAt).length,
  };
}

/** 5. Audit weekday distribution (UTC weekdays). */
export function summarizeB105AuditWeekdays(
  rows: B99AuditRow[] | null, now = new Date(),
) {
  const base = weekdaySummary(rows, now);
  if (base === null || rows === null) return null;
  return {
    ...base,
    admins: new Set(rows.map((r) => r.adminId).filter(Boolean)).size,
    weekendAdmins: new Set(rows.filter((r) => {
      const time = validTime(r.createdAt);
      if (time === null) return false;
      const day = new Date(time).getUTCDay();
      return day === 0 || day === 6;
    }).map((r) => r.adminId).filter(Boolean)).size,
    actions: new Set(rows.map((r) => r.action).filter(Boolean)).size,
  };
}

/** 6. Yearly operations summary: this 365d vs prior 365d per
 *  source. A source that cannot be read stays null. */
export function summarizeB105YearlyOps(input: {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
}, now = new Date()) {
  const year = <T extends { createdAt: string }>(rows: T[] | null) => (
    rows === null ? null : {
      thisYear: rows.filter((r) => inWindow(r.createdAt, now, 0, 365)).length,
      priorYear: rows.filter((r) => inWindow(r.createdAt, now, 365, 730)).length,
    });
  const errors = year(input.errors);
  const reports = year(input.reports);
  const sanctions = year(input.sanctions);
  const audit = year(input.audit);
  const blocks = year(input.blocks);
  const revokedThisYear = input.sanctions === null ? null
    : input.sanctions.filter(
      (r) => r.revokedAt && inWindow(r.revokedAt, now, 0, 365)).length;
  const openReports = input.reports === null ? null : input.reports.filter(
    (r) => r.status === 'open' || r.status === 'reviewing').length;
  const activeSanctions = input.sanctions === null ? null
    : input.sanctions.filter((r) => !r.revokedAt && (!r.suspendedUntil
      || new Date(r.suspendedUntil).getTime() > now.getTime())).length;
  const attention = [
    (errors?.thisYear ?? 0) > (errors?.priorYear ?? 0),
    (openReports ?? 0) > 0,
    (reports?.thisYear ?? 0) > (reports?.priorYear ?? 0),
    (blocks?.thisYear ?? 0) > (blocks?.priorYear ?? 0),
  ].filter(Boolean).length;
  return {
    errors, reports, sanctions, audit, blocks,
    revokedThisYear, openReports, activeSanctions, attention,
    readableSources: [errors, reports, sanctions, audit, blocks]
      .filter((source) => source !== null).length,
  };
}

export type Batch105AdminMetrics = {
  b105ErrHourTotal: number | null;
  b105ErrHourPeakHour: number | null;
  b105ErrHourPeakShare: number | null;
  b105BlockedMembers: number | null;
  b105BlockedRepeat3: number | null;
  b105BlockedTopShare: number | null;
  b105ReportWeekdayTotal: number | null;
  b105ReportWeekendShare: number | null;
  b105ReportPeakCount: number | null;
  b105SanctionWeekdayTotal: number | null;
  b105SanctionWeekendShare: number | null;
  b105SanctionPeakCount: number | null;
  b105AuditWeekdayTotal: number | null;
  b105AuditWeekendShare: number | null;
  b105AuditPeakCount: number | null;
  b105YearErrors: number | null;
  b105YearReports: number | null;
  b105YearAttention: number | null;
};

export const BATCH105_ADMIN_UNAVAILABLE: Batch105AdminMetrics = {
  b105ErrHourTotal: null, b105ErrHourPeakHour: null,
  b105ErrHourPeakShare: null, b105BlockedMembers: null,
  b105BlockedRepeat3: null, b105BlockedTopShare: null,
  b105ReportWeekdayTotal: null, b105ReportWeekendShare: null,
  b105ReportPeakCount: null, b105SanctionWeekdayTotal: null,
  b105SanctionWeekendShare: null, b105SanctionPeakCount: null,
  b105AuditWeekdayTotal: null, b105AuditWeekendShare: null,
  b105AuditPeakCount: null, b105YearErrors: null,
  b105YearReports: null, b105YearAttention: null,
};

export function summarizeBatch105AdminMetrics(input: {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
}, now = new Date()): Batch105AdminMetrics {
  const hours = summarizeB105ErrorHours(input.errors, now);
  const blocked = summarizeB105BlockedMembers(input.blocks, now);
  const reportDays = summarizeB105ReportWeekdays(input.reports, now);
  const sanctionDays = summarizeB105SanctionWeekdays(input.sanctions, now);
  const auditDays = summarizeB105AuditWeekdays(input.audit, now);
  const yearly = summarizeB105YearlyOps(input, now);
  return {
    b105ErrHourTotal: hours?.total ?? null,
    b105ErrHourPeakHour: hours?.peakHour ?? null,
    b105ErrHourPeakShare: hours?.peakShare ?? null,
    b105BlockedMembers: blocked?.blockedMembers ?? null,
    b105BlockedRepeat3: blocked?.repeat3 ?? null,
    b105BlockedTopShare: blocked?.topShare ?? null,
    b105ReportWeekdayTotal: reportDays?.total ?? null,
    b105ReportWeekendShare: reportDays?.weekendShare ?? null,
    b105ReportPeakCount: reportDays?.peakCount ?? null,
    b105SanctionWeekdayTotal: sanctionDays?.total ?? null,
    b105SanctionWeekendShare: sanctionDays?.weekendShare ?? null,
    b105SanctionPeakCount: sanctionDays?.peakCount ?? null,
    b105AuditWeekdayTotal: auditDays?.total ?? null,
    b105AuditWeekendShare: auditDays?.weekendShare ?? null,
    b105AuditPeakCount: auditDays?.peakCount ?? null,
    b105YearErrors: yearly.errors?.thisYear ?? null,
    b105YearReports: yearly.reports?.thisYear ?? null,
    b105YearAttention: yearly.readableSources ? yearly.attention : null,
  };
}
