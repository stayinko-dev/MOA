/**
 * Batch unit 102: admin error route ranking, repeat-reported
 * members, report reason trend, sanction revocation status, audit
 * activity per admin and a weekly operations summary. No migration:
 * reuses the batch 99/101 rows (client_errors, reports,
 * member_sanctions, admin_audit_log, blocks). Anything unreadable
 * stays null ("preparing"), never a fake zero. Member and admin ids
 * are shortened before display; routes lose query strings and
 * id-like path segments.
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

/** Shorten an id for display: first 8 chars, never the whole id. */
export function maskId(id: string): string {
  return id.length > 8 ? `${id.slice(0, 8)}…` : id;
}

/** Route without query, with id-like segments folded to :id. */
export function maskRoute(route: string): string {
  const path = route.split('?')[0].split('#')[0];
  return path.split('/').map((segment) => (
    /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(segment)
    || /^[0-9a-f]{16,}$/i.test(segment)
    || /^\d+$/.test(segment) ? ':id' : segment
  )).join('/') || '/';
}

/** 1. Error route ranking: where errors happen, 7d vs prior 7d. */
export function summarizeB102ErrorRoutes(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byRoute = new Map<string, B99ErrorRow[]>();
  for (const row of rows) {
    const route = maskRoute(row.route);
    byRoute.set(route, [...(byRoute.get(route) ?? []), row]);
  }
  const ranked = [...byRoute.entries()]
    .map(([route, list]) => {
      const last7d = list.filter((r) => inWindow(r.createdAt, now, 0, 7)).length;
      const prior7d = list.filter((r) => inWindow(r.createdAt, now, 7, 14)).length;
      return {
        route,
        total: list.length,
        share: rows.length ? Math.round((list.length / rows.length) * 100) : 0,
        last7d,
        prior7d,
        direction: trendDirection(last7d, prior7d),
        kinds: new Set(list.map((r) => r.kind).filter(Boolean)).size,
        server: list.filter((r) => r.kind === 'server').length,
        latestAt: list.map((r) => r.createdAt).sort().at(-1) ?? null,
      };
    })
    .sort((a, b) => b.total - a.total || a.route.localeCompare(b.route));
  return {
    total: rows.length,
    routes: ranked.length,
    last7d: rows.filter((r) => inWindow(r.createdAt, now, 0, 7)).length,
    topShare: ranked[0]?.share ?? 0,
    rising: ranked.filter((r) => r.direction === 'up' || r.direction === 'new').length,
    ranked: ranked.slice(0, 8),
  };
}

/** 2. Repeat-reported members: profile-target reports per member.
 *  Only profile reports name a member; content reports are not
 *  attributed to an author here because the loaded rows do not
 *  carry one. */
export function summarizeB102RepeatReported(
  reports: B99ReportRow[] | null, now = new Date(),
) {
  if (reports === null) return null;
  const profile = reports.filter((r) => r.targetType === 'profile' && r.targetId);
  const byMember = new Map<string, B99ReportRow[]>();
  for (const row of profile) {
    byMember.set(row.targetId, [...(byMember.get(row.targetId) ?? []), row]);
  }
  const ranked = [...byMember.entries()]
    .map(([memberId, list]) => ({
      member: maskId(memberId),
      total: list.length,
      open: list.filter(
        (r) => r.status === 'open' || r.status === 'reviewing').length,
      last30d: list.filter((r) => inWindow(r.createdAt, now, 0, 30)).length,
      reasons: new Set(list.map((r) => r.reason).filter(Boolean)).size,
      latestAt: list.map((r) => r.createdAt).sort().at(-1) ?? null,
    }))
    .sort((a, b) => b.total - a.total || b.open - a.open);
  return {
    profileReports: profile.length,
    members: ranked.length,
    repeat3: ranked.filter((r) => r.total >= 3).length,
    repeat5: ranked.filter((r) => r.total >= 5).length,
    maxReports: ranked[0]?.total ?? 0,
    openOnRepeat: ranked.filter((r) => r.total >= 3)
      .reduce((sum, r) => sum + r.open, 0),
    ranked: ranked.slice(0, 8),
  };
}

