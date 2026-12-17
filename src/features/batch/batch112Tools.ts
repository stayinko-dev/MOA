/**
 * Batch unit 112 (12 units in one PR): admin dispersion and
 * diversity panels. Dispersion uses the effective number of
 * groups (exp of Shannon entropy) and singleton-group share, so
 * it complements batch 111 top-share concentration. Diversity
 * uses distinct-key ratio and repeat keys. No migration: reuses
 * batch 99/101 rows. Anything unreadable stays null
 * ("preparing"), never a fake zero. Member/admin/target ids are
 * shortened or never shown; sanction reason bodies never shown.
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

/** Dispersion of a key distribution: effective groups (exp of
 *  Shannon entropy, x10 as an integer), singleton share, median
 *  group size. Even spread approaches the group count; one
 *  dominant group approaches 10. */
function dispersion(keys: string[], mask: (key: string) => string) {
  const ranked = rankedOf(keys, mask);
  const total = keys.length;
  const entropy = ranked.reduce((sum, r) => {
    const p = total ? r.count / total : 0;
    return p > 0 ? sum - p * Math.log(p) : sum;
  }, 0);
  const sizes = ranked.map((r) => r.count).sort((a, b) => a - b);
  const median = sizes.length
    ? sizes[Math.floor((sizes.length - 1) / 2)] : 0;
  const singletons = ranked.filter((r) => r.count === 1).length;
  return {
    total, groups: ranked.length,
    effectiveX10: total ? Math.round(Math.exp(entropy) * 10) : 0,
    singletonGroups: singletons,
    singletonShare: share(singletons, ranked.length),
    medianGroupSize: median,
    ranked: ranked.slice(0, 8),
  };
}

/** Diversity of a key distribution: distinct ratio and repeats. */
function diversity(keys: string[], mask: (key: string) => string) {
  const ranked = rankedOf(keys, mask);
  const total = keys.length;
  return {
    total, distinct: ranked.length,
    diversityShare: share(ranked.length, total),
    repeatKeys: ranked.filter((r) => r.count >= 2).length,
    repeat3Keys: ranked.filter((r) => r.count >= 3).length,
    singletonKeys: ranked.filter((r) => r.count === 1).length,
    ranked: ranked.slice(0, 8),
  };
}

function validBlocks(rows: B101BlockRow[], now: Date) {
  return rows.filter((r) => r.blockerId && r.blockedId
    && r.blockerId !== r.blockedId
    && Number.isFinite(ageDays(r.createdAt, now))
    && ageDays(r.createdAt, now) >= 0);
}

/** 1. Error dispersion across masked routes. */
export function summarizeB112ErrorDispersion(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  return {
    ...dispersion(rows.map((r) => maskRoute(r.route || '/')), identity),
    server: rows.filter((r) => r.kind === 'server').length,
    recent: rows.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
  };
}

/** 2. Block dispersion across blocked members, readable rows only.
 *  Only the member who blocked can lift a block. */
export function summarizeB112BlockDispersion(
  rows: B101BlockRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const valid = validBlocks(rows, now);
  return {
    ...dispersion(valid.map((r) => r.blockedId), maskId),
    blockers: new Set(valid.map((r) => r.blockerId)).size,
  };
}

/** 3. Report dispersion across stored reason labels. */
export function summarizeB112ReportDispersion(
  rows: B99ReportRow[] | null,
) {
  if (rows === null) return null;
  return {
    ...dispersion(
      rows.map((r) => (r.reason || 'unknown').slice(0, 40)), identity),
    open: rows.filter(
      (r) => r.status === 'pending' || r.status === 'reviewing').length,
  };
}

/** 4. Sanction dispersion across members. Reason bodies never shown. */
export function summarizeB112SanctionDispersion(
  rows: B99SanctionRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  return {
    ...dispersion(rows.map((r) => r.userId).filter(Boolean), maskId),
    active: rows.filter((r) => !r.revokedAt
      && (!r.suspendedUntil
        || new Date(r.suspendedUntil).getTime() > now.getTime())).length,
  };
}

/** 5. Audit dispersion across actions. Audit rows are best-effort. */
export function summarizeB112AuditDispersion(
  rows: B99AuditRow[] | null,
) {
  if (rows === null) return null;
  return {
    ...dispersion(
      rows.map((r) => (r.action || 'unknown').slice(0, 40)), identity),
    admins: new Set(rows.map((r) => r.adminId).filter(Boolean)).size,
  };
}

export type B112OpsInput = {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
};

