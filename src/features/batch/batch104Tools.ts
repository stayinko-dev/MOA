/**
 * Batch unit 104: admin error-kind ranking, reporter status,
 * report handling status, sanctioned-member ranking, audit
 * target-type status and a quarterly operations summary. No
 * migration: reuses the batch 99/101 rows plus reporter ids read
 * from the existing reports table. Anything unreadable stays
 * null ("preparing"), never a fake zero. Member ids are shortened
 * before display; reporter ids are never shown at all.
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

function trendDirection(last: number, prior: number) {
  if (prior === 0) return last === 0 ? 'flat' as const : 'new' as const;
  if (last > prior) return 'up' as const;
  if (last < prior) return 'down' as const;
  return 'flat' as const;
}

export type B104ReporterRow = {
  id: string; reporterId: string; targetType: string;
  status: string; createdAt: string;
};

/** 1. Error-kind ranking: which error kinds dominate, 7d vs prior. */
export function summarizeB104ErrorKinds(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byKind = new Map<string, B99ErrorRow[]>();
  for (const row of rows) {
    const kind = row.kind || '';
    byKind.set(kind, [...(byKind.get(kind) ?? []), row]);
  }
  const ranked = [...byKind.entries()]
    .map(([kind, list]) => {
      const last7d = list.filter((r) => inWindow(r.createdAt, now, 0, 7)).length;
      const prior7d = list.filter((r) => inWindow(r.createdAt, now, 7, 14)).length;
      return {
        kind,
        total: list.length,
        share: rows.length ? Math.round((list.length / rows.length) * 100) : 0,
        last7d,
        prior7d,
        direction: trendDirection(last7d, prior7d),
        routes: new Set(list.map((r) => r.route.split('?')[0])).size,
        versions: new Set(list.map((r) => r.appVersion).filter(Boolean)).size,
      };
    })
    .sort((a, b) => b.total - a.total || a.kind.localeCompare(b.kind));
  return {
    total: rows.length,
    kinds: ranked.filter((r) => r.kind).length,
    unknown: byKind.get('')?.length ?? 0,
    last7d: rows.filter((r) => inWindow(r.createdAt, now, 0, 7)).length,
    topShare: ranked[0]?.share ?? 0,
    rising: ranked.filter((r) => r.direction === 'up' || r.direction === 'new').length,
    ranked: ranked.slice(0, 8),
  };
}

/** 2. Reporter status: how reporting is spread across members.
 *  Reporter ids are counted only, never displayed. */
export function summarizeB104Reporters(
  rows: B104ReporterRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byReporter = new Map<string, B104ReporterRow[]>();
  for (const row of rows) {
    if (!row.reporterId) continue;
    byReporter.set(row.reporterId, [...(byReporter.get(row.reporterId) ?? []), row]);
  }
  const counts = [...byReporter.values()].map((list) => list.length);
  const last14 = rows.filter((r) => inWindow(r.createdAt, now, 0, 14));
  const prior14 = rows.filter((r) => inWindow(r.createdAt, now, 14, 28));
  const open = rows.filter(
    (r) => r.status === 'open' || r.status === 'reviewing').length;
  return {
    total: rows.length,
    reporters: byReporter.size,
    repeat3: counts.filter((c) => c >= 3).length,
    repeat5: counts.filter((c) => c >= 5).length,
    maxReports: counts.length ? Math.max(...counts) : 0,
    topShare: rows.length && counts.length
      ? Math.round((Math.max(...counts) / rows.length) * 100) : 0,
    last14: last14.length,
    prior14: prior14.length,
    direction: trendDirection(last14.length, prior14.length),
    reporters14d: new Set(last14.map((r) => r.reporterId).filter(Boolean)).size,
    open,
    targetKinds: new Set(rows.map((r) => r.targetType).filter(Boolean)).size,
  };
}

/** 3. Report handling status: where reports sit right now and
 *  how long the open ones have waited. Status only; handling
 *  time itself is batch 101. */
