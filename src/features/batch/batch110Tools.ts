/**
 * Batch unit 110 (12 units in one PR): launch docs/panel refresh to
 * PR #193 plus admin gone/recurring error routes, block median trend,
 * new blocks, reviewing/dismissed reports, sanction revocation trend,
 * audit admin ranking trend and ops signal ranking/change. No
 * migration: reuses batch 99/101 rows. Anything unreadable stays
 * null ("preparing"), never a fake zero. Ids are shortened or never
 * shown; sanction reason bodies are never shown.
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
const median = (values: number[]) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return Math.floor(sorted[Math.floor(sorted.length / 2)]);
};
function topMap(map: Map<string, number>, limit = 8) {
  return [...map.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, limit);
}
function routeWindows(rows: B99ErrorRow[], now: Date) {
  const byRoute = new Map<string, {
    recent: number; prior: number; server: number; lastAge: number;
  }>();
  for (const row of rows) {
    const route = maskRoute(row.route || '/');
    const entry = byRoute.get(route)
      ?? { recent: 0, prior: 0, server: 0, lastAge: Infinity };
    const age = ageDays(row.createdAt, now);
    if (Number.isFinite(age) && age >= 0) {
      entry.lastAge = Math.min(entry.lastAge, age);
    }
    if (inWindow(row.createdAt, now, 0, 14)) {
      entry.recent += 1;
      if (row.kind === 'server') entry.server += 1;
    }
    if (inWindow(row.createdAt, now, 14, 28)) entry.prior += 1;
    byRoute.set(route, entry);
  }
  return byRoute;
}

/** 3. Gone error routes: seen in prior 14d, absent in recent 14d. */
export function summarizeB110GoneErrorRoutes(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byRoute = routeWindows(rows, now);
  const gone = [...byRoute.entries()]
    .filter(([, v]) => v.prior > 0 && v.recent === 0);
  const prior = rows.filter((r) => inWindow(r.createdAt, now, 14, 28)).length;
  const gonePrior = gone.reduce((sum, [, v]) => sum + v.prior, 0);
  return {
    total: rows.length, routes: byRoute.size, prior,
    goneRoutes: gone.length, gonePrior,
    goneShare: share(gonePrior, prior),
    ranked: gone
      .map(([route, v]) => ({
        route, prior: v.prior,
        lastDays: Number.isFinite(v.lastAge) ? Math.floor(v.lastAge) : 0,
      }))
      .sort((a, b) => b.prior - a.prior || a.route.localeCompare(b.route))
      .slice(0, 8),
  };
}

function validBlocks(rows: B101BlockRow[], now: Date) {
  return rows.filter((r) => r.blockerId && r.blockedId
    && r.blockerId !== r.blockedId
    && Number.isFinite(ageDays(r.createdAt, now))
    && ageDays(r.createdAt, now) >= 0);
}

/** 4. Block median trend: median age of recent vs older blocks.
 *  Only the member who blocked can lift a block; admins cannot. */
export function summarizeB110BlockMedianTrend(
  rows: B101BlockRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const valid = validBlocks(rows, now);
  const recent = valid.filter((r) => inWindow(r.createdAt, now, 0, 30));
  const older = valid.filter((r) => ageDays(r.createdAt, now) >= 30);
  return {
    total: valid.length,
    recent: recent.length, older: older.length,
    medianDays: median(valid.map((r) => ageDays(r.createdAt, now))),
    recentMedianDays: median(recent.map((r) => ageDays(r.createdAt, now))),
    olderMedianDays: median(older.map((r) => ageDays(r.createdAt, now))),
    recentShare: share(recent.length, valid.length),
  };
}

/** 5. Reviewing reports: share, age buckets, top reasons. */
export function summarizeB110ReviewingReports(
  rows: B99ReportRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const reviewing = rows.filter((r) => r.status === 'reviewing');
  const reasons = new Map<string, number>();
  for (const row of reviewing) {
    const reason = (row.reason || 'unknown').slice(0, 40);
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  }
  const ages = reviewing.map((r) => ageDays(r.createdAt, now))
    .filter((a) => Number.isFinite(a) && a >= 0);
  return {
    total: rows.length, reviewing: reviewing.length,
    reviewingShare: share(reviewing.length, rows.length),
    week: reviewing.filter((r) => inWindow(r.createdAt, now, 0, 7)).length,
    old7: reviewing.filter((r) => ageDays(r.createdAt, now) >= 7).length,
    old30: reviewing.filter((r) => ageDays(r.createdAt, now) >= 30).length,
    medianDays: median(ages),
    oldestDays: ages.length ? Math.floor(Math.max(...ages)) : 0,
    ranked: topMap(reasons),
  };
}

