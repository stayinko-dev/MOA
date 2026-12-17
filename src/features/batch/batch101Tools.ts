/**
 * Batch unit 101: admin error export, security block status, report
 * handling-time stats, sanction history trend, audit log trend and a
 * daily operations summary. No migration: reuses the batch 99 rows
 * (client_errors, reports, member_sanctions, admin_audit_log) plus
 * readable block rows. Anything unreadable stays null ("preparing"),
 * never a fake zero. Exported error text is masked again here.
 *
 * Report handling time has no resolved_at column to read, so it is
 * derived honestly from the first report.status audit row for each
 * report; reports handled in bulk (no per-report audit row) are
 * counted as unmeasured instead of guessed.
 */
import {
  maskSensitive,
  type B99AuditRow, type B99ErrorRow, type B99ReportRow,
  type B99SanctionRow,
} from './batch99Tools';
import { dailyBuckets } from './batch100Tools';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

export type B101BlockRow = {
  blockerId: string; blockedId: string; createdAt: string;
};

function inWindow(createdAt: string, now: Date, fromDays: number, toDays: number) {
  const age = now.getTime() - new Date(createdAt).getTime();
  return Number.isFinite(age) && age >= fromDays * DAY_MS && age < toDays * DAY_MS;
}

function topCounts(values: string[], limit = 5) {
  const counts = new Map<string, number>();
  for (const value of values) {
    if (!value) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, limit);
}

function trendDirection(last: number, prior: number) {
  if (prior === 0) return last === 0 ? 'flat' as const : 'new' as const;
  if (last > prior) return 'up' as const;
  if (last < prior) return 'down' as const;
  return 'flat' as const;
}

function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** 1. Error record export: masked CSV of the loaded rows. */
export function buildB101ErrorCsv(rows: B99ErrorRow[]): string {
  const header = 'created_at,kind,route,app_version,message_masked';
  const lines = [...rows]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((row) => [
      row.createdAt, row.kind, row.route.split('?')[0], row.appVersion,
      maskSensitive(row.message),
    ].map(csvCell).join(','));
  return [header, ...lines].join('\n');
}

export function summarizeB101ErrorExport(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  return {
    total: rows.length,
    last7d: rows.filter((r) => inWindow(r.createdAt, now, 0, 7)).length,
    kinds: new Set(rows.map((r) => r.kind).filter(Boolean)).size,
    routes: new Set(rows.map((r) => r.route.split('?')[0]).filter(Boolean)).size,
    versions: new Set(rows.map((r) => r.appVersion).filter(Boolean)).size,
    byVersion: topCounts(rows.map((r) => r.appVersion), 5),
    oldestAt: rows.length ? rows.map((r) => r.createdAt).sort()[0] : null,
    newestAt: rows.length
      ? rows.map((r) => r.createdAt).sort().at(-1)! : null,
  };
}

/** 2. Security block status over the block rows RLS lets admin read.
 *  That scope is stated in the panel copy; it is not proof of the
 *  whole table when policies only expose part of it. */
export function summarizeB101Blocks(
  rows: B101BlockRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const pairs = new Set(rows.map((r) => `${r.blockerId}>${r.blockedId}`));
  const mutual = [...pairs].filter((pair) => {
    const [a, b] = pair.split('>');
    return a < b && pairs.has(`${b}>${a}`);
  }).length;
  const blockedCounts = topCounts(rows.map((r) => r.blockedId), 1000);
  return {
    total: rows.length,
    blockers: new Set(rows.map((r) => r.blockerId)).size,
    blocked: new Set(rows.map((r) => r.blockedId)).size,
    mutualPairs: mutual,
    last7d: rows.filter((r) => inWindow(r.createdAt, now, 0, 7)).length,
    last30d: rows.filter((r) => inWindow(r.createdAt, now, 0, 30)).length,
    repeatBlocked: blockedCounts.filter((c) => c.count >= 3).length,
    mostBlockedCount: blockedCounts[0]?.count ?? 0,
  };
}

/** 3. Report handling time from the first report.status audit row.
 *  Closed reports without one (bulk handling) stay unmeasured. */