/** 3. Report reason trend: 14d vs prior 14d per reason. */
export function summarizeB102ReasonTrend(
  reports: B99ReportRow[] | null, now = new Date(),
) {
  if (reports === null) return null;
  const reasons = [...new Set(reports.map((r) => r.reason).filter(Boolean))];
  const rows = reasons.map((reason) => {
    const list = reports.filter((r) => r.reason === reason);
    const last14 = list.filter((r) => inWindow(r.createdAt, now, 0, 14)).length;
    const prior14 = list.filter((r) => inWindow(r.createdAt, now, 14, 28)).length;
    const open = list.filter(
      (r) => r.status === 'open' || r.status === 'reviewing').length;
    return {
      reason, total: list.length, last14, prior14,
      direction: trendDirection(last14, prior14), open,
      openShare: list.length ? Math.round((open / list.length) * 100) : 0,
    };
  }).sort((a, b) => b.last14 - a.last14 || b.total - a.total);
  const last14 = reports.filter((r) => inWindow(r.createdAt, now, 0, 14)).length;
  const prior14 = reports.filter((r) => inWindow(r.createdAt, now, 14, 28)).length;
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

/** 4. Sanction revocation status: revoked vs still in force.
 *  "Expired, not revoked" rows ended by time but were never
 *  explicitly lifted; they are counted separately, not as active. */
export function summarizeB102Revocations(
  rows: B99SanctionRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const revoked = rows.filter((r) => r.revokedAt);
  const active = rows.filter((r) => !r.revokedAt && (!r.suspendedUntil
    || new Date(r.suspendedUntil).getTime() > now.getTime()));
  const expiredOpen = rows.filter((r) => !r.revokedAt && r.suspendedUntil
    && new Date(r.suspendedUntil).getTime() <= now.getTime());
  const revokeDays = revoked
    .map((r) => (new Date(r.revokedAt!).getTime()
      - new Date(r.createdAt).getTime()) / DAY_MS)
    .filter((d) => Number.isFinite(d) && d >= 0)
    .sort((a, b) => a - b);
  const revokedByMember = new Map<string, number>();
  for (const row of revoked) {
    revokedByMember.set(row.userId, (revokedByMember.get(row.userId) ?? 0) + 1);
  }
  return {
    total: rows.length,
    revoked: revoked.length,
    revokedShare: rows.length
      ? Math.round((revoked.length / rows.length) * 100) : 0,
    revoked7d: revoked.filter(
      (r) => inWindow(r.revokedAt!, now, 0, 7)).length,
    revoked28d: revoked.filter(
      (r) => inWindow(r.revokedAt!, now, 0, 28)).length,
    medianDaysToRevoke: revokeDays.length
      ? Math.round(revokeDays[Math.floor(revokeDays.length / 2)] * 10) / 10
      : null,
    active: active.length,
    activePermanent: active.filter((r) => !r.suspendedUntil).length,
    expiredNotRevoked: expiredOpen.length,
    repeatRevokedMembers: [...revokedByMember.values()]
      .filter((count) => count >= 2).length,
  };
}

/** 5. Audit activity per admin: who did how much, 14d vs prior. */
export function summarizeB102AuditByAdmin(
  rows: B99AuditRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const byAdmin = new Map<string, B99AuditRow[]>();
  for (const row of rows) {
    if (!row.adminId) continue;
    byAdmin.set(row.adminId, [...(byAdmin.get(row.adminId) ?? []), row]);
  }
  const ranked = [...byAdmin.entries()]
    .map(([adminId, list]) => {
      const last14 = list.filter((r) => inWindow(r.createdAt, now, 0, 14));
      const prior14 = list.filter(
        (r) => inWindow(r.createdAt, now, 14, 28)).length;
      const prefixes = new Map<string, number>();
      for (const row of last14) {
        const prefix = row.action.split('.')[0] || row.action;
        prefixes.set(prefix, (prefixes.get(prefix) ?? 0) + 1);
      }
      const topPrefix = [...prefixes.entries()]
        .sort((a, b) => b[1] - a[1])[0];
      return {
        admin: maskId(adminId),
        total: list.length,
        last14: last14.length,
        prior14,
        direction: trendDirection(last14.length, prior14),
        actionKinds: new Set(list.map((r) => r.action).filter(Boolean)).size,
        topPrefix: topPrefix ? `${topPrefix[0]} ${topPrefix[1]}` : '',
        latestAt: list.map((r) => r.createdAt).sort().at(-1) ?? null,
      };
    })
    .sort((a, b) => b.last14 - a.last14 || b.total - a.total);
  return {
    total: rows.length,
    admins: ranked.length,
    active14d: ranked.filter((r) => r.last14 > 0).length,
    last14: rows.filter((r) => inWindow(r.createdAt, now, 0, 14)).length,
    topShare14d: ranked[0] && rows.length
      ? Math.round((ranked[0].last14
        / Math.max(1, rows.filter(
          (r) => inWindow(r.createdAt, now, 0, 14)).length)) * 100)
      : 0,
    ranked: ranked.slice(0, 8),
  };
}

/** 6. Weekly operations summary: this 7d vs prior 7d per source.
 *  A source that cannot be read stays null, never a fake zero. */
export function summarizeB102WeeklyOps(input: {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
}, now = new Date()) {
  const week = <T extends { createdAt: string }>(rows: T[] | null) => (
    rows === null ? null : {
      thisWeek: rows.filter((r) => inWindow(r.createdAt, now, 0, 7)).length,
      priorWeek: rows.filter((r) => inWindow(r.createdAt, now, 7, 14)).length,
    });
  const errors = week(input.errors);
  const reports = week(input.reports);
  const sanctions = week(input.sanctions);
  const audit = week(input.audit);
  const blocks = week(input.blocks);
  const revokedThisWeek = input.sanctions === null ? null
    : input.sanctions.filter(
      (r) => r.revokedAt && inWindow(r.revokedAt, now, 0, 7)).length;
  const openReports = input.reports === null ? null : input.reports.filter(
    (r) => r.status === 'open' || r.status === 'reviewing').length;
  const activeSanctions = input.sanctions === null ? null
    : input.sanctions.filter((r) => !r.revokedAt && (!r.suspendedUntil
      || new Date(r.suspendedUntil).getTime() > now.getTime())).length;
  const attention = [
    (errors?.thisWeek ?? 0) > 0,
    (openReports ?? 0) > 0,
    (reports?.thisWeek ?? 0) > (reports?.priorWeek ?? 0),
  ].filter(Boolean).length;
  return {
    errors, reports, sanctions, audit, blocks,
    revokedThisWeek, openReports, activeSanctions, attention,
    readableSources: [errors, reports, sanctions, audit, blocks]
      .filter((source) => source !== null).length,
  };
}

export type Batch102AdminMetrics = {
  b102ErrorRoutesTotal: number | null;
  b102ErrorRoutesKinds: number | null;
  b102ErrorRoutesTopShare: number | null;
  b102RepeatMembers: number | null;
  b102Repeat3: number | null;
  b102RepeatMax: number | null;
  b102ReasonTrend14d: number | null;
  b102ReasonTrendPrior14d: number | null;
  b102ReasonTrendKinds: number | null;
  b102RevokeTotal: number | null;
  b102Revoke7d: number | null;
  b102RevokeExpiredOpen: number | null;
  b102AuditAdmins: number | null;
  b102AuditActive14d: number | null;
  b102AuditTopShare14d: number | null;
  b102WeeklyErrors: number | null;
  b102WeeklyReports: number | null;
  b102WeeklyAttention: number | null;
};

export const BATCH102_ADMIN_UNAVAILABLE: Batch102AdminMetrics = {
  b102ErrorRoutesTotal: null, b102ErrorRoutesKinds: null,
  b102ErrorRoutesTopShare: null, b102RepeatMembers: null,
  b102Repeat3: null, b102RepeatMax: null,
  b102ReasonTrend14d: null, b102ReasonTrendPrior14d: null,
  b102ReasonTrendKinds: null, b102RevokeTotal: null,
  b102Revoke7d: null, b102RevokeExpiredOpen: null,
  b102AuditAdmins: null, b102AuditActive14d: null,
  b102AuditTopShare14d: null, b102WeeklyErrors: null,
  b102WeeklyReports: null, b102WeeklyAttention: null,
};

export function summarizeBatch102AdminMetrics(input: {
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: B101BlockRow[] | null;
}, now = new Date()): Batch102AdminMetrics {
  const routes = summarizeB102ErrorRoutes(input.errors, now);
  const repeat = summarizeB102RepeatReported(input.reports, now);
  const reasons = summarizeB102ReasonTrend(input.reports, now);
  const revocations = summarizeB102Revocations(input.sanctions, now);
  const byAdmin = summarizeB102AuditByAdmin(input.audit, now);
  const weekly = summarizeB102WeeklyOps(input, now);
  return {
    b102ErrorRoutesTotal: routes?.total ?? null,
    b102ErrorRoutesKinds: routes?.routes ?? null,
    b102ErrorRoutesTopShare: routes?.topShare ?? null,
    b102RepeatMembers: repeat?.members ?? null,
    b102Repeat3: repeat?.repeat3 ?? null,
    b102RepeatMax: repeat?.maxReports ?? null,
    b102ReasonTrend14d: reasons?.last14 ?? null,
    b102ReasonTrendPrior14d: reasons?.prior14 ?? null,
    b102ReasonTrendKinds: reasons?.kinds ?? null,
    b102RevokeTotal: revocations?.revoked ?? null,
    b102Revoke7d: revocations?.revoked7d ?? null,
    b102RevokeExpiredOpen: revocations?.expiredNotRevoked ?? null,
    b102AuditAdmins: byAdmin?.admins ?? null,
    b102AuditActive14d: byAdmin?.active14d ?? null,
    b102AuditTopShare14d: byAdmin?.topShare14d ?? null,
    b102WeeklyErrors: weekly.errors?.thisWeek ?? null,
    b102WeeklyReports: weekly.reports?.thisWeek ?? null,
    b102WeeklyAttention: weekly.readableSources ? weekly.attention : null,
  };
}