export function summarizeB104HandlingStatus(
  reports: B99ReportRow[] | null, now = new Date(),
) {
  if (reports === null) return null;
  const count = (status: string) => reports.filter((r) => r.status === status).length;
  const openRows = reports.filter(
    (r) => r.status === 'open' || r.status === 'reviewing');
  const handled = count('resolved') + count('dismissed');
  const ages = openRows
    .map((r) => (now.getTime() - new Date(r.createdAt).getTime()) / DAY_MS)
    .filter((age) => Number.isFinite(age) && age >= 0);
  const bucket = (from: number, to: number) => ages.filter(
    (age) => age >= from && age < to).length;
  const known = count('open') + count('reviewing') + handled;
  return {
    total: reports.length,
    open: count('open'),
    reviewing: count('reviewing'),
    resolved: count('resolved'),
    dismissed: count('dismissed'),
    other: reports.length - known,
    handledShare: reports.length
      ? Math.round((handled / reports.length) * 100) : 0,
    openUnder1d: bucket(0, 1),
    open1to3d: bucket(1, 3),
    open3to7d: bucket(3, 7),
    openOver7d: bucket(7, Infinity),
    oldestOpenDays: ages.length ? Math.floor(Math.max(...ages)) : null,
  };
}

/** 4. Sanctioned-member ranking: repeat sanctions per member.
 *  Member ids are shortened before display. */
export function summarizeB104SanctionMembers(
  rows: B99SanctionRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byMember = new Map<string, B99SanctionRow[]>();
  for (const row of rows) {
    if (!row.userId) continue;
    byMember.set(row.userId, [...(byMember.get(row.userId) ?? []), row]);
  }
  const isActive = (r: B99SanctionRow) => !r.revokedAt
    && (!r.suspendedUntil || new Date(r.suspendedUntil).getTime() > now.getTime());
  const ranked = [...byMember.entries()]
    .map(([userId, list]) => ({
      member: maskId(userId),
      total: list.length,
      active: list.filter(isActive).length,
      permanent: list.filter((r) => !r.suspendedUntil).length,
      revoked: list.filter((r) => r.revokedAt).length,
      last28d: list.filter((r) => inWindow(r.createdAt, now, 0, 28)).length,
    }))
    .sort((a, b) => b.total - a.total || b.active - a.active);
  return {
    total: rows.length,
    members: byMember.size,
    repeat: ranked.filter((r) => r.total >= 2).length,
    repeat3: ranked.filter((r) => r.total >= 3).length,
    activeMembers: ranked.filter((r) => r.active > 0).length,
    permanentMembers: ranked.filter((r) => r.permanent > 0).length,
    topShare: rows.length && ranked.length
      ? Math.round((ranked[0].total / rows.length) * 100) : 0,
    ranked: ranked.slice(0, 8),
  };
}

/** 5. Audit target-type status: what admin actions touch. */
export function summarizeB104AuditTargets(
  rows: B99AuditRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byType = new Map<string, B99AuditRow[]>();
  for (const row of rows) {
    const targetType = row.targetType || '';
    byType.set(targetType, [...(byType.get(targetType) ?? []), row]);
  }
  const ranked = [...byType.entries()]
    .map(([targetType, list]) => {
      const last14 = list.filter((r) => inWindow(r.createdAt, now, 0, 14)).length;
      const prior14 = list.filter((r) => inWindow(r.createdAt, now, 14, 28)).length;
      return {
        targetType,
        total: list.length,
        share: rows.length ? Math.round((list.length / rows.length) * 100) : 0,
        last14,
        prior14,
        direction: trendDirection(last14, prior14),
        admins: new Set(list.map((r) => r.adminId).filter(Boolean)).size,
        actions: new Set(list.map((r) => r.action).filter(Boolean)).size,
        targets: new Set(list.map((r) => r.targetId).filter(Boolean)).size,
      };
    })
    .sort((a, b) => b.total - a.total || a.targetType.localeCompare(b.targetType));
  return {
    total: rows.length,
    kinds: ranked.filter((r) => r.targetType).length,
    unknown: byType.get('')?.length ?? 0,
    last14: rows.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
    topShare: ranked[0]?.share ?? 0,
    rising: ranked.filter((r) => r.direction === 'up' || r.direction === 'new').length,
    ranked: ranked.slice(0, 8),
  };
}

/** 6. Quarterly operations summary: this 90d vs prior 90d per
 *  source. A source that cannot be read stays null. */
