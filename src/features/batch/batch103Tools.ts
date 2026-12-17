/**
 * Batch unit 103: admin errors by app version, block trend, report
 * target-type trend, sanction duration distribution, audit action
 * ranking and a monthly operations summary. No migration: reuses
 * the batch 99/101 rows (client_errors, reports, member_sanctions,
 * admin_audit_log, blocks). Anything unreadable stays null
 * ("preparing"), never a fake zero. Version strings are sanitized;
 * no member or admin ids are shown in this batch.
 */
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import type { B101BlockRow } from './batch101Tools';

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

/** Keep only version-like characters; anything else is unknown. */
export function sanitizeVersion(version: string): string {
  const clean = (version ?? '').trim().slice(0, 24);
  return /^[0-9A-Za-z][0-9A-Za-z.+-]*$/.test(clean) ? clean : '';
}

/** 1. Errors by app version: is a release carrying the errors? */
export function summarizeB103ErrorVersions(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byVersion = new Map<string, B99ErrorRow[]>();
  for (const row of rows) {
    const version = sanitizeVersion(row.appVersion);
    byVersion.set(version, [...(byVersion.get(version) ?? []), row]);
  }
  const ranked = [...byVersion.entries()]
    .map(([version, list]) => {
      const last7d = list.filter((r) => inWindow(r.createdAt, now, 0, 7)).length;
      const prior7d = list.filter((r) => inWindow(r.createdAt, now, 7, 14)).length;
      return {
        version,
        total: list.length,
        share: rows.length ? Math.round((list.length / rows.length) * 100) : 0,
        last7d,
        prior7d,
        direction: trendDirection(last7d, prior7d),
        kinds: new Set(list.map((r) => r.kind).filter(Boolean)).size,
        server: list.filter((r) => r.kind === 'server').length,
        routes: new Set(list.map((r) => r.route.split('?')[0])).size,
      };
    })
    .sort((a, b) => b.total - a.total || a.version.localeCompare(b.version));
  return {
    total: rows.length,
    versions: ranked.filter((r) => r.version).length,
    unknown: byVersion.get('')?.length ?? 0,
    last7d: rows.filter((r) => inWindow(r.createdAt, now, 0, 7)).length,
    topShare: ranked[0]?.share ?? 0,
    ranked: ranked.slice(0, 8),
  };
}

/** 2. Block trend: readable block rows, 14d vs prior 14d. RLS
 *  decides how much of the table an admin can actually read, so
 *  this is a readable-scope trend, not a whole-table claim. */
export function summarizeB103BlockTrend(
  rows: B101BlockRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const last14 = rows.filter((r) => inWindow(r.createdAt, now, 0, 14));
  const prior14 = rows.filter((r) => inWindow(r.createdAt, now, 14, 28));
  const pairs = new Set(rows.map((r) => `${r.blockerId}>${r.blockedId}`));
  const mutual = [...pairs].filter((pair) => {
    const [a, b] = pair.split('>');
    return pairs.has(`${b}>${a}`);
  }).length / 2;
  const blockedCounts = new Map<string, number>();
  for (const row of rows) {
    blockedCounts.set(row.blockedId, (blockedCounts.get(row.blockedId) ?? 0) + 1);
  }
  return {
    total: rows.length,
    last14: last14.length,
    prior14: prior14.length,
    direction: trendDirection(last14.length, prior14.length),
    blockers14d: new Set(last14.map((r) => r.blockerId)).size,
    blocked14d: new Set(last14.map((r) => r.blockedId)).size,
    mutualPairs: mutual,
    repeatBlocked3: [...blockedCounts.values()].filter((c) => c >= 3).length,
  };
}

/** 3. Report target-type trend: what gets reported, 14d vs prior. */
export function summarizeB103TargetTrend(
  reports: B99ReportRow[] | null, now = new Date(),
) {
  if (reports === null) return null;
  const types = [...new Set(reports.map((r) => r.targetType).filter(Boolean))];
  const rows = types.map((targetType) => {
    const list = reports.filter((r) => r.targetType === targetType);
    const last14 = list.filter((r) => inWindow(r.createdAt, now, 0, 14)).length;
    const prior14 = list.filter((r) => inWindow(r.createdAt, now, 14, 28)).length;
    const open = list.filter(
      (r) => r.status === 'open' || r.status === 'reviewing').length;
    return {
      targetType, total: list.length, last14, prior14,
      direction: trendDirection(last14, prior14), open,
      targets: new Set(list.map((r) => r.targetId).filter(Boolean)).size,
      share14d: 0,
    };
  }).sort((a, b) => b.last14 - a.last14 || b.total - a.total);
  const last14 = reports.filter((r) => inWindow(r.createdAt, now, 0, 14)).length;
  const prior14 = reports.filter((r) => inWindow(r.createdAt, now, 14, 28)).length;
  for (const row of rows) {
    row.share14d = last14 ? Math.round((row.last14 / last14) * 100) : 0;
  }
  return {
    total: reports.length,
    kinds: rows.length,
    last14,
    prior14,
    direction: trendDirection(last14, prior14),
    rising: rows.filter((r) => r.direction === 'up' || r.direction === 'new').length,
    rows: rows.slice(0, 8),
  };
}

