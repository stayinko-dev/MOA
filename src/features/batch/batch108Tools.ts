/**
 * Batch unit 108: admin error route trend, stale blocks, report
 * handling by reason, sanction reason kinds, audit action-group
 * trend and an ops attention summary. No migration: reuses batch
 * 99/101 rows. Anything unreadable stays null ("preparing"), never
 * a fake zero. Sanction reason bodies are never shown; only a
 * keyword kind is counted. Ids are shortened or never shown.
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

/** 1. Error route trend: 14d vs prior 14d per masked route. */
export function summarizeB108ErrorRouteTrend(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byRoute = new Map<string, { recent: number; prior: number; total: number }>();
  for (const row of rows) {
    const route = maskRoute(row.route || '/');
    const entry = byRoute.get(route) ?? { recent: 0, prior: 0, total: 0 };
    entry.total += 1;
    if (inWindow(row.createdAt, now, 0, 14)) entry.recent += 1;
    if (inWindow(row.createdAt, now, 14, 28)) entry.prior += 1;
    byRoute.set(route, entry);
  }
  const ranked = [...byRoute.entries()]
    .map(([route, v]) => ({ route, ...v, delta: v.recent - v.prior }))
    .sort((a, b) => b.recent - a.recent || b.total - a.total
      || a.route.localeCompare(b.route))
    .slice(0, 8);
  return {
    total: rows.length, routes: byRoute.size,
    recent: rows.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
    prior: rows.filter((r) => inWindow(r.createdAt, now, 14, 28)).length,
    rising: [...byRoute.values()].filter((v) => v.recent > v.prior).length,
    fresh: [...byRoute.values()]
      .filter((v) => v.recent > 0 && v.prior === 0).length,
    ranked,
  };
}

/** 2. Stale blocks: age buckets over readable rows only. Only the
 *  member who blocked can lift a block; admins cannot. */
export function summarizeB108StaleBlocks(
  rows: B101BlockRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const valid = rows.filter((r) => r.blockerId && r.blockedId
    && r.blockerId !== r.blockedId
    && Number.isFinite(ageDays(r.createdAt, now)));
  const stale = valid.filter((r) => ageDays(r.createdAt, now) >= 90);
  const directed = new Set(stale.map((r) => `${r.blockerId}>${r.blockedId}`));
  const seen = new Set<string>();
  let staleMutualPairs = 0;
  for (const r of stale) {
    const key = [r.blockerId, r.blockedId].sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    if (directed.has(`${r.blockedId}>${r.blockerId}`)) staleMutualPairs += 1;
  }
  const blockedCounts = new Map<string, number>();
  for (const r of stale) {
    blockedCounts.set(r.blockedId, (blockedCounts.get(r.blockedId) ?? 0) + 1);
  }
  return {
    total: valid.length,
    stale90: stale.length,
    staleShare: share(stale.length, valid.length),
    bucket90: valid.filter((r) => inWindow(r.createdAt, now, 90, 180)).length,
    bucket180: valid.filter((r) => inWindow(r.createdAt, now, 180, 365)).length,
    bucket365: valid.filter((r) => ageDays(r.createdAt, now) >= 365).length,
    staleMutualPairs,
    staleRepeatBlocked: [...blockedCounts.values()]
      .filter((c) => c >= 3).length,
    oldestDays: valid.length
      ? Math.floor(Math.max(...valid.map((r) => ageDays(r.createdAt, now))))
      : 0,
    ranked: [...blockedCounts.entries()]
      .sort((a, b) => b[1] - a[1]).slice(0, 8)
      .map(([id, count]) => ({ id: maskId(id), count })),
  };
}

const HANDLED = new Set(['resolved', 'dismissed', 'closed', 'actioned']);

