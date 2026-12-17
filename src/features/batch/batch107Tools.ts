/**
 * Batch unit 107: admin bundle split (stat cards derived from copy
 * labels) plus error server-share trend, block status check,
 * repeat report targets, repeat sanctioned members and repeat
 * audit targets. No migration: reuses batch 99/101 rows. Anything
 * unreadable stays null ("preparing"), never a fake zero. Member
 * and target ids are shortened or never shown.
 */
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import type { B101BlockRow } from './batch101Tools';
import { maskId } from './batch102Tools';

const DAY_MS = 86_400_000;
function inWindow(createdAt: string, now: Date, from: number, to: number) {
  const age = now.getTime() - new Date(createdAt).getTime();
  return Number.isFinite(age) && age >= from * DAY_MS && age < to * DAY_MS;
}
const share = (part: number, total: number) =>
  (total ? Math.round((part / total) * 100) : 0);

/** 2. Error server-share trend: last 14d vs prior 14d. */
export function summarizeB107ErrorServerTrend(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const win = (from: number, to: number) => {
    const list = rows.filter((r) => inWindow(r.createdAt, now, from, to));
    const server = list.filter((r) => r.kind === 'server').length;
    return { total: list.length, server, serverShare: share(server, list.length) };
  };
  const recent = win(0, 14); const prior = win(14, 28);
  const serverTotal = rows.filter((r) => r.kind === 'server').length;
  return {
    total: rows.length, serverTotal,
    serverShare: share(serverTotal, rows.length),
    recent, prior,
    delta: recent.serverShare - prior.serverShare,
    kinds: new Set(rows.map((r) => r.kind).filter(Boolean)).size,
  };
}

/** 3. Block status check: readable scope, stale and invalid rows.
 *  Member ids shortened. RLS-readable rows only, stated on screen. */
export function summarizeB107BlockCheck(
  rows: B101BlockRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const valid = rows.filter((r) => r.blockerId && r.blockedId
    && r.blockerId !== r.blockedId);
  const directed = new Set(valid.map((r) => `${r.blockerId}>${r.blockedId}`));
  let mutualPairs = 0; const seen = new Set<string>();
  for (const r of valid) {
    const key = [r.blockerId, r.blockedId].sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    if (directed.has(`${r.blockedId}>${r.blockerId}`)) mutualPairs += 1;
  }
  const blockedCounts = new Map<string, number>();
  for (const r of valid) {
    blockedCounts.set(r.blockedId, (blockedCounts.get(r.blockedId) ?? 0) + 1);
  }
  const ranked = [...blockedCounts.entries()]
    .sort((a, b) => b[1] - a[1]).slice(0, 8)
    .map(([id, count]) => ({ id: maskId(id), count }));
  return {
    total: rows.length, valid: valid.length,
    invalid: rows.length - valid.length,
    blockers: new Set(valid.map((r) => r.blockerId)).size,
    blocked: blockedCounts.size, mutualPairs,
    repeatBlocked: [...blockedCounts.values()].filter((c) => c >= 3).length,
    last14d: valid.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
    stale90d: valid.filter((r) => inWindow(r.createdAt, now, 90, 100000)).length,
    ranked,
  };
}