function signalVolumes(input: B112OpsInput, now: Date) {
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

/** 6. Ops signal dispersion: effective signals out of the known
 *  recent-14d volumes. Unknown signals stay null, never zero. */
export function summarizeB112OpsDispersion(
  input: B112OpsInput, now = new Date(),
) {
  const signals = signalVolumes(input, now);
  const known = signals.filter((s) => s.recent !== null);
  const keys = known.flatMap(
    (s) => Array.from({ length: s.recent ?? 0 }, () => s.key));
  const base = dispersion(keys, identity);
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
    effectiveX10: known.length ? base.effectiveX10 : null,
    singletonShare: known.length ? base.singletonShare : null,
  };
}

/** 7. Error route diversity: distinct masked routes per error. */
export function summarizeB112ErrorRouteDiversity(
  rows: B99ErrorRow[] | null,
) {
  if (rows === null) return null;
  return diversity(rows.map((r) => maskRoute(r.route || '/')), identity);
}

/** 8. Block member diversity across both sides of readable rows. */
export function summarizeB112BlockMemberDiversity(
  rows: B101BlockRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const valid = validBlocks(rows, now);
  const members = valid.flatMap((r) => [r.blockerId, r.blockedId]);
  const base = diversity(members, maskId);
  return {
    ...base, blocks: valid.length,
    blockers: new Set(valid.map((r) => r.blockerId)).size,
    blocked: new Set(valid.map((r) => r.blockedId)).size,
  };
}

/** 9. Report target diversity. Target ids are counted, never shown. */
export function summarizeB112ReportTargetDiversity(
  rows: B99ReportRow[] | null,
) {
  if (rows === null) return null;
  const base = diversity(
    rows.map((r) => `${r.targetType || 'unknown'}:${r.targetId || ''}`),
    (key) => key.split(':')[0]);
  return {
    ...base,
    targetTypes: new Set(
      rows.map((r) => r.targetType || 'unknown')).size,
    ranked: base.ranked.map((r) => ({ key: r.key, count: r.count })),
  };
}

/** 10. Sanction member diversity. Reason bodies never shown. */
export function summarizeB112SanctionMemberDiversity(
  rows: B99SanctionRow[] | null,
) {
  if (rows === null) return null;
  return diversity(rows.map((r) => r.userId).filter(Boolean), maskId);
}

/** 11. Audit admin diversity: distinct admins and repeat admins. */
export function summarizeB112AuditAdminDiversity(
  rows: B99AuditRow[] | null,
) {
  if (rows === null) return null;
  const base = diversity(
    rows.map((r) => r.adminId).filter(Boolean), maskId);
  return {
    ...base,
    actions: new Set(rows.map((r) => r.action || 'unknown')).size,
  };
}

/** 12. Overall diversity summary across dimensions; unknown
 *  dimensions are never counted as zero diversity. */
export function summarizeB112OverallDiversity(
  input: B112OpsInput, now = new Date(),
) {
  const dims: [string, number | null][] = [
    ['errorRoutes', input.errors === null ? null
      : summarizeB112ErrorRouteDiversity(input.errors)?.diversityShare ?? null],
    ['blockMembers', input.blocks === null ? null
      : summarizeB112BlockMemberDiversity(input.blocks, now)?.diversityShare ?? null],
    ['reportTargets', input.reports === null ? null
      : summarizeB112ReportTargetDiversity(input.reports)?.diversityShare ?? null],
    ['sanctionMembers', input.sanctions === null ? null
      : summarizeB112SanctionMemberDiversity(input.sanctions)?.diversityShare ?? null],
    ['auditAdmins', input.audit === null ? null
      : summarizeB112AuditAdminDiversity(input.audit)?.diversityShare ?? null],
  ];
  const known = dims.filter(([, v]) => v !== null);
  const ranked = [...known]
    .map(([key, diversityShare]) => ({
      key, diversityShare: diversityShare as number,
    }))
    .sort((a, b) => b.diversityShare - a.diversityShare
      || a.key.localeCompare(b.key));
  return {
    dims: dims.map(([key, diversityShare]) => ({ key, diversityShare })),
    ranked,
    known: known.length, unknown: dims.length - known.length,
    averageShare: known.length
      ? Math.round(
        known.reduce((sum, [, v]) => sum + (v ?? 0), 0) / known.length)
      : null,
    highestKey: ranked[0]?.key ?? null,
    highestShare: ranked[0]?.diversityShare ?? null,
  };
}

