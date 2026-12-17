/**
 * Batch unit 111 (12 units in one PR): admin concentration panels
 * for error routes/kinds, blocked/mutual members, report reasons,
 * audit actions/targets and ops signals, plus resolved reports,
 * active sanction members and sanction duration buckets. No
 * migration: reuses batch 99/101 rows. Anything unreadable stays
 * null ("preparing"), never a fake zero. Member/admin ids are
 * shortened; sanction reason bodies are never shown.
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

/** Concentration of a key distribution: top-1 and top-3 share. */
function concentration(keys: string[], mask: (key: string) => string) {
  const counts = new Map<string, number>();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  const ranked = [...counts.entries()]
    .map(([key, count]) => ({ key: mask(key), count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
  const total = keys.length;
  const top = ranked[0] ?? null;
  const top3 = ranked.slice(0, 3).reduce((sum, r) => sum + r.count, 0);
  return {
    total, groups: counts.size,
    topKey: top?.key ?? null, topCount: top?.count ?? 0,
    topShare: share(top?.count ?? 0, total),
    top3Share: share(top3, total),
    ranked: ranked.slice(0, 8),
  };
}
const identity = (key: string) => key;

function validBlocks(rows: B101BlockRow[], now: Date) {
  return rows.filter((r) => r.blockerId && r.blockedId
    && r.blockerId !== r.blockedId
    && Number.isFinite(ageDays(r.createdAt, now))
    && ageDays(r.createdAt, now) >= 0);
}

/** 1. Error route concentration: how much of all errors sit on
 *  the top route / top 3 routes. Routes lose query strings and
 *  id-like segments are folded. */
export function summarizeB111ErrorRouteConcentration(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const base = concentration(rows.map((r) => maskRoute(r.route || '/')), identity);
  return {
    ...base,
    server: rows.filter((r) => r.kind === 'server').length,
    recent: rows.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
  };
}

/** 2. Blocked member concentration over readable block rows only.
 *  Only the member who blocked can lift a block. */
export function summarizeB111BlockedMemberConcentration(
  rows: B101BlockRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const valid = validBlocks(rows, now);
  const base = concentration(valid.map((r) => r.blockedId), maskId);
  return {
    ...base,
    blockers: new Set(valid.map((r) => r.blockerId)).size,
    repeat3: base.ranked.filter((r) => r.count >= 3).length,
  };
}

/** 3. Resolved reports: share of closed, trend, top reasons. */
export function summarizeB111ResolvedReports(
  rows: B99ReportRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const resolved = rows.filter((r) => r.status === 'resolved');
  const closed = rows.filter(
    (r) => r.status === 'resolved' || r.status === 'dismissed');
  const base = concentration(
    resolved.map((r) => (r.reason || 'unknown').slice(0, 40)), identity);
  return {
    total: rows.length, resolved: resolved.length, closed: closed.length,
    resolvedShare: share(resolved.length, closed.length),
    recent: resolved.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
    prior: resolved.filter((r) => inWindow(r.createdAt, now, 14, 28)).length,
    topKey: base.topKey, topShare: base.topShare, ranked: base.ranked,
  };
}

/** 4. Active sanction members: not revoked and not yet expired.
 *  Reason bodies are never shown; member ids are shortened. */
export function summarizeB111ActiveSanctionMembers(
  rows: B99SanctionRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const active = rows.filter((r) => !r.revokedAt
    && (!r.suspendedUntil
      || new Date(r.suspendedUntil).getTime() > now.getTime()));
  const base = concentration(
    active.map((r) => r.userId).filter(Boolean), maskId);
  return {
    total: rows.length, active: active.length, members: base.groups,
    repeatMembers: base.ranked.filter((r) => r.count >= 2).length,
    permanent: active.filter((r) => !r.suspendedUntil).length,
    expiring7: active.filter((r) => r.suspendedUntil
      && ageDays(r.suspendedUntil, now) >= -7
      && ageDays(r.suspendedUntil, now) < 0).length,
    topKey: base.topKey, topCount: base.topCount,
    topShare: base.topShare, ranked: base.ranked,
  };
}

/** 5. Audit action concentration. Audit rows are best-effort. */
export function summarizeB111AuditActionConcentration(
  rows: B99AuditRow[] | null,
) {
  if (rows === null) return null;
  const base = concentration(
    rows.map((r) => (r.action || 'unknown').slice(0, 40)), identity);
  return {
    ...base,
    admins: new Set(rows.map((r) => r.adminId).filter(Boolean)).size,
  };
}

export type B111OpsInput = {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
};

function signalVolumes(input: B111OpsInput, now: Date) {
  const volume = (rows: { createdAt: string }[] | null) => (rows === null
    ? null
    : rows.filter((r) => inWindow(r.createdAt, now, 0, 14)).length);
  const parts: [string, number | null][] = [
    ['errors', volume(input.errors)],
    ['reports', volume(input.reports)],
    ['sanctions', volume(input.sanctions)],
    ['audit', volume(input.audit)],
    ['blocks', volume(input.blocks)],
  ];
  return parts.map(([key, recent]) => ({ key, recent }));
}

/** 6. Ops signal concentration: share of recent-14d volume held by
 *  the top signal / top 3 signals. Unknown stays null. */
export function summarizeB111OpsSignalConcentration(
  input: B111OpsInput, now = new Date(),
) {
  const signals = signalVolumes(input, now);
  const known = signals.filter((s) => s.recent !== null);
  const totalRecent = known.reduce((sum, s) => sum + (s.recent ?? 0), 0);
  const ranked = [...known]
    .sort((a, b) => (b.recent ?? 0) - (a.recent ?? 0)
      || a.key.localeCompare(b.key))
    .map((s) => ({ ...s, share: share(s.recent ?? 0, totalRecent) }));
  return {
    signals, ranked, totalRecent,
    known: known.length, unknown: signals.length - known.length,
    topKey: ranked[0]?.key ?? null,
    topShare: ranked[0]?.share ?? null,
    top3Share: known.length
      ? share(ranked.slice(0, 3)
        .reduce((sum, s) => sum + (s.recent ?? 0), 0), totalRecent)
      : null,
  };
}

/** 7. Error kind concentration (server/client/other kinds). */
export function summarizeB111ErrorKindConcentration(
  rows: B99ErrorRow[] | null,
) {
  if (rows === null) return null;
  return concentration(
    rows.map((r) => (r.kind || 'unknown').slice(0, 40)), identity);
}

/** 8. Mutual block concentration: share of readable block rows
 *  that belong to a mutual pair, and the most involved member. */
export function summarizeB111MutualBlockConcentration(
  rows: B101BlockRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const valid = validBlocks(rows, now);
  const pairs = new Set(valid.map((r) => `${r.blockerId}->${r.blockedId}`));
  const mutual = valid.filter(
    (r) => pairs.has(`${r.blockedId}->${r.blockerId}`));
  const involved = mutual.flatMap((r) => [r.blockerId, r.blockedId]);
  const base = concentration(involved, maskId);
  return {
    total: valid.length, mutualRows: mutual.length,
    mutualShare: share(mutual.length, valid.length),
    members: base.groups,
    topKey: base.topKey, topCount: base.topCount,
    topShare: base.topShare, ranked: base.ranked,
  };
}

/** 9. Report reason concentration across all loaded reports. */
export function summarizeB111ReportReasonConcentration(
  rows: B99ReportRow[] | null,
) {
  if (rows === null) return null;
  const base = concentration(
    rows.map((r) => (r.reason || 'unknown').slice(0, 40)), identity);
  return {
    ...base,
    open: rows.filter(
      (r) => r.status === 'pending' || r.status === 'reviewing').length,
  };
}

const DURATION_BUCKETS = ['<=1d', '2-7d', '8-30d', '31-90d', '>90d', 'permanent'];
function durationBucket(row: B99SanctionRow) {
  if (!row.suspendedUntil) return 'permanent';
  const days = (new Date(row.suspendedUntil).getTime()
    - new Date(row.createdAt).getTime()) / DAY_MS;
  if (!Number.isFinite(days) || days < 0) return 'permanent';
  if (days <= 1) return '<=1d';
  if (days <= 7) return '2-7d';
  if (days <= 30) return '8-30d';
  if (days <= 90) return '31-90d';
  return '>90d';
}

/** 10. Sanction duration concentration by length bucket.
 *  Reason bodies are never shown. */
export function summarizeB111SanctionDurationConcentration(
  rows: B99SanctionRow[] | null,
) {
  if (rows === null) return null;
  const base = concentration(rows.map(durationBucket), identity);
  const byBucket = new Map(base.ranked.map((r) => [r.key, r.count]));
  return {
    ...base,
    buckets: DURATION_BUCKETS.map((key) => ({
      key, count: byBucket.get(key) ?? 0,
    })),
    permanent: byBucket.get('permanent') ?? 0,
  };
}

/** 11. Audit target type concentration. Target ids never shown. */
export function summarizeB111AuditTargetConcentration(
  rows: B99AuditRow[] | null,
) {
  if (rows === null) return null;
  const base = concentration(
    rows.map((r) => (r.targetType || 'unknown').slice(0, 40)), identity);
  return {
    ...base,
    noTarget: rows.filter((r) => !r.targetId).length,
  };
}

/** 12. Overall concentration summary across dimensions; unknown
 *  dimensions are never counted as zero concentration. */
export function summarizeB111OverallConcentration(
  input: B111OpsInput, now = new Date(),
) {
  const dims: [string, number | null][] = [
    ['errorRoutes', input.errors === null ? null
      : summarizeB111ErrorRouteConcentration(input.errors, now)?.topShare ?? null],
    ['blockedMembers', input.blocks === null ? null
      : summarizeB111BlockedMemberConcentration(input.blocks, now)?.topShare ?? null],
    ['reportReasons', input.reports === null ? null
      : summarizeB111ReportReasonConcentration(input.reports)?.topShare ?? null],
    ['auditActions', input.audit === null ? null
      : summarizeB111AuditActionConcentration(input.audit)?.topShare ?? null],
    ['opsSignals', summarizeB111OpsSignalConcentration(input, now).topShare],
  ];
  const known = dims.filter(([, v]) => v !== null);
  const ranked = [...known]
    .map(([key, topShare]) => ({ key, topShare: topShare as number }))
    .sort((a, b) => b.topShare - a.topShare || a.key.localeCompare(b.key));
  return {
    dims: dims.map(([key, topShare]) => ({ key, topShare })),
    ranked,
    known: known.length, unknown: dims.length - known.length,
    averageTopShare: known.length
      ? Math.round(known.reduce((sum, [, v]) => sum + (v ?? 0), 0) / known.length)
      : null,
    highestKey: ranked[0]?.key ?? null,
    highestShare: ranked[0]?.topShare ?? null,
  };
}

export type Batch111AdminMetrics = {
  b111ErrRouteTopShare: number | null;
  b111ErrRouteTop3Share: number | null;
  b111ErrRoutes: number | null;
  b111BlockMemberTopShare: number | null;
  b111BlockMemberTop3Share: number | null;
  b111BlockedMembers: number | null;
  b111RepResolved: number | null;
  b111RepResolvedShare: number | null;
  b111RepResolvedRecent: number | null;
  b111SanActive: number | null;
  b111SanActiveMembers: number | null;
  b111SanActivePermanent: number | null;
  b111AudActionTopShare: number | null;
  b111AudActionTop3Share: number | null;
  b111AudActions: number | null;
  b111OpsTopShare: number | null;
  b111OpsTop3Share: number | null;
  b111OpsUnknown: number | null;
  b111ErrKindTopShare: number | null;
  b111ErrKindTop3Share: number | null;
  b111ErrKinds: number | null;
  b111BlockMutualShare: number | null;
  b111BlockMutualRows: number | null;
  b111BlockMutualMembers: number | null;
  b111RepReasonTopShare: number | null;
  b111RepReasonTop3Share: number | null;
  b111RepReasons: number | null;
  b111SanDurationTopShare: number | null;
  b111SanDurationTop3Share: number | null;
  b111SanPermanent: number | null;
  b111AudTargetTopShare: number | null;
  b111AudTargetTop3Share: number | null;
  b111AudTargets: number | null;
  b111OverallAverageTopShare: number | null;
  b111OverallHighestShare: number | null;
  b111OverallUnknown: number | null;
};

export function summarizeBatch111AdminMetrics(
  input: B111OpsInput, now = new Date(),
): Batch111AdminMetrics {
  const route = summarizeB111ErrorRouteConcentration(input.errors, now);
  const blocked = summarizeB111BlockedMemberConcentration(input.blocks, now);
  const resolved = summarizeB111ResolvedReports(input.reports, now);
  const active = summarizeB111ActiveSanctionMembers(input.sanctions, now);
  const action = summarizeB111AuditActionConcentration(input.audit);
  const ops = summarizeB111OpsSignalConcentration(input, now);
  const kind = summarizeB111ErrorKindConcentration(input.errors);
  const mutual = summarizeB111MutualBlockConcentration(input.blocks, now);
  const reason = summarizeB111ReportReasonConcentration(input.reports);
  const duration = summarizeB111SanctionDurationConcentration(input.sanctions);
  const target = summarizeB111AuditTargetConcentration(input.audit);
  const overall = summarizeB111OverallConcentration(input, now);
  const opsKnown = ops.known > 0;
  const overallKnown = overall.known > 0;
  return {
    b111ErrRouteTopShare: route?.topShare ?? null,
    b111ErrRouteTop3Share: route?.top3Share ?? null,
    b111ErrRoutes: route?.groups ?? null,
    b111BlockMemberTopShare: blocked?.topShare ?? null,
    b111BlockMemberTop3Share: blocked?.top3Share ?? null,
    b111BlockedMembers: blocked?.groups ?? null,
    b111RepResolved: resolved?.resolved ?? null,
    b111RepResolvedShare: resolved?.resolvedShare ?? null,
    b111RepResolvedRecent: resolved?.recent ?? null,
    b111SanActive: active?.active ?? null,
    b111SanActiveMembers: active?.members ?? null,
    b111SanActivePermanent: active?.permanent ?? null,
    b111AudActionTopShare: action?.topShare ?? null,
    b111AudActionTop3Share: action?.top3Share ?? null,
    b111AudActions: action?.groups ?? null,
    b111OpsTopShare: opsKnown ? ops.topShare : null,
    b111OpsTop3Share: opsKnown ? ops.top3Share : null,
    b111OpsUnknown: opsKnown ? ops.unknown : null,
    b111ErrKindTopShare: kind?.topShare ?? null,
    b111ErrKindTop3Share: kind?.top3Share ?? null,
    b111ErrKinds: kind?.groups ?? null,
    b111BlockMutualShare: mutual?.mutualShare ?? null,
    b111BlockMutualRows: mutual?.mutualRows ?? null,
    b111BlockMutualMembers: mutual?.members ?? null,
    b111RepReasonTopShare: reason?.topShare ?? null,
    b111RepReasonTop3Share: reason?.top3Share ?? null,
    b111RepReasons: reason?.groups ?? null,
    b111SanDurationTopShare: duration?.topShare ?? null,
    b111SanDurationTop3Share: duration?.top3Share ?? null,
    b111SanPermanent: duration?.permanent ?? null,
    b111AudTargetTopShare: target?.topShare ?? null,
    b111AudTargetTop3Share: target?.top3Share ?? null,
    b111AudTargets: target?.groups ?? null,
    b111OverallAverageTopShare: overallKnown ? overall.averageTopShare : null,
    b111OverallHighestShare: overallKnown ? overall.highestShare : null,
    b111OverallUnknown: overallKnown ? overall.unknown : null,
  };
}
