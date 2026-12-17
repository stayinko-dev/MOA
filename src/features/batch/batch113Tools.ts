/**
 * Batch unit 113 (12 units in one PR): admin balance panels.
 * Balance is normalized Shannon entropy (entropy / log(groups))
 * as a 0-100 score: 100 means perfectly even across groups, near
 * 0 means one group dominates. It complements batch 111 top-share
 * concentration and batch 112 dispersion/diversity. Trend units
 * compare the recent 14 days with the prior 14 days. No migration:
 * reuses batch 99/101 rows. Anything unreadable stays null
 * ("preparing"), never a fake zero. Member/admin ids are
 * shortened; sanction reason bodies and report target ids are
 * never shown.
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

type Ranked = { key: string; count: number };
function rankedOf(keys: string[], mask: (key: string) => string): Ranked[] {
  const counts = new Map<string, number>();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return [...counts.entries()]
    .map(([key, count]) => ({ key: mask(key), count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}
const identity = (key: string) => key;

/** Balance of a key distribution. A single group scores 0 (no
 *  spread to balance); an empty distribution also scores 0 with
 *  zero groups so callers can tell it apart by total. */
function balance(keys: string[], mask: (key: string) => string) {
  const ranked = rankedOf(keys, mask);
  const total = keys.length;
  const entropy = ranked.reduce((sum, r) => {
    const p = total ? r.count / total : 0;
    return p > 0 ? sum - p * Math.log(p) : sum;
  }, 0);
  const score = ranked.length > 1 && total > 0
    ? Math.round((entropy / Math.log(ranked.length)) * 100) : 0;
  return {
    total, groups: ranked.length, score,
    imbalance: total ? 100 - score : 0,
    topShare: share(ranked[0]?.count ?? 0, total),
    ranked: ranked.slice(0, 8),
  };
}

/** Balance trend: recent 14d vs prior 14d for dated keys. */
function balanceTrend(
  dated: { key: string; createdAt: string }[],
  mask: (key: string) => string, now: Date,
) {
  const recent = balance(
    dated.filter((d) => inWindow(d.createdAt, now, 0, 14))
      .map((d) => d.key), mask);
  const prior = balance(
    dated.filter((d) => inWindow(d.createdAt, now, 14, 28))
      .map((d) => d.key), mask);
  return {
    recent, prior,
    delta: recent.score - prior.score,
    direction: recent.score > prior.score ? 'up'
      : recent.score < prior.score ? 'down' : 'flat',
  };
}

function validBlocks(rows: B101BlockRow[], now: Date) {
  return rows.filter((r) => r.blockerId && r.blockedId
    && r.blockerId !== r.blockedId
    && Number.isFinite(ageDays(r.createdAt, now))
    && ageDays(r.createdAt, now) >= 0);
}

/** 1. Error balance across masked routes. */
export function summarizeB113ErrorBalance(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  return {
    ...balance(rows.map((r) => maskRoute(r.route || '/')), identity),
    server: rows.filter((r) => r.kind === 'server').length,
    recent: rows.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
  };
}

/** 2. Block balance across blocked members, readable rows only.
 *  Only the member who blocked can lift a block. */
export function summarizeB113BlockBalance(
  rows: B101BlockRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const valid = validBlocks(rows, now);
  return {
    ...balance(valid.map((r) => r.blockedId), maskId),
    blockers: new Set(valid.map((r) => r.blockerId)).size,
  };
}

/** 3. Report balance across stored reason labels. */
export function summarizeB113ReportBalance(
  rows: B99ReportRow[] | null,
) {
  if (rows === null) return null;
  return {
    ...balance(
      rows.map((r) => (r.reason || 'unknown').slice(0, 40)), identity),
    open: rows.filter(
      (r) => r.status === 'pending' || r.status === 'reviewing').length,
  };
}

/** 4. Sanction balance across members. Reason bodies never shown. */
export function summarizeB113SanctionBalance(
  rows: B99SanctionRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  return {
    ...balance(rows.map((r) => r.userId).filter(Boolean), maskId),
    active: rows.filter((r) => !r.revokedAt
      && (!r.suspendedUntil
        || new Date(r.suspendedUntil).getTime() > now.getTime())).length,
  };
}

/** 5. Audit balance across actions. Audit rows are best-effort. */
export function summarizeB113AuditBalance(
  rows: B99AuditRow[] | null,
) {
  if (rows === null) return null;
  return {
    ...balance(
      rows.map((r) => (r.action || 'unknown').slice(0, 40)), identity),
    admins: new Set(rows.map((r) => r.adminId).filter(Boolean)).size,
  };
}

export type B113OpsInput = {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
};