function repeatSummary<T extends { createdAt: string }>(
  rows: T[] | null, keyOf: (row: T) => string, now: Date,
) {
  if (rows === null) return null;
  const counts = new Map<string, number>();
  for (const r of rows) {
    const key = keyOf(r);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const repeat = [...counts.entries()].filter(([, c]) => c >= 2);
  const repeatKeys = new Set(repeat.map(([k]) => k));
  const repeatRows = rows.filter((r) => repeatKeys.has(keyOf(r))).length;
  return {
    total: rows.length, distinct: counts.size,
    repeat: repeat.length,
    repeat3: repeat.filter(([, c]) => c >= 3).length,
    repeatRows, repeatShare: share(repeatRows, rows.length),
    max: repeat.length ? Math.max(...repeat.map(([, c]) => c)) : 0,
    recentRepeat: rows.filter((r) => repeatKeys.has(keyOf(r))
      && inWindow(r.createdAt, now, 0, 14)).length,
    priorRepeat: rows.filter((r) => repeatKeys.has(keyOf(r))
      && inWindow(r.createdAt, now, 14, 28)).length,
    ranked: repeat.sort((a, b) => b[1] - a[1]).slice(0, 8)
      .map(([id, count]) => ({ id: maskId(id), count })),
  };
}

/** 4. Repeat report targets trend. Target ids shortened. */
export function summarizeB107ReportRepeat(
  rows: B99ReportRow[] | null, now = new Date(),
) {
  const base = repeatSummary(rows,
    (r) => (r.targetId ? `${r.targetType}:${r.targetId}` : ''), now);
  if (base === null || rows === null) return null;
  return {
    ...base,
    open: rows.filter((r) => r.status === 'open'
      || r.status === 'reviewing').length,
  };
}

/** 5. Repeat sanctioned members trend. Member ids shortened. */
export function summarizeB107SanctionRepeat(
  rows: B99SanctionRow[] | null, now = new Date(),
) {
  const base = repeatSummary(rows, (r) => r.userId, now);
  if (base === null || rows === null) return null;
  const active = (r: B99SanctionRow) => !r.revokedAt
    && (!r.suspendedUntil
      || new Date(r.suspendedUntil).getTime() > now.getTime());
  const repeatIds = new Set(base.ranked.map((r) => r.id));
  return {
    ...base,
    active: rows.filter(active).length,
    repeatActive: rows.filter((r) => active(r)
      && repeatIds.has(maskId(r.userId))).length,
    permanent: rows.filter((r) => !r.suspendedUntil).length,
  };
}

/** 6. Repeat audit targets. Target ids shortened, never raw. */
export function summarizeB107AuditRepeat(
  rows: B99AuditRow[] | null, now = new Date(),
) {
  const base = repeatSummary(rows,
    (r) => (r.targetId ? `${r.targetType}:${r.targetId}` : ''), now);
  if (base === null || rows === null) return null;
  return {
    ...base,
    admins: new Set(rows.map((r) => r.adminId).filter(Boolean)).size,
    actions: new Set(rows.map((r) => r.action).filter(Boolean)).size,
    noTarget: rows.filter((r) => !r.targetId).length,
  };
}

export type Batch107AdminMetrics = {
  b107ErrServerShare14: number | null;
  b107ErrServerSharePrior: number | null;
  b107ErrServer14: number | null;
  b107BlockTotal: number | null;
  b107BlockMutualPairs: number | null;
  b107BlockStale90: number | null;
  b107RepRepeatTargets: number | null;
  b107RepRepeatShare: number | null;
  b107RepRepeat14: number | null;
  b107SanRepeatMembers: number | null;
  b107SanRepeatShare: number | null;
  b107SanRepeatActive: number | null;
  b107AudRepeatTargets: number | null;
  b107AudRepeatShare: number | null;
  b107AudRepeat14: number | null;
};

export function summarizeBatch107AdminMetrics(input: {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
}, now = new Date()): Batch107AdminMetrics {
  const err = summarizeB107ErrorServerTrend(input.errors, now);
  const block = summarizeB107BlockCheck(input.blocks, now);
  const rep = summarizeB107ReportRepeat(input.reports, now);
  const san = summarizeB107SanctionRepeat(input.sanctions, now);
  const aud = summarizeB107AuditRepeat(input.audit, now);
  return {
    b107ErrServerShare14: err?.recent.serverShare ?? null,
    b107ErrServerSharePrior: err?.prior.serverShare ?? null,
    b107ErrServer14: err?.recent.server ?? null,
    b107BlockTotal: block?.total ?? null,
    b107BlockMutualPairs: block?.mutualPairs ?? null,
    b107BlockStale90: block?.stale90d ?? null,
    b107RepRepeatTargets: rep?.repeat ?? null,
    b107RepRepeatShare: rep?.repeatShare ?? null,
    b107RepRepeat14: rep?.recentRepeat ?? null,
    b107SanRepeatMembers: san?.repeat ?? null,
    b107SanRepeatShare: san?.repeatShare ?? null,
    b107SanRepeatActive: san?.repeatActive ?? null,
    b107AudRepeatTargets: aud?.repeat ?? null,
    b107AudRepeatShare: aud?.repeatShare ?? null,
    b107AudRepeat14: aud?.recentRepeat ?? null,
  };
}