/** 4. Sanction duration distribution: how long sanctions are set
 *  for. Duration is suspendedUntil minus creation; permanent rows
 *  have no end date. Revoked rows keep their set duration. */
export function summarizeB103SanctionDurations(
  rows: B99SanctionRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const buckets = [
    { id: 'd1', max: 1 }, { id: 'd7', max: 7 }, { id: 'd30', max: 30 },
    { id: 'd90', max: 90 }, { id: 'over', max: Infinity },
  ];
  const counts = new Map<string, number>(buckets.map((b) => [b.id, 0]));
  const durations: number[] = [];
  let permanent = 0;
  let invalid = 0;
  for (const row of rows) {
    if (!row.suspendedUntil) { permanent += 1; continue; }
    const days = (new Date(row.suspendedUntil).getTime()
      - new Date(row.createdAt).getTime()) / DAY_MS;
    if (!Number.isFinite(days) || days < 0) { invalid += 1; continue; }
    durations.push(days);
    const bucket = buckets.find((b) => days <= b.max) ?? buckets.at(-1)!;
    counts.set(bucket.id, (counts.get(bucket.id) ?? 0) + 1);
  }
  durations.sort((a, b) => a - b);
  const active = rows.filter((r) => !r.revokedAt && (!r.suspendedUntil
    || new Date(r.suspendedUntil).getTime() > now.getTime()));
  return {
    total: rows.length,
    finite: durations.length,
    permanent,
    invalid,
    medianDays: durations.length
      ? Math.round(durations[Math.floor(durations.length / 2)] * 10) / 10
      : null,
    longestDays: durations.length
      ? Math.round(durations.at(-1)! * 10) / 10 : null,
    active: active.length,
    activePermanent: active.filter((r) => !r.suspendedUntil).length,
    rows: buckets.map((b) => ({
      id: b.id,
      count: counts.get(b.id) ?? 0,
      share: rows.length
        ? Math.round(((counts.get(b.id) ?? 0) / rows.length) * 100) : 0,
    })),
  };
}

/** 5. Audit action ranking: which admin actions dominate. */
export function summarizeB103AuditActions(
  rows: B99AuditRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byAction = new Map<string, B99AuditRow[]>();
  for (const row of rows) {
    if (!row.action) continue;
    byAction.set(row.action, [...(byAction.get(row.action) ?? []), row]);
  }
  const ranked = [...byAction.entries()]
    .map(([action, list]) => {
      const last14 = list.filter((r) => inWindow(r.createdAt, now, 0, 14)).length;
      const prior14 = list.filter((r) => inWindow(r.createdAt, now, 14, 28)).length;
      return {
        action,
        total: list.length,
        share: rows.length ? Math.round((list.length / rows.length) * 100) : 0,
        last14,
        prior14,
        direction: trendDirection(last14, prior14),
        admins: new Set(list.map((r) => r.adminId).filter(Boolean)).size,
        targetKinds: new Set(list.map((r) => r.targetType).filter(Boolean)).size,
      };
    })
    .sort((a, b) => b.total - a.total || a.action.localeCompare(b.action));
  return {
    total: rows.length,
    actions: ranked.length,
    last14: rows.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
    topShare: ranked[0]?.share ?? 0,
    rising: ranked.filter((r) => r.direction === 'up' || r.direction === 'new').length,
    ranked: ranked.slice(0, 8),
  };
}

/** 6. Monthly operations summary: this 30d vs prior 30d per
 *  source. A source that cannot be read stays null. */