export type Batch112AdminMetrics = {
  b112ErrDispEffectiveX10: number | null;
  b112ErrDispSingletonShare: number | null;
  b112ErrDispGroups: number | null;
  b112BlockDispEffectiveX10: number | null;
  b112BlockDispSingletonShare: number | null;
  b112BlockDispGroups: number | null;
  b112RepDispEffectiveX10: number | null;
  b112RepDispSingletonShare: number | null;
  b112RepDispGroups: number | null;
  b112SanDispEffectiveX10: number | null;
  b112SanDispSingletonShare: number | null;
  b112SanDispGroups: number | null;
  b112AudDispEffectiveX10: number | null;
  b112AudDispSingletonShare: number | null;
  b112AudDispGroups: number | null;
  b112OpsDispEffectiveX10: number | null;
  b112OpsDispSingletonShare: number | null;
  b112OpsDispUnknown: number | null;
  b112ErrRouteDiversityShare: number | null;
  b112ErrRouteDistinct: number | null;
  b112ErrRouteRepeat3: number | null;
  b112BlockMemberDiversityShare: number | null;
  b112BlockMemberDistinct: number | null;
  b112BlockMemberRepeat: number | null;
  b112RepTargetDiversityShare: number | null;
  b112RepTargetDistinct: number | null;
  b112RepTargetRepeat: number | null;
  b112SanMemberDiversityShare: number | null;
  b112SanMemberDistinct: number | null;
  b112SanMemberRepeat: number | null;
  b112AudAdminDiversityShare: number | null;
  b112AudAdminDistinct: number | null;
  b112AudAdminRepeat: number | null;
  b112OverallAverageShare: number | null;
  b112OverallHighestShare: number | null;
  b112OverallUnknown: number | null;
};

export function summarizeBatch112AdminMetrics(
  input: B112OpsInput, now = new Date(),
): Batch112AdminMetrics {
  const err = summarizeB112ErrorDispersion(input.errors, now);
  const block = summarizeB112BlockDispersion(input.blocks, now);
  const rep = summarizeB112ReportDispersion(input.reports);
  const san = summarizeB112SanctionDispersion(input.sanctions, now);
  const aud = summarizeB112AuditDispersion(input.audit);
  const ops = summarizeB112OpsDispersion(input, now);
  const route = summarizeB112ErrorRouteDiversity(input.errors);
  const member = summarizeB112BlockMemberDiversity(input.blocks, now);
  const target = summarizeB112ReportTargetDiversity(input.reports);
  const sanMember = summarizeB112SanctionMemberDiversity(input.sanctions);
  const admin = summarizeB112AuditAdminDiversity(input.audit);
  const overall = summarizeB112OverallDiversity(input, now);
  const opsKnown = ops.known > 0;
  const overallKnown = overall.known > 0;
  return {
    b112ErrDispEffectiveX10: err?.effectiveX10 ?? null,
    b112ErrDispSingletonShare: err?.singletonShare ?? null,
    b112ErrDispGroups: err?.groups ?? null,
    b112BlockDispEffectiveX10: block?.effectiveX10 ?? null,
    b112BlockDispSingletonShare: block?.singletonShare ?? null,
    b112BlockDispGroups: block?.groups ?? null,
    b112RepDispEffectiveX10: rep?.effectiveX10 ?? null,
    b112RepDispSingletonShare: rep?.singletonShare ?? null,
    b112RepDispGroups: rep?.groups ?? null,
    b112SanDispEffectiveX10: san?.effectiveX10 ?? null,
    b112SanDispSingletonShare: san?.singletonShare ?? null,
    b112SanDispGroups: san?.groups ?? null,
    b112AudDispEffectiveX10: aud?.effectiveX10 ?? null,
    b112AudDispSingletonShare: aud?.singletonShare ?? null,
    b112AudDispGroups: aud?.groups ?? null,
    b112OpsDispEffectiveX10: opsKnown ? ops.effectiveX10 : null,
    b112OpsDispSingletonShare: opsKnown ? ops.singletonShare : null,
    b112OpsDispUnknown: opsKnown ? ops.unknown : null,
    b112ErrRouteDiversityShare: route?.diversityShare ?? null,
    b112ErrRouteDistinct: route?.distinct ?? null,
    b112ErrRouteRepeat3: route?.repeat3Keys ?? null,
    b112BlockMemberDiversityShare: member?.diversityShare ?? null,
    b112BlockMemberDistinct: member?.distinct ?? null,
    b112BlockMemberRepeat: member?.repeatKeys ?? null,
    b112RepTargetDiversityShare: target?.diversityShare ?? null,
    b112RepTargetDistinct: target?.distinct ?? null,
    b112RepTargetRepeat: target?.repeatKeys ?? null,
    b112SanMemberDiversityShare: sanMember?.diversityShare ?? null,
    b112SanMemberDistinct: sanMember?.distinct ?? null,
    b112SanMemberRepeat: sanMember?.repeatKeys ?? null,
    b112AudAdminDiversityShare: admin?.diversityShare ?? null,
    b112AudAdminDistinct: admin?.distinct ?? null,
    b112AudAdminRepeat: admin?.repeatKeys ?? null,
    b112OverallAverageShare: overallKnown ? overall.averageShare : null,
    b112OverallHighestShare: overallKnown ? overall.highestShare : null,
    b112OverallUnknown: overallKnown ? overall.unknown : null,
  };
}
