/**
 * Batch unit 109: admin new error routes, block age spread, old
 * open report queue, sanction expiry trend, audit rows without a
 * target and an ops signal trend. No migration: reuses batch
 * 99/101 rows. Anything unreadable stays null ("preparing"),
 * never a fake zero. Ids are shortened or never shown; reason
 * bodies are never shown.
 */
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import type { B101BlockRow } from './batch101Tools';
import { maskId, maskRoute } from './batch102Tools';

const DAY_MS = 86_400_000;
function ageDays(createdAt: string, now: Date) {
  return (now.getTime() - new Date(createdAt).getTime()) / DAY_MS;
}
function inWindow(createdAt: string, now: Date, from: number, to: number) {
  const age = ageDays(createdAt, now);
  return Number.isFinite(age) && age >= from && age < to;
}
const share = (part: number, total: number) =>
  (total ? Math.round((part / total) * 100) : 0);

/** 1. New error routes: routes whose first loaded row is within
 *  14d. "New" is relative to the loaded rows, stated in the UI. */
export function summarizeB109NewErrorRoutes(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byRoute = new Map<string, {
    firstAge: number; recent: number; server: number; total: number;
  }>();
  for (const row of rows) {
    const route = maskRoute(row.route || '/');
    const age = ageDays(row.createdAt, now);
    const entry = byRoute.get(route)
      ?? { firstAge: -Infinity, recent: 0, server: 0, total: 0 };
    entry.total += 1;
    if (Number.isFinite(age)) entry.firstAge = Math.max(entry.firstAge, age);
    if (inWindow(row.createdAt, now, 0, 14)) {
      entry.recent += 1;
      if (row.kind === 'server') entry.server += 1;
    }
    byRoute.set(route, entry);
  }
  const fresh = [...byRoute.entries()]
    .filter(([, v]) => v.firstAge >= 0 && v.firstAge < 14);
  const freshErrors = fresh.reduce((sum, [, v]) => sum + v.recent, 0);
  const recent = rows.filter((r) => inWindow(r.createdAt, now, 0, 14)).length;
  return {
    total: rows.length, routes: byRoute.size, recent,
    freshRoutes: fresh.length, freshErrors,
    freshShare: share(freshErrors, recent),
    freshServer: fresh.reduce((sum, [, v]) => sum + v.server, 0),
    ranked: fresh
      .map(([route, v]) => ({
        route, recent: v.recent, server: v.server,
        firstDays: Math.floor(v.firstAge),
      }))
      .sort((a, b) => b.recent - a.recent || a.route.localeCompare(b.route))
      .slice(0, 8),
  };
}

/** 2. Block age spread over readable rows only. Only the member
 *  who blocked can lift a block; admins cannot. */
export function summarizeB109BlockAgeSpread(
  rows: B101BlockRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const valid = rows.filter((r) => r.blockerId && r.blockedId
    && r.blockerId !== r.blockedId
    && Number.isFinite(ageDays(r.createdAt, now))
    && ageDays(r.createdAt, now) >= 0);
  const ages = valid.map((r) => ageDays(r.createdAt, now))
    .sort((a, b) => a - b);
  const bucket = (from: number, to: number) =>
    valid.filter((r) => inWindow(r.createdAt, now, from, to)).length;
  return {
    total: valid.length,
    week: bucket(0, 7),
    month: bucket(7, 30),
    quarter: bucket(30, 90),
    half: bucket(90, 180),
    year: bucket(180, 365),
    older: valid.filter((r) => ageDays(r.createdAt, now) >= 365).length,
    recentShare: share(bucket(0, 30), valid.length),
    medianDays: ages.length ? Math.floor(ages[Math.floor(ages.length / 2)]) : 0,
    oldestDays: ages.length ? Math.floor(ages[ages.length - 1]) : 0,
  };
}

/** 3. Old open report queue: open/reviewing aged 7d+, oldest
 *  first. Target ids are shortened; reasons are categories. */
export function summarizeB109OldOpenQueue(
  rows: B99ReportRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const open = rows.filter(
    (r) => r.status === 'open' || r.status === 'reviewing');
  const old = open
    .filter((r) => ageDays(r.createdAt, now) >= 7)
    .sort((a, b) => ageDays(b.createdAt, now) - ageDays(a.createdAt, now));
  return {
    total: rows.length, open: open.length, old: old.length,
    oldShare: share(old.length, open.length),
    bucket7: old.filter((r) => inWindow(r.createdAt, now, 7, 14)).length,
    bucket14: old.filter((r) => inWindow(r.createdAt, now, 14, 30)).length,
    bucket30: old.filter((r) => ageDays(r.createdAt, now) >= 30).length,
    oldestDays: old.length
      ? Math.floor(ageDays(old[0].createdAt, now)) : 0,
    reviewing: old.filter((r) => r.status === 'reviewing').length,
    ranked: old.slice(0, 8).map((r) => ({
      id: maskId(r.targetId || r.id),
      kind: (r.targetType || 'unknown').slice(0, 40),
      reason: (r.reason || 'unknown').slice(0, 40),
      days: Math.floor(ageDays(r.createdAt, now)),
    })),
  };
}