export type B110OpsInput = {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
};

function signalTrends(input: B110OpsInput, now: Date) {
  const trend = (rows: { createdAt: string }[] | null) => (rows === null
    ? null
    : {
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
  return parts.map(([key, value]) => ({
    key,
    recent: value?.recent ?? null,
    prior: value?.prior ?? null,
    delta: value === null ? null : value.recent - value.prior,
  }));
}

/** 6. Ops signal ranking by recent 14d volume; unknown stays null. */
export function summarizeB110OpsSignalRanking(
  input: B110OpsInput, now = new Date(),
) {
  const signals = signalTrends(input, now);
  const known = signals.filter((s) => s.recent !== null);
  const ranked = [...known]
    .sort((a, b) => (b.recent ?? 0) - (a.recent ?? 0)
      || a.key.localeCompare(b.key));
  return {
    signals, ranked,
    known: known.length,
    unknown: signals.length - known.length,
    topKey: ranked[0]?.key ?? null,
    topRecent: ranked[0]?.recent ?? null,
    totalRecent: known.reduce((sum, s) => sum + (s.recent ?? 0), 0),
  };
}

/** 7. Recurring error routes: present in both 14d windows. */
export function summarizeB110RecurringErrorRoutes(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byRoute = routeWindows(rows, now);
  const recurring = [...byRoute.entries()]
    .filter(([, v]) => v.recent > 0 && v.prior > 0);
  const recent = rows.filter((r) => inWindow(r.createdAt, now, 0, 14)).length;
  const recurringRecent = recurring.reduce((sum, [, v]) => sum + v.recent, 0);
  return {
    total: rows.length, routes: byRoute.size, recent,
    recurringRoutes: recurring.length, recurringRecent,
    recurringShare: share(recurringRecent, recent),
    recurringServer: recurring.reduce((sum, [, v]) => sum + v.server, 0),
    ranked: recurring
      .map(([route, v]) => ({
        route, recent: v.recent, prior: v.prior, server: v.server,
      }))
      .sort((a, b) => b.recent - a.recent || a.route.localeCompare(b.route))
      .slice(0, 8),
  };
}

/** 8. New blocks in the last 7/14/30d over readable rows only. */
export function summarizeB110NewBlocks(
  rows: B101BlockRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const valid = validBlocks(rows, now);
  const fresh = valid.filter((r) => inWindow(r.createdAt, now, 0, 14));
  const pairs = new Set(valid.map((r) => `${r.blockerId}->${r.blockedId}`));
  const mutualNew = fresh.filter(
    (r) => pairs.has(`${r.blockedId}->${r.blockerId}`)).length;
  return {
    total: valid.length,
    new7: valid.filter((r) => inWindow(r.createdAt, now, 0, 7)).length,
    new14: fresh.length,
    new30: valid.filter((r) => inWindow(r.createdAt, now, 0, 30)).length,
    prior14: valid.filter((r) => inWindow(r.createdAt, now, 14, 28)).length,
    blockers: new Set(fresh.map((r) => r.blockerId)).size,
    blocked: new Set(fresh.map((r) => r.blockedId)).size,
    mutualNew,
    ranked: fresh.slice(0, 8).map((r) => ({
      id: maskId(r.blockedId),
      days: Math.floor(ageDays(r.createdAt, now)),
    })),
  };
}

/** 9. Dismissed reports: share of closed, trend, top reasons. */
export function summarizeB110DismissedReports(
  rows: B99ReportRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const dismissed = rows.filter((r) => r.status === 'dismissed');
  const closed = rows.filter(
    (r) => r.status === 'resolved' || r.status === 'dismissed');
  const reasons = new Map<string, number>();
  for (const row of dismissed) {
    const reason = (row.reason || 'unknown').slice(0, 40);
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  }
  return {
    total: rows.length, dismissed: dismissed.length, closed: closed.length,
    dismissedShare: share(dismissed.length, closed.length),
    recent: dismissed.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
    prior: dismissed.filter((r) => inWindow(r.createdAt, now, 14, 28)).length,
    ranked: topMap(reasons),
  };
}

/** 10. Sanction revocation trend. Reason bodies are never shown;
 *  revokedAt is the lift time, createdAt only bounds the window. */
export function summarizeB110SanctionRevocationTrend(
  rows: B99SanctionRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const revoked = rows.filter((r) => r.revokedAt);
  const revokedAge = (r: B99SanctionRow) => ageDays(r.revokedAt!, now);
  const durations = revoked
    .map((r) => (new Date(r.revokedAt!).getTime()
      - new Date(r.createdAt).getTime()) / DAY_MS)
    .filter((d) => Number.isFinite(d) && d >= 0);
  return {
    total: rows.length, revoked: revoked.length,
    revokedShare: share(revoked.length, rows.length),
    recent: revoked.filter((r) => revokedAge(r) >= 0 && revokedAge(r) < 14).length,
    prior: revoked.filter((r) => revokedAge(r) >= 14 && revokedAge(r) < 28).length,
    medianDays: median(durations),
    members: new Set(revoked.map((r) => r.userId).filter(Boolean)).size,
  };
}

/** 11. Audit admin ranking trend: per-admin 14d vs prior 14d.
 *  Admin ids are shortened, never shown in full. */
export function summarizeB110AuditAdminRankingTrend(
  rows: B99AuditRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byAdmin = new Map<string, { recent: number; prior: number; total: number }>();
  for (const row of rows) {
    if (!row.adminId) continue;
    const entry = byAdmin.get(row.adminId)
      ?? { recent: 0, prior: 0, total: 0 };
    entry.total += 1;
    if (inWindow(row.createdAt, now, 0, 14)) entry.recent += 1;
    if (inWindow(row.createdAt, now, 14, 28)) entry.prior += 1;
    byAdmin.set(row.adminId, entry);
  }
  const ranked = [...byAdmin.entries()]
    .map(([adminId, v]) => ({
      id: maskId(adminId), recent: v.recent, prior: v.prior,
      total: v.total, delta: v.recent - v.prior,
    }))
    .sort((a, b) => b.recent - a.recent || b.total - a.total
      || a.id.localeCompare(b.id))
    .slice(0, 8);
  return {
    total: rows.length, admins: byAdmin.size,
    activeAdmins: [...byAdmin.values()].filter((v) => v.recent > 0).length,
    risingAdmins: [...byAdmin.values()]
      .filter((v) => v.recent > v.prior).length,
    topRecent: ranked[0]?.recent ?? 0,
    ranked,
  };
}

/** 12. Ops signal change summary: biggest rise/fall across signals;
 *  unknown signals are never counted as zero change. */
export function summarizeB110OpsSignalChange(
  input: B110OpsInput, now = new Date(),
) {
  const signals = signalTrends(input, now);
  const known = signals.filter((s) => s.delta !== null);
  const byDelta = [...known].sort(
    (a, b) => (b.delta ?? 0) - (a.delta ?? 0) || a.key.localeCompare(b.key));
  return {
    signals,
    known: known.length,
    unknown: signals.length - known.length,
    rising: known.filter((s) => (s.delta ?? 0) > 0).length,
    falling: known.filter((s) => (s.delta ?? 0) < 0).length,
    flat: known.filter((s) => s.delta === 0).length,
    biggestRiseKey: byDelta[0]?.key ?? null,
    biggestRise: byDelta[0]?.delta ?? null,
    biggestFallKey: byDelta[byDelta.length - 1]?.key ?? null,
    biggestFall: byDelta[byDelta.length - 1]?.delta ?? null,
    netDelta: known.reduce((sum, s) => sum + (s.delta ?? 0), 0),
  };
}

export type Batch110AdminMetrics = {
  b110ErrGoneRoutes: number | null;
  b110ErrGonePrior: number | null;
  b110ErrGoneShare: number | null;
  b110BlockMedianDays: number | null;
  b110BlockRecentMedianDays: number | null;
  b110BlockRecentShare: number | null;
  b110RepReviewing: number | null;
  b110RepReviewingOld7: number | null;
  b110RepReviewingShare: number | null;
  b110OpsTopRecent: number | null;
  b110OpsTotalRecent: number | null;
  b110OpsRankUnknown: number | null;
  b110ErrRecurringRoutes: number | null;
  b110ErrRecurringRecent: number | null;
  b110ErrRecurringShare: number | null;
  b110BlockNew7: number | null;
  b110BlockNew14: number | null;
  b110BlockNewMutual: number | null;
  b110RepDismissed: number | null;
  b110RepDismissedShare: number | null;
  b110RepDismissedRecent: number | null;
  b110SanRevoked: number | null;
  b110SanRevokedShare: number | null;
  b110SanRevokedRecent: number | null;
  b110AudAdmins: number | null;
  b110AudActiveAdmins: number | null;
  b110AudRisingAdmins: number | null;
  b110OpsRising: number | null;
  b110OpsFalling: number | null;
  b110OpsNetDelta: number | null;
};

export function summarizeBatch110AdminMetrics(
  input: B110OpsInput, now = new Date(),
): Batch110AdminMetrics {
  const gone = summarizeB110GoneErrorRoutes(input.errors, now);
  const blockMedian = summarizeB110BlockMedianTrend(input.blocks, now);
  const reviewing = summarizeB110ReviewingReports(input.reports, now);
  const ranking = summarizeB110OpsSignalRanking(input, now);
  const recurring = summarizeB110RecurringErrorRoutes(input.errors, now);
  const newBlocks = summarizeB110NewBlocks(input.blocks, now);
  const dismissed = summarizeB110DismissedReports(input.reports, now);
  const revoked = summarizeB110SanctionRevocationTrend(input.sanctions, now);
  const auditAdmins = summarizeB110AuditAdminRankingTrend(input.audit, now);
  const change = summarizeB110OpsSignalChange(input, now);
  const anyKnown = ranking.known > 0;
  return {
    b110ErrGoneRoutes: gone?.goneRoutes ?? null,
    b110ErrGonePrior: gone?.gonePrior ?? null,
    b110ErrGoneShare: gone?.goneShare ?? null,
    b110BlockMedianDays: blockMedian?.medianDays ?? null,
    b110BlockRecentMedianDays: blockMedian?.recentMedianDays ?? null,
    b110BlockRecentShare: blockMedian?.recentShare ?? null,
    b110RepReviewing: reviewing?.reviewing ?? null,
    b110RepReviewingOld7: reviewing?.old7 ?? null,
    b110RepReviewingShare: reviewing?.reviewingShare ?? null,
    b110OpsTopRecent: anyKnown ? ranking.topRecent : null,
    b110OpsTotalRecent: anyKnown ? ranking.totalRecent : null,
    b110OpsRankUnknown: anyKnown ? ranking.unknown : null,
    b110ErrRecurringRoutes: recurring?.recurringRoutes ?? null,
    b110ErrRecurringRecent: recurring?.recurringRecent ?? null,
    b110ErrRecurringShare: recurring?.recurringShare ?? null,
    b110BlockNew7: newBlocks?.new7 ?? null,
    b110BlockNew14: newBlocks?.new14 ?? null,
    b110BlockNewMutual: newBlocks?.mutualNew ?? null,
    b110RepDismissed: dismissed?.dismissed ?? null,
    b110RepDismissedShare: dismissed?.dismissedShare ?? null,
    b110RepDismissedRecent: dismissed?.recent ?? null,
    b110SanRevoked: revoked?.revoked ?? null,
    b110SanRevokedShare: revoked?.revokedShare ?? null,
    b110SanRevokedRecent: revoked?.recent ?? null,
    b110AudAdmins: auditAdmins?.admins ?? null,
    b110AudActiveAdmins: auditAdmins?.activeAdmins ?? null,
    b110AudRisingAdmins: auditAdmins?.risingAdmins ?? null,
    b110OpsRising: anyKnown ? change.rising : null,
    b110OpsFalling: anyKnown ? change.falling : null,
    b110OpsNetDelta: anyKnown ? change.netDelta : null,
  };
}