export function summarizeB104QuarterlyOps(input: {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
}, now = new Date()) {
  const quarter = <T extends { createdAt: string }>(rows: T[] | null) => (
    rows === null ? null : {
      thisQuarter: rows.filter((r) => inWindow(r.createdAt, now, 0, 90)).length,
      priorQuarter: rows.filter((r) => inWindow(r.createdAt, now, 90, 180)).length,
    });
  const errors = quarter(input.errors);
  const reports = quarter(input.reports);
  const sanctions = quarter(input.sanctions);
  const audit = quarter(input.audit);
  const blocks = quarter(input.blocks);
  const revokedThisQuarter = input.sanctions === null ? null
    : input.sanctions.filter(
      (r) => r.revokedAt && inWindow(r.revokedAt, now, 0, 90)).length;
  const openReports = input.reports === null ? null : input.reports.filter(
    (r) => r.status === 'open' || r.status === 'reviewing').length;
  const activeSanctions = input.sanctions === null ? null
    : input.sanctions.filter((r) => !r.revokedAt && (!r.suspendedUntil
      || new Date(r.suspendedUntil).getTime() > now.getTime())).length;
  const attention = [
    (errors?.thisQuarter ?? 0) > (errors?.priorQuarter ?? 0),
    (openReports ?? 0) > 0,
    (reports?.thisQuarter ?? 0) > (reports?.priorQuarter ?? 0),
    (blocks?.thisQuarter ?? 0) > (blocks?.priorQuarter ?? 0),
  ].filter(Boolean).length;
  return {
    errors, reports, sanctions, audit, blocks,
    revokedThisQuarter, openReports, activeSanctions, attention,
    readableSources: [errors, reports, sanctions, audit, blocks]
      .filter((source) => source !== null).length,
  };
}

export type Batch104AdminMetrics = {
  b104ErrKindTotal: number | null;
  b104ErrKindKinds: number | null;
  b104ErrKindTopShare: number | null;
  b104ReporterTotal: number | null;
  b104ReporterReporters: number | null;
  b104ReporterRepeat3: number | null;
  b104HandlingOpen: number | null;
  b104HandlingHandledShare: number | null;
  b104HandlingOldestOpenDays: number | null;
  b104SanctionMembers: number | null;
  b104SanctionRepeat: number | null;
  b104SanctionTopShare: number | null;
  b104AuditTargetTotal: number | null;
  b104AuditTargetKinds: number | null;
  b104AuditTargetTopShare: number | null;
  b104QuarterErrors: number | null;
  b104QuarterReports: number | null;
  b104QuarterAttention: number | null;
};

export const BATCH104_ADMIN_UNAVAILABLE: Batch104AdminMetrics = {
  b104ErrKindTotal: null, b104ErrKindKinds: null, b104ErrKindTopShare: null,
  b104ReporterTotal: null, b104ReporterReporters: null,
  b104ReporterRepeat3: null, b104HandlingOpen: null,
  b104HandlingHandledShare: null, b104HandlingOldestOpenDays: null,
  b104SanctionMembers: null, b104SanctionRepeat: null,
  b104SanctionTopShare: null, b104AuditTargetTotal: null,
  b104AuditTargetKinds: null, b104AuditTargetTopShare: null,
  b104QuarterErrors: null, b104QuarterReports: null,
  b104QuarterAttention: null,
};

export function summarizeBatch104AdminMetrics(input: {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  reporterRows: B104ReporterRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
}, now = new Date()): Batch104AdminMetrics {
  const kinds = summarizeB104ErrorKinds(input.errors, now);
  const reporters = summarizeB104Reporters(input.reporterRows, now);
  const handling = summarizeB104HandlingStatus(input.reports, now);
  const members = summarizeB104SanctionMembers(input.sanctions, now);
  const targets = summarizeB104AuditTargets(input.audit, now);
  const quarterly = summarizeB104QuarterlyOps(input, now);
  return {
    b104ErrKindTotal: kinds?.total ?? null,
    b104ErrKindKinds: kinds?.kinds ?? null,
    b104ErrKindTopShare: kinds?.topShare ?? null,
    b104ReporterTotal: reporters?.total ?? null,
    b104ReporterReporters: reporters?.reporters ?? null,
    b104ReporterRepeat3: reporters?.repeat3 ?? null,
    b104HandlingOpen: handling
      ? handling.open + handling.reviewing : null,
    b104HandlingHandledShare: handling?.handledShare ?? null,
    b104HandlingOldestOpenDays: handling?.oldestOpenDays ?? null,
    b104SanctionMembers: members?.members ?? null,
    b104SanctionRepeat: members?.repeat ?? null,
    b104SanctionTopShare: members?.topShare ?? null,
    b104AuditTargetTotal: targets?.total ?? null,
    b104AuditTargetKinds: targets?.kinds ?? null,
    b104AuditTargetTopShare: targets?.topShare ?? null,
    b104QuarterErrors: quarterly.errors?.thisQuarter ?? null,
    b104QuarterReports: quarterly.reports?.thisQuarter ?? null,
    b104QuarterAttention: quarterly.readableSources
      ? quarterly.attention : null,
  };
}