export function summarizeB101ReportHandling(
  reports: B99ReportRow[] | null,
  audit: B99AuditRow[] | null,
  now = new Date(),
) {
  if (reports === null || audit === null) return null;
  const firstAction = new Map<string, number>();
  for (const row of audit) {
    if (row.action !== 'report.status' || !row.targetId) continue;
    const at = new Date(row.createdAt).getTime();
    if (!Number.isFinite(at)) continue;
    const prev = firstAction.get(row.targetId);
    if (prev === undefined || at < prev) firstAction.set(row.targetId, at);
  }
  const closed = reports.filter(
    (r) => r.status === 'resolved' || r.status === 'dismissed');
  const hours: number[] = [];
  for (const report of closed) {
    const actedAt = firstAction.get(report.id);
    const createdAt = new Date(report.createdAt).getTime();
    if (actedAt === undefined || !Number.isFinite(createdAt)
      || actedAt < createdAt) continue;
    hours.push((actedAt - createdAt) / HOUR_MS);
  }
  hours.sort((a, b) => a - b);
  const pick = (q: number) => (hours.length
    ? hours[Math.min(hours.length - 1, Math.floor(q * hours.length))] : null);
  const open = reports.filter(
    (r) => r.status === 'open' || r.status === 'reviewing');
  const openAges = open.map(
    (r) => (now.getTime() - new Date(r.createdAt).getTime()) / HOUR_MS)
    .filter((h) => Number.isFinite(h) && h >= 0)
    .sort((a, b) => a - b);
  return {
    closed: closed.length,
    measured: hours.length,
    unmeasured: closed.length - hours.length,
    medianHours: pick(0.5),
    p90Hours: pick(0.9),
    averageHours: hours.length
      ? hours.reduce((sum, h) => sum + h, 0) / hours.length : null,
    within24h: hours.filter((h) => h <= 24).length,
    within24hShare: hours.length
      ? Math.round((hours.filter((h) => h <= 24).length / hours.length) * 100)
      : null,
    openNow: open.length,
    openOver24h: openAges.filter((h) => h > 24).length,
    openOver7d: openAges.filter((h) => h > 7 * 24).length,
    oldestOpenHours: openAges.length ? openAges.at(-1)! : null,
  };
}

/** 4. Sanction history trend: issue volume and duration mix. */
export function summarizeB101SanctionTrend(
  rows: B99SanctionRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const last28 = rows.filter((r) => inWindow(r.createdAt, now, 0, 28));
  const prior28 = rows.filter((r) => inWindow(r.createdAt, now, 28, 56));
  const durationDays = (row: B99SanctionRow) => (row.suspendedUntil
    ? (new Date(row.suspendedUntil).getTime()
      - new Date(row.createdAt).getTime()) / DAY_MS : null);
  const bucket = (test: (days: number | null) => boolean) => last28
    .filter((r) => test(durationDays(r))).length;
  return {
    last28: last28.length,
    prior28: prior28.length,
    direction: trendDirection(last28.length, prior28.length),
    daily: dailyBuckets(rows.map((r) => r.createdAt), 14, now),
    members28: new Set(last28.map((r) => r.userId)).size,
    revoked28: last28.filter((r) => r.revokedAt).length,
    short7d: bucket((d) => d !== null && d <= 7),
    medium30d: bucket((d) => d !== null && d > 7 && d <= 30),
    longOver30d: bucket((d) => d !== null && d > 30),
    permanent28: bucket((d) => d === null),
  };
}

/** 5. Audit log trend: admin action volume by prefix. */
export function summarizeB101AuditTrend(
  rows: B99AuditRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const last14 = rows.filter((r) => inWindow(r.createdAt, now, 0, 14));
  const prior14 = rows.filter((r) => inWindow(r.createdAt, now, 14, 28));
  return {
    last14: last14.length,
    prior14: prior14.length,
    direction: trendDirection(last14.length, prior14.length),
    daily: dailyBuckets(rows.map((r) => r.createdAt), 14, now),
    admins14: new Set(last14.map((r) => r.adminId)).size,
    byPrefix: topCounts(
      last14.map((r) => r.action.split('.')[0] || r.action), 6),
    reportActions14: last14.filter(
      (r) => r.action.startsWith('report.')).length,
    memberActions14: last14.filter(
      (r) => r.action.startsWith('member.')).length,
    contentActions14: last14.filter(
      (r) => r.action.startsWith('content.')
        || r.action.startsWith('media.')).length,
  };
}

/** 6. Daily operations summary: today vs yesterday per source.
 *  A source that cannot be read stays null, never a fake zero. */