function signalVolumes(input: B113OpsInput, now: Date) {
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

/** 6. Ops signal balance across known recent-14d volumes.
 *  Unknown signals stay null, never counted as zero. */
export function summarizeB113OpsBalance(
  input: B113OpsInput, now = new Date(),
) {
  const signals = signalVolumes(input, now);
  const known = signals.filter((s) => s.recent !== null);
  const keys = known.flatMap(
    (s) => Array.from({ length: s.recent ?? 0 }, () => s.key));
  const base = balance(keys, identity);
  return {
    signals,
    ranked: [...known]
      .sort((a, b) => (b.recent ?? 0) - (a.recent ?? 0)
        || a.key.localeCompare(b.key))
      .map((s) => ({
        ...s, share: share(s.recent ?? 0, base.total),
      })),
    totalRecent: base.total,
    known: known.length, unknown: signals.length - known.length,
    score: known.length ? base.score : null,
    topShare: known.length ? base.topShare : null,
  };
}

/** 7. Error route balance trend, recent 14d vs prior 14d. */
export function summarizeB113ErrorRouteBalanceTrend(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  return balanceTrend(
    rows.map((r) => ({
      key: maskRoute(r.route || '/'), createdAt: r.createdAt,
    })), identity, now);
}

/** 8. Block member balance trend across blocked members,
 *  readable rows only. */
export function summarizeB113BlockMemberBalanceTrend(
  rows: B101BlockRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const valid = validBlocks(rows, now);
  return balanceTrend(
    valid.map((r) => ({ key: r.blockedId, createdAt: r.createdAt })),
    maskId, now);
}

/** 9. Report reason balance trend. Target ids never shown. */
export function summarizeB113ReportReasonBalanceTrend(
  rows: B99ReportRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  return balanceTrend(
    rows.map((r) => ({
      key: (r.reason || 'unknown').slice(0, 40),
      createdAt: r.createdAt,
    })), identity, now);
}

/** 10. Sanction member balance trend. Reason bodies never shown. */
export function summarizeB113SanctionMemberBalanceTrend(
  rows: B99SanctionRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  return balanceTrend(
    rows.filter((r) => r.userId)
      .map((r) => ({ key: r.userId, createdAt: r.createdAt })),
    maskId, now);
}

/** 11. Audit action balance trend. Admin ids never shown here. */
export function summarizeB113AuditActionBalanceTrend(
  rows: B99AuditRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  return balanceTrend(
    rows.map((r) => ({
      key: (r.action || 'unknown').slice(0, 40),
      createdAt: r.createdAt,
    })), identity, now);
}

/** 12. Overall balance summary across dimensions; unknown
 *  dimensions are never counted as zero balance. */
export function summarizeB113OverallBalance(
  input: B113OpsInput, now = new Date(),
) {
  const dims: [string, number | null][] = [
    ['errorRoutes', input.errors === null ? null
      : summarizeB113ErrorBalance(input.errors, now)?.score ?? null],
    ['blockMembers', input.blocks === null ? null
      : summarizeB113BlockBalance(input.blocks, now)?.score ?? null],
    ['reportReasons', input.reports === null ? null
      : summarizeB113ReportBalance(input.reports)?.score ?? null],
    ['sanctionMembers', input.sanctions === null ? null
      : summarizeB113SanctionBalance(input.sanctions, now)?.score ?? null],
    ['auditActions', input.audit === null ? null
      : summarizeB113AuditBalance(input.audit)?.score ?? null],
    ['opsSignals', summarizeB113OpsBalance(input, now).score],
  ];
  const known = dims.filter(([, v]) => v !== null);
  const ranked = [...known]
    .map(([key, score]) => ({ key, score: score as number }))
    .sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
  return {
    dims: dims.map(([key, score]) => ({ key, score })),
    ranked,
    known: known.length, unknown: dims.length - known.length,
    averageScore: known.length
      ? Math.round(
        known.reduce((sum, [, v]) => sum + (v ?? 0), 0) / known.length)
      : null,
    highestKey: ranked[0]?.key ?? null,
    highestScore: ranked[0]?.score ?? null,
    lowestKey: ranked[ranked.length - 1]?.key ?? null,
    lowestScore: ranked[ranked.length - 1]?.score ?? null,
  };
}

export type Batch113AdminMetrics = {
  b113ErrBalanceScore: number | null;
  b113ErrBalanceGroups: number | null;
  b113ErrBalanceTopShare: number | null;
  b113BlockBalanceScore: number | null;
  b113BlockBalanceGroups: number | null;
  b113BlockBalanceTopShare: number | null;
  b113RepBalanceScore: number | null;
  b113RepBalanceGroups: number | null;
  b113RepBalanceTopShare: number | null;
  b113SanBalanceScore: number | null;
  b113SanBalanceGroups: number | null;
  b113SanBalanceTopShare: number | null;
  b113AudBalanceScore: number | null;
  b113AudBalanceGroups: number | null;
  b113AudBalanceTopShare: number | null;
  b113OpsBalanceScore: number | null;
  b113OpsBalanceTopShare: number | null;
  b113OpsBalanceUnknown: number | null;
  b113ErrTrendRecentScore: number | null;
  b113ErrTrendPriorScore: number | null;
  b113ErrTrendDelta: number | null;
  b113BlockTrendRecentScore: number | null;
  b113BlockTrendPriorScore: number | null;
  b113BlockTrendDelta: number | null;
  b113RepTrendRecentScore: number | null;
  b113RepTrendPriorScore: number | null;
  b113RepTrendDelta: number | null;
  b113SanTrendRecentScore: number | null;
  b113SanTrendPriorScore: number | null;
  b113SanTrendDelta: number | null;
  b113AudTrendRecentScore: number | null;
  b113AudTrendPriorScore: number | null;
  b113AudTrendDelta: number | null;
  b113OverallAverageScore: number | null;
  b113OverallHighestScore: number | null;
  b113OverallUnknown: number | null;
};

export function summarizeBatch113AdminMetrics(
  input: B113OpsInput, now = new Date(),
): Batch113AdminMetrics {
  const err = summarizeB113ErrorBalance(input.errors, now);
  const block = summarizeB113BlockBalance(input.blocks, now);
  const rep = summarizeB113ReportBalance(input.reports);
  const san = summarizeB113SanctionBalance(input.sanctions, now);
  const aud = summarizeB113AuditBalance(input.audit);
  const ops = summarizeB113OpsBalance(input, now);
  const errTrend = summarizeB113ErrorRouteBalanceTrend(input.errors, now);
  const blockTrend = summarizeB113BlockMemberBalanceTrend(input.blocks, now);
  const repTrend = summarizeB113ReportReasonBalanceTrend(input.reports, now);
  const sanTrend = summarizeB113SanctionMemberBalanceTrend(
    input.sanctions, now);
  const audTrend = summarizeB113AuditActionBalanceTrend(input.audit, now);
  const overall = summarizeB113OverallBalance(input, now);
  const opsKnown = ops.known > 0;
  const overallKnown = overall.known > 0;
  return {
    b113ErrBalanceScore: err?.score ?? null,
    b113ErrBalanceGroups: err?.groups ?? null,
    b113ErrBalanceTopShare: err?.topShare ?? null,
    b113BlockBalanceScore: block?.score ?? null,
    b113BlockBalanceGroups: block?.groups ?? null,
    b113BlockBalanceTopShare: block?.topShare ?? null,
    b113RepBalanceScore: rep?.score ?? null,
    b113RepBalanceGroups: rep?.groups ?? null,
    b113RepBalanceTopShare: rep?.topShare ?? null,
    b113SanBalanceScore: san?.score ?? null,
    b113SanBalanceGroups: san?.groups ?? null,
    b113SanBalanceTopShare: san?.topShare ?? null,
    b113AudBalanceScore: aud?.score ?? null,
    b113AudBalanceGroups: aud?.groups ?? null,
    b113AudBalanceTopShare: aud?.topShare ?? null,
    b113OpsBalanceScore: opsKnown ? ops.score : null,
    b113OpsBalanceTopShare: opsKnown ? ops.topShare : null,
    b113OpsBalanceUnknown: opsKnown ? ops.unknown : null,
    b113ErrTrendRecentScore: errTrend?.recent.score ?? null,
    b113ErrTrendPriorScore: errTrend?.prior.score ?? null,
    b113ErrTrendDelta: errTrend?.delta ?? null,
    b113BlockTrendRecentScore: blockTrend?.recent.score ?? null,
    b113BlockTrendPriorScore: blockTrend?.prior.score ?? null,
    b113BlockTrendDelta: blockTrend?.delta ?? null,
    b113RepTrendRecentScore: repTrend?.recent.score ?? null,
    b113RepTrendPriorScore: repTrend?.prior.score ?? null,
    b113RepTrendDelta: repTrend?.delta ?? null,
    b113SanTrendRecentScore: sanTrend?.recent.score ?? null,
    b113SanTrendPriorScore: sanTrend?.prior.score ?? null,
    b113SanTrendDelta: sanTrend?.delta ?? null,
    b113AudTrendRecentScore: audTrend?.recent.score ?? null,
    b113AudTrendPriorScore: audTrend?.prior.score ?? null,
    b113AudTrendDelta: audTrend?.delta ?? null,
    b113OverallAverageScore: overallKnown ? overall.averageScore : null,
    b113OverallHighestScore: overallKnown ? overall.highestScore : null,
    b113OverallUnknown: overallKnown ? overall.unknown : null,
  };
}