/** 3. Report handling by reason: status mix per reason category. */
export function summarizeB108ReportReasonHandling(
  rows: B99ReportRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byReason = new Map<string, {
    total: number; open: number; reviewing: number; handled: number;
  }>();
  for (const row of rows) {
    const reason = (row.reason || 'unknown').slice(0, 40);
    const entry = byReason.get(reason)
      ?? { total: 0, open: 0, reviewing: 0, handled: 0 };
    entry.total += 1;
    if (row.status === 'open') entry.open += 1;
    else if (row.status === 'reviewing') entry.reviewing += 1;
    else if (HANDLED.has(row.status)) entry.handled += 1;
    byReason.set(reason, entry);
  }
  const handled = rows.filter((r) => HANDLED.has(r.status)).length;
  const openRows = rows.filter(
    (r) => r.status === 'open' || r.status === 'reviewing');
  return {
    total: rows.length, reasons: byReason.size,
    open: openRows.length, handled,
    handledShare: share(handled, rows.length),
    oldOpen: openRows.filter((r) => ageDays(r.createdAt, now) >= 7).length,
    ranked: [...byReason.entries()]
      .map(([reason, v]) => ({
        reason, ...v, handledShare: share(v.handled, v.total),
      }))
      .sort((a, b) => b.total - a.total || a.reason.localeCompare(b.reason))
      .slice(0, 8),
  };
}

const REASON_KINDS: [string, RegExp][] = [
  ['spam', /spam|스팸|광고|홍보/i],
  ['abuse', /abuse|harass|욕설|괴롭|혐오|차별/i],
  ['safety', /safety|threat|violence|위험|위협|폭력|안전/i],
  ['fraud', /fraud|scam|사기|피싱/i],
];

/** 4. Sanction reason kinds: keyword kind only, body never shown. */
export function summarizeB108SanctionReasonKinds(
  rows: B99SanctionRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const kindOf = (reason: string) => {
    if (!reason.trim()) return 'none';
    return REASON_KINDS.find(([, re]) => re.test(reason))?.[0] ?? 'other';
  };
  const active = (r: B99SanctionRow) => !r.revokedAt
    && (!r.suspendedUntil
      || new Date(r.suspendedUntil).getTime() > now.getTime());
  const byKind = new Map<string, { total: number; active: number }>();
  for (const row of rows) {
    const kind = kindOf(row.reason ?? '');
    const entry = byKind.get(kind) ?? { total: 0, active: 0 };
    entry.total += 1;
    if (active(row)) entry.active += 1;
    byKind.set(kind, entry);
  }
  const other = byKind.get('other')?.total ?? 0;
  return {
    total: rows.length, kinds: byKind.size,
    active: rows.filter(active).length,
    noReason: byKind.get('none')?.total ?? 0,
    other, otherShare: share(other, rows.length),
    ranked: [...byKind.entries()]
      .map(([kind, v]) => ({ kind, ...v, share: share(v.total, rows.length) }))
      .sort((a, b) => b.total - a.total || a.kind.localeCompare(b.kind)),
  };
}

/** 5. Audit action-group trend: prefix before the first dot. */
export function summarizeB108AuditGroupTrend(
  rows: B99AuditRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byGroup = new Map<string, { recent: number; prior: number; total: number }>();
  for (const row of rows) {
    const group = (row.action || 'unknown').split('.')[0].slice(0, 40);
    const entry = byGroup.get(group) ?? { recent: 0, prior: 0, total: 0 };
    entry.total += 1;
    if (inWindow(row.createdAt, now, 0, 14)) entry.recent += 1;
    if (inWindow(row.createdAt, now, 14, 28)) entry.prior += 1;
    byGroup.set(group, entry);
  }
  return {
    total: rows.length, groups: byGroup.size,
    recent: rows.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
    prior: rows.filter((r) => inWindow(r.createdAt, now, 14, 28)).length,
    admins: new Set(rows.map((r) => r.adminId).filter(Boolean)).size,
    ranked: [...byGroup.entries()]
      .map(([group, v]) => ({ group, ...v, delta: v.recent - v.prior }))
      .sort((a, b) => b.recent - a.recent || b.total - a.total
        || a.group.localeCompare(b.group))
      .slice(0, 8),
  };
}

export type B108OpsInput = {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
};

/** 6. Ops attention summary: each signal is a count or null when
 *  its table cannot be read; attention counts known signals only. */