export function summarizeB101DailyOps(input: {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
}, now = new Date()) {
  const day = <T extends { createdAt: string }>(rows: T[] | null) => (
    rows === null ? null : {
      today: rows.filter((r) => inWindow(r.createdAt, now, 0, 1)).length,
      yesterday: rows.filter((r) => inWindow(r.createdAt, now, 1, 2)).length,
    });
  const errors = day(input.errors);
  const reports = day(input.reports);
  const sanctions = day(input.sanctions);
  const audit = day(input.audit);
  const blocks = day(input.blocks);
  const openReports = input.reports === null ? null : input.reports.filter(
    (r) => r.status === 'open' || r.status === 'reviewing').length;
  const activeSanctions = input.sanctions === null ? null
    : input.sanctions.filter((r) => !r.revokedAt && (!r.suspendedUntil
      || new Date(r.suspendedUntil).getTime() > now.getTime())).length;
  const attention = [
    (errors?.today ?? 0) > 0,
    (openReports ?? 0) > 0,
  ].filter(Boolean).length;
  return {
    errors, reports, sanctions, audit, blocks,
    openReports, activeSanctions, attention,
    readableSources: [errors, reports, sanctions, audit, blocks]
      .filter((source) => source !== null).length,
  };
}

export type Batch101AdminMetrics = {
  b101ErrorExportTotal: number | null;
  b101ErrorExport7d: number | null;
  b101ErrorExportKinds: number | null;
  b101BlocksTotal: number | null;
  b101BlocksMutual: number | null;
  b101Blocks7d: number | null;
  b101HandlingMeasured: number | null;
  b101HandlingMedianHours: number | null;
  b101HandlingOpenOver24h: number | null;
  b101SanctionTrend28d: number | null;
  b101SanctionTrendPrior28d: number | null;
  b101SanctionTrendMembers28d: number | null;
  b101AuditTrend14d: number | null;
  b101AuditTrendPrior14d: number | null;
  b101AuditTrendAdmins14d: number | null;
  b101DailyErrorsToday: number | null;
  b101DailyReportsToday: number | null;
  b101DailyAttention: number | null;
};

export const BATCH101_ADMIN_UNAVAILABLE: Batch101AdminMetrics = {
  b101ErrorExportTotal: null, b101ErrorExport7d: null,
  b101ErrorExportKinds: null, b101BlocksTotal: null,
  b101BlocksMutual: null, b101Blocks7d: null,
  b101HandlingMeasured: null, b101HandlingMedianHours: null,
  b101HandlingOpenOver24h: null, b101SanctionTrend28d: null,
  b101SanctionTrendPrior28d: null, b101SanctionTrendMembers28d: null,
  b101AuditTrend14d: null, b101AuditTrendPrior14d: null,
  b101AuditTrendAdmins14d: null, b101DailyErrorsToday: null,
  b101DailyReportsToday: null, b101DailyAttention: null,
};

export function summarizeBatch101AdminMetrics(input: {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
}, now = new Date()): Batch101AdminMetrics {
  const errorExport = summarizeB101ErrorExport(input.errors, now);
  const blocks = summarizeB101Blocks(input.blocks, now);
  const handling = summarizeB101ReportHandling(
    input.reports, input.audit, now);
  const sanctionTrend = summarizeB101SanctionTrend(input.sanctions, now);
  const auditTrend = summarizeB101AuditTrend(input.audit, now);
  const daily = summarizeB101DailyOps(input, now);
  return {
    b101ErrorExportTotal: errorExport?.total ?? null,
    b101ErrorExport7d: errorExport?.last7d ?? null,
    b101ErrorExportKinds: errorExport?.kinds ?? null,
    b101BlocksTotal: blocks?.total ?? null,
    b101BlocksMutual: blocks?.mutualPairs ?? null,
    b101Blocks7d: blocks?.last7d ?? null,
    b101HandlingMeasured: handling?.measured ?? null,
    b101HandlingMedianHours: handling?.medianHours === null
      || handling?.medianHours === undefined
      ? null : Math.round(handling.medianHours * 10) / 10,
    b101HandlingOpenOver24h: handling?.openOver24h ?? null,
    b101SanctionTrend28d: sanctionTrend?.last28 ?? null,
    b101SanctionTrendPrior28d: sanctionTrend?.prior28 ?? null,
    b101SanctionTrendMembers28d: sanctionTrend?.members28 ?? null,
    b101AuditTrend14d: auditTrend?.last14 ?? null,
    b101AuditTrendPrior14d: auditTrend?.prior14 ?? null,
    b101AuditTrendAdmins14d: auditTrend?.admins14 ?? null,
    b101DailyErrorsToday: daily.errors?.today ?? null,
    b101DailyReportsToday: daily.reports?.today ?? null,
    b101DailyAttention: daily.readableSources ? daily.attention : null,
  };
}