/** 4. Sanction expiry trend: upcoming expiries vs recent ones. */
export function summarizeB109SanctionExpiryTrend(
  rows: B99SanctionRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const untilDays = (r: B99SanctionRow) => (r.suspendedUntil
    ? (new Date(r.suspendedUntil).getTime() - now.getTime()) / DAY_MS
    : null);
  const live = rows.filter((r) => !r.revokedAt);
  const active = live.filter((r) => {
    const d = untilDays(r);
    return d === null || d > 0;
  });
  const within = (from: number, to: number) => live.filter((r) => {
    const d = untilDays(r);
    return d !== null && Number.isFinite(d) && d > from && d <= to;
  }).length;
  const expiredWithin = (days: number) => live.filter((r) => {
    const d = untilDays(r);
    return d !== null && Number.isFinite(d) && d <= 0 && d > -days;
  }).length;
  return {
    total: rows.length, active: active.length,
    permanent: active.filter((r) => untilDays(r) === null).length,
    next24h: within(0, 1),
    next7d: within(0, 7),
    next30d: within(0, 30),
    expired7d: expiredWithin(7),
    expired30d: expiredWithin(30),
    expiredOpen: live.filter((r) => {
      const d = untilDays(r);
      return d !== null && Number.isFinite(d) && d <= 0;
    }).length,
  };
}

/** 5. Audit rows without a target: share, trend, action groups. */
export function summarizeB109AuditNoTarget(
  rows: B99AuditRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const noTarget = rows.filter((r) => !r.targetId);
  const byGroup = new Map<string, number>();
  for (const row of noTarget) {
    const group = (row.action || 'unknown').split('.')[0].slice(0, 40);
    byGroup.set(group, (byGroup.get(group) ?? 0) + 1);
  }
  return {
    total: rows.length, noTarget: noTarget.length,
    share: share(noTarget.length, rows.length),
    recent: noTarget.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
    prior: noTarget.filter((r) => inWindow(r.createdAt, now, 14, 28)).length,
    admins: new Set(noTarget.map((r) => r.adminId).filter(Boolean)).size,
    groups: byGroup.size,
    ranked: [...byGroup.entries()]
      .map(([group, count]) => ({ group, count }))
      .sort((a, b) => b.count - a.count || a.group.localeCompare(b.group))
      .slice(0, 8),
  };
}

export type B109OpsInput = {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
};

/** 6. Ops signal trend: 14d vs prior 14d per signal; a signal
 *  whose table cannot be read stays null, never a fake zero. */
export function summarizeB109OpsSignalTrend(
  input: B109OpsInput, now = new Date(),
) {
  const trend = (
    rows: { createdAt: string }[] | null,
  ) => (rows === null ? null : {
    recent: rows.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
    prior: rows.filter((r) => inWindow(r.createdAt, now, 14, 28)).length,
  });
  const parts: [string, { recent: number; prior: number } | null][] = [
    ['errors', trend(input.errors)],
    ['reports', trend(input.reports)],
    ['sanctions', trend(input.sanctions)],
    ['audit', trend(input.audit)],
    ['blocks', trend(input.blocks)],
  ];
  const signals = parts.map(([key, value]) => ({
    key,
    recent: value?.recent ?? null,
    prior: value?.prior ?? null,
    delta: value === null ? null : value.recent - value.prior,
    rising: value !== null && value.recent > value.prior,
  }));
  const known = signals.filter((s) => s.recent !== null);
  return {
    signals,
    known: known.length,
    unknown: signals.length - known.length,
    rising: known.filter((s) => s.rising).length,
  };
}

export type Batch109AdminMetrics = {
  b109ErrFreshRoutes: number | null;
  b109ErrFreshErrors: number | null;
  b109ErrFreshShare: number | null;
  b109BlockAgeRecentShare: number | null;
  b109BlockAgeMedianDays: number | null;
  b109BlockAgeOlder: number | null;
  b109RepOldQueue: number | null;
  b109RepOldQueue30: number | null;
  b109RepOldestOpenDays: number | null;
  b109SanExpiry7d: number | null;
  b109SanExpiry30d: number | null;
  b109SanExpired7d: number | null;
  b109AudNoTarget: number | null;
  b109AudNoTargetShare: number | null;
  b109AudNoTargetRecent: number | null;
  b109OpsRising: number | null;
  b109OpsUnknown: number | null;
  b109OpsKnown: number | null;
};

export function summarizeBatch109AdminMetrics(
  input: B109OpsInput, now = new Date(),
): Batch109AdminMetrics {
  const fresh = summarizeB109NewErrorRoutes(input.errors, now);
  const age = summarizeB109BlockAgeSpread(input.blocks, now);
  const queue = summarizeB109OldOpenQueue(input.reports, now);
  const expiry = summarizeB109SanctionExpiryTrend(input.sanctions, now);
  const noTarget = summarizeB109AuditNoTarget(input.audit, now);
  const ops = summarizeB109OpsSignalTrend(input, now);
  const anyKnown = ops.known > 0;
  return {
    b109ErrFreshRoutes: fresh?.freshRoutes ?? null,
    b109ErrFreshErrors: fresh?.freshErrors ?? null,
    b109ErrFreshShare: fresh?.freshShare ?? null,
    b109BlockAgeRecentShare: age?.recentShare ?? null,
    b109BlockAgeMedianDays: age?.medianDays ?? null,
    b109BlockAgeOlder: age?.older ?? null,
    b109RepOldQueue: queue?.old ?? null,
    b109RepOldQueue30: queue?.bucket30 ?? null,
    b109RepOldestOpenDays: queue?.oldestDays ?? null,
    b109SanExpiry7d: expiry?.next7d ?? null,
    b109SanExpiry30d: expiry?.next30d ?? null,
    b109SanExpired7d: expiry?.expired7d ?? null,
    b109AudNoTarget: noTarget?.noTarget ?? null,
    b109AudNoTargetShare: noTarget?.share ?? null,
    b109AudNoTargetRecent: noTarget?.recent ?? null,
    b109OpsRising: anyKnown ? ops.rising : null,
    b109OpsUnknown: anyKnown ? ops.unknown : null,
    b109OpsKnown: anyKnown ? ops.known : null,
  };
}