export function summarizeB108OpsAttention(
  input: B108OpsInput, now = new Date(),
) {
  const route = summarizeB108ErrorRouteTrend(input.errors, now);
  const stale = summarizeB108StaleBlocks(input.blocks, now);
  const handling = summarizeB108ReportReasonHandling(input.reports, now);
  const kinds = summarizeB108SanctionReasonKinds(input.sanctions, now);
  const groups = summarizeB108AuditGroupTrend(input.audit, now);
  const errors7d = input.errors === null ? null
    : input.errors.filter((r) => inWindow(r.createdAt, now, 0, 7)).length;
  const signals = [
    { key: 'errors7d', value: errors7d, attention: (errors7d ?? 0) > 0 },
    { key: 'risingRoutes', value: route?.rising ?? null, attention: (route?.rising ?? 0) > 0 },
    { key: 'openReports', value: handling?.open ?? null, attention: (handling?.open ?? 0) > 0 },
    { key: 'oldOpenReports', value: handling?.oldOpen ?? null, attention: (handling?.oldOpen ?? 0) > 0 },
    { key: 'activeSanctions', value: kinds?.active ?? null, attention: false },
    { key: 'staleBlocks', value: stale?.stale90 ?? null, attention: false },
    { key: 'auditRecent', value: groups?.recent ?? null, attention: false },
  ];
  const known = signals.filter((s) => s.value !== null);
  return {
    signals,
    known: known.length,
    unknown: signals.length - known.length,
    attention: known.filter((s) => s.attention).length,
  };
}

export type Batch108AdminMetrics = {
  b108ErrRouteRecent: number | null;
  b108ErrRouteRising: number | null;
  b108ErrRouteFresh: number | null;
  b108BlockStale90: number | null;
  b108BlockStale365: number | null;
  b108BlockStaleShare: number | null;
  b108RepReasonKinds: number | null;
  b108RepHandledShare: number | null;
  b108RepOldOpen: number | null;
  b108SanReasonKinds: number | null;
  b108SanReasonOtherShare: number | null;
  b108SanNoReason: number | null;
  b108AudGroupKinds: number | null;
  b108AudGroupRecent: number | null;
  b108AudGroupPrior: number | null;
  b108OpsAttention: number | null;
  b108OpsUnknown: number | null;
  b108OpsKnown: number | null;
};

export function summarizeBatch108AdminMetrics(
  input: B108OpsInput, now = new Date(),
): Batch108AdminMetrics {
  const route = summarizeB108ErrorRouteTrend(input.errors, now);
  const stale = summarizeB108StaleBlocks(input.blocks, now);
  const handling = summarizeB108ReportReasonHandling(input.reports, now);
  const kinds = summarizeB108SanctionReasonKinds(input.sanctions, now);
  const groups = summarizeB108AuditGroupTrend(input.audit, now);
  const ops = summarizeB108OpsAttention(input, now);
  const anyKnown = ops.known > 0;
  return {
    b108ErrRouteRecent: route?.recent ?? null,
    b108ErrRouteRising: route?.rising ?? null,
    b108ErrRouteFresh: route?.fresh ?? null,
    b108BlockStale90: stale?.stale90 ?? null,
    b108BlockStale365: stale?.bucket365 ?? null,
    b108BlockStaleShare: stale?.staleShare ?? null,
    b108RepReasonKinds: handling?.reasons ?? null,
    b108RepHandledShare: handling?.handledShare ?? null,
    b108RepOldOpen: handling?.oldOpen ?? null,
    b108SanReasonKinds: kinds?.kinds ?? null,
    b108SanReasonOtherShare: kinds?.otherShare ?? null,
    b108SanNoReason: kinds?.noReason ?? null,
    b108AudGroupKinds: groups?.groups ?? null,
    b108AudGroupRecent: groups?.recent ?? null,
    b108AudGroupPrior: groups?.prior ?? null,
    b108OpsAttention: anyKnown ? ops.attention : null,
    b108OpsUnknown: anyKnown ? ops.unknown : null,
    b108OpsKnown: anyKnown ? ops.known : null,
  };
}