export function summarizeB103MonthlyOps(input: {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
}, now = new Date()) {
  const month = <T extends { createdAt: string }>(rows: T[] | null) => (
    rows === null ? null : {
      thisMonth: rows.filter((r) => inWindow(r.createdAt, now, 0, 30)).length,
      priorMonth: rows.filter((r) => inWindow(r.createdAt, now, 30, 60)).length,
    });
  const errors = month(input.errors);
  const reports = month(input.reports);
  const sanctions = month(input.sanctions);
  const audit = month(input.audit);
  const blocks = month(input.blocks);
  const revokedThisMonth = input.sanctions === null ? null
    : input.sanctions.filter(
      (r) => r.revokedAt && inWindow(r.revokedAt, now, 0, 30)).length;
  const openReports = input.reports === null ? null : input.reports.filter(
    (r) => r.status === 'open' || r.status === 'reviewing').length;
  const activeSanctions = input.sanctions === null ? null
    : input.sanctions.filter((r) => !r.revokedAt && (!r.suspendedUntil
      || new Date(r.suspendedUntil).getTime() > now.getTime())).length;
  const attention = [
    (errors?.thisMonth ?? 0) > (errors?.priorMonth ?? 0),
    (openReports ?? 0) > 0,
    (reports?.thisMonth ?? 0) > (reports?.priorMonth ?? 0),
    (blocks?.thisMonth ?? 0) > (blocks?.priorMonth ?? 0),
  ].filter(Boolean).length;
  return {
    errors, reports, sanctions, audit, blocks,
    revokedThisMonth, openReports, activeSanctions, attention,
    readableSources: [errors, reports, sanctions, audit, blocks]
      .filter((source) => source !== null).length,
  };
}

export type Batch103AdminMetrics = {
  b103ErrVerTotal: number | null;
  b103ErrVerKinds: number | null;
  b103ErrVerTopShare: number | null;
  b103BlockTrend14d: number | null;
  b103BlockTrendPrior14d: number | null;
  b103BlockTrendMutual: number | null;
  b103TargetTrend14d: number | null;
  b103TargetTrendPrior14d: number | null;
  b103TargetTrendKinds: number | null;
  b103DurationTotal: number | null;
  b103DurationPermanent: number | null;
  b103DurationMedianDays: number | null;
  b103AuditActionTotal: number | null;
  b103AuditActionKinds: number | null;
  b103AuditActionTopShare: number | null;
  b103MonthlyErrors: number | null;
  b103MonthlyReports: number | null;
  b103MonthlyAttention: number | null;
};

export const BATCH103_ADMIN_UNAVAILABLE: Batch103AdminMetrics = {
  b103ErrVerTotal: null, b103ErrVerKinds: null, b103ErrVerTopShare: null,
  b103BlockTrend14d: null, b103BlockTrendPrior14d: null,
  b103BlockTrendMutual: null, b103TargetTrend14d: null,
  b103TargetTrendPrior14d: null, b103TargetTrendKinds: null,
  b103DurationTotal: null, b103DurationPermanent: null,
  b103DurationMedianDays: null, b103AuditActionTotal: null,
  b103AuditActionKinds: null, b103AuditActionTopShare: null,
  b103MonthlyErrors: null, b103MonthlyReports: null,
  b103MonthlyAttention: null,
};

export function summarizeBatch103AdminMetrics(input: {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
}, now = new Date()): Batch103AdminMetrics {
  const versions = summarizeB103ErrorVersions(input.errors, now);
  const blocks = summarizeB103BlockTrend(input.blocks, now);
  const targets = summarizeB103TargetTrend(input.reports, now);
  const durations = summarizeB103SanctionDurations(input.sanctions, now);
  const actions = summarizeB103AuditActions(input.audit, now);
  const monthly = summarizeB103MonthlyOps(input, now);
  return {
    b103ErrVerTotal: versions?.total ?? null,
    b103ErrVerKinds: versions?.versions ?? null,
    b103ErrVerTopShare: versions?.topShare ?? null,
    b103BlockTrend14d: blocks?.last14 ?? null,
    b103BlockTrendPrior14d: blocks?.prior14 ?? null,
    b103BlockTrendMutual: blocks?.mutualPairs ?? null,
    b103TargetTrend14d: targets?.last14 ?? null,
    b103TargetTrendPrior14d: targets?.prior14 ?? null,
    b103TargetTrendKinds: targets?.kinds ?? null,
    b103DurationTotal: durations?.total ?? null,
    b103DurationPermanent: durations?.permanent ?? null,
    b103DurationMedianDays: durations?.medianDays ?? null,
    b103AuditActionTotal: actions?.total ?? null,
    b103AuditActionKinds: actions?.actions ?? null,
    b103AuditActionTopShare: actions?.topShare ?? null,
    b103MonthlyErrors: monthly.errors?.thisMonth ?? null,
    b103MonthlyReports: monthly.reports?.thisMonth ?? null,
    b103MonthlyAttention: monthly.readableSources ? monthly.attention : null,
  };
}
