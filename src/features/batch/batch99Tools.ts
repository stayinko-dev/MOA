/**
 * Batch unit 99: admin error records, security checks, audit log,
 * content action queue, member sanctions and table connection probes.
 * No migration: reads the existing client_errors, admin_audit_log,
 * reports, member_sanctions and blocks tables. Anything unreadable
 * stays null ("preparing"), never a fake zero. Error messages are
 * masked again here even though the reporter scrubs them client-side.
 */

const DAY_MS = 86_400_000;

export type B99ErrorRow = {
  id: string; kind: string; message: string; route: string;
  appVersion: string; createdAt: string;
};
export type B99AuditRow = {
  id: string; adminId: string; action: string; targetType: string;
  targetId: string | null; createdAt: string;
};
export type B99ReportRow = {
  id: string; targetType: string; targetId: string; reason: string;
  status: string; createdAt: string;
};
export type B99SanctionRow = {
  id: string; userId: string; reason: string; createdAt: string;
  suspendedUntil: string | null; revokedAt: string | null;
};
export type B99Probe = { id: string; table: string; readable: boolean | null };

/** Mask emails, phone-like runs, tokens and long ids in error text. */
export function maskSensitive(text: string): string {
  return text
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '[id]')
    .replace(/\b(?:eyJ|sk-|ghp_|sbp_)[A-Za-z0-9._-]+/g, '[token]')
    .replace(/\+?\d[\d\s-]{7,}\d/g, '[number]')
    .slice(0, 300);
}

function topCounts(values: string[], limit = 5): { key: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const value of values) {
    if (!value) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, limit);
}

/** 1. Error record viewer summary: kind, recency, frequency, routes. */
export function summarizeB99Errors(rows: B99ErrorRow[] | null, now = new Date()) {
  if (rows === null) return null;
  const t = now.getTime();
  const at = (row: B99ErrorRow) => new Date(row.createdAt).getTime();
  return {
    total: rows.length,
    last24h: rows.filter((r) => t - at(r) <= DAY_MS).length,
    last7d: rows.filter((r) => t - at(r) <= 7 * DAY_MS).length,
    server: rows.filter((r) => r.kind === 'server').length,
    byKind: topCounts(rows.map((r) => r.kind), 6),
    topMessages: topCounts(rows.map((r) => maskSensitive(r.message))),
    topRoutes: topCounts(rows.map((r) => r.route.split('?')[0])),
    latestAt: rows.length
      ? new Date(Math.max(...rows.map(at))).toISOString() : null,
  };
}

export type B99SecurityInput = {
  openReports: number | null;
  reviewingReports: number | null;
  blocks: number | null;
  activeSanctions: number | null;
  errors24h: number | null;
  auditReadable: boolean | null;
  sanctionsReadable: boolean | null;
  errorsReadable: boolean | null;
};

/** 2. Security check panel: each line is ok, attention or unknown.
 *  RLS itself cannot be proven from the client, so permission lines
 *  report table readability only and say so in the panel copy. */
export function summarizeB99Security(input: B99SecurityInput) {
  const line = (key: string, value: number | null, attention: boolean) => ({
    key, value,
    status: value === null ? 'unknown' as const
      : attention ? 'attention' as const : 'ok' as const,
  });
  const readable = (key: string, value: boolean | null) => ({
    key, value: value === null ? null : value ? 1 : 0,
    status: value === null ? 'unknown' as const
      : value ? 'ok' as const : 'attention' as const,
  });
  return [
    line('openReports', input.openReports, (input.openReports ?? 0) > 0),
    line('reviewingReports', input.reviewingReports, false),
    line('blocks', input.blocks, false),
    line('activeSanctions', input.activeSanctions, false),
    line('errors24h', input.errors24h, (input.errors24h ?? 0) > 0),
    readable('auditReadable', input.auditReadable),
    readable('sanctionsReadable', input.sanctionsReadable),
    readable('errorsReadable', input.errorsReadable),
  ];
}

/** 3. Audit log viewer: filter by action prefix and free text. */
export function filterB99Audit(
  rows: B99AuditRow[], actionPrefix: string, search: string,
): B99AuditRow[] {
  const term = search.trim().toLowerCase();
  return rows.filter((row) => (
    (!actionPrefix || row.action.startsWith(actionPrefix))
    && (!term || row.action.toLowerCase().includes(term)
      || row.targetType.toLowerCase().includes(term)
      || (row.targetId ?? '').toLowerCase().includes(term))
  ));
}

export function summarizeB99Audit(rows: B99AuditRow[] | null, now = new Date()) {
  if (rows === null) return null;
  const t = now.getTime();
  return {
    total: rows.length,
    last7d: rows.filter(
      (r) => t - new Date(r.createdAt).getTime() <= 7 * DAY_MS).length,
    admins: new Set(rows.map((r) => r.adminId)).size,
    byAction: topCounts(rows.map((r) => r.action), 8),
  };
}

/** 4. Content action queue: open work grouped by target, oldest first. */
export function summarizeB99ContentQueue(
  rows: B99ReportRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const open = rows.filter((r) => r.status === 'open' || r.status === 'reviewing');
  const targets = new Map<string, B99ReportRow[]>();
  for (const row of open) {
    const key = `${row.targetType}:${row.targetId}`;
    targets.set(key, [...(targets.get(key) ?? []), row]);
  }
  const queue = [...targets.values()]
    .map((group) => ({
      targetType: group[0].targetType,
      targetId: group[0].targetId,
      reports: group.length,
      reasons: topCounts(group.map((r) => r.reason), 3),
      oldestAt: group.map((r) => r.createdAt).sort()[0],
      reviewing: group.some((r) => r.status === 'reviewing'),
    }))
    .sort((a, b) => b.reports - a.reports
      || a.oldestAt.localeCompare(b.oldestAt));
  const oldest = open.length
    ? Math.min(...open.map((r) => new Date(r.createdAt).getTime())) : null;
  return {
    openReports: open.length,
    openTargets: queue.length,
    repeatTargets: queue.filter((q) => q.reports >= 2).length,
    oldestOpenDays: oldest === null ? null
      : Math.floor((now.getTime() - oldest) / DAY_MS),
    byType: topCounts(open.map((r) => r.targetType), 6),
    queue: queue.slice(0, 10),
  };
}

/** 5. Member sanction status: active, expiring, repeat, report load. */
export function summarizeB99Sanctions(
  rows: B99SanctionRow[] | null,
  reports: B99ReportRow[] | null,
  now = new Date(),
) {
  if (rows === null) return null;
  const t = now.getTime();
  const active = rows.filter((r) => !r.revokedAt
    && (!r.suspendedUntil || new Date(r.suspendedUntil).getTime() > t));
  const perMember = topCounts(rows.map((r) => r.userId), 1000);
  const profileReports = (reports ?? []).filter((r) => r.targetType === 'profile');
  return {
    total: rows.length,
    active: active.length,
    activeMembers: new Set(active.map((r) => r.userId)).size,
    permanent: active.filter((r) => !r.suspendedUntil).length,
    expiring7d: active.filter((r) => r.suspendedUntil
      && new Date(r.suspendedUntil).getTime() - t <= 7 * DAY_MS).length,
    revoked: rows.filter((r) => r.revokedAt).length,
    repeatMembers: perMember.filter((m) => m.count >= 2).length,
    profileReports: reports === null ? null : profileReports.length,
    reportedMembers: reports === null ? null
      : new Set(profileReports.map((r) => r.targetId)).size,
    recent: [...rows]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10),
  };
}

/** Tables the master combined SQL creates or extends; readability of
 *  all of them is the best client-side estimate that it was applied. */
export const B99_MASTER_TABLES = [
  'event_attendance', 'communities', 'push_subscriptions',
  'client_errors', 'community_posts', 'notification_preferences',
  'challenge_checkins', 'profiles', 'posts',
] as const;

/** 6. Connection probes: per-table readability plus master estimate. */
export function summarizeB99Probes(probes: B99Probe[]) {
  const known = probes.filter((p) => p.readable !== null);
  const master = probes.filter(
    (p) => (B99_MASTER_TABLES as readonly string[]).includes(p.table));
  const masterKnown = master.filter((p) => p.readable !== null);
  return {
    readable: known.filter((p) => p.readable).length,
    known: known.length,
    total: probes.length,
    unreadable: probes.filter((p) => p.readable === false)
      .map((p) => p.table),
    masterReadable: masterKnown.filter((p) => p.readable).length,
    masterKnown: masterKnown.length,
    masterTotal: master.length,
    masterLikelyApplied: masterKnown.length === B99_MASTER_TABLES.length
      && masterKnown.every((p) => p.readable),
  };
}

export type Batch99AdminMetrics = {
  b99Errors24h: number | null;
  b99Errors7d: number | null;
  b99ErrorKinds: number | null;
  b99OpenReports: number | null;
  b99Blocks: number | null;
  b99ActiveSanctions: number | null;
  b99Audit7d: number | null;
  b99AuditActions: number | null;
  b99AuditAdmins: number | null;
  b99QueueTargets: number | null;
  b99QueueRepeat: number | null;
  b99QueueOldestDays: number | null;
  b99SanctionMembers: number | null;
  b99SanctionRepeat: number | null;
  b99SanctionExpiring7d: number | null;
  b99TablesReadable: number | null;
  b99TablesKnown: number | null;
  b99MasterReadable: number | null;
};

export const BATCH99_ADMIN_UNAVAILABLE: Batch99AdminMetrics = {
  b99Errors24h: null, b99Errors7d: null, b99ErrorKinds: null,
  b99OpenReports: null, b99Blocks: null, b99ActiveSanctions: null,
  b99Audit7d: null, b99AuditActions: null, b99AuditAdmins: null,
  b99QueueTargets: null, b99QueueRepeat: null, b99QueueOldestDays: null,
  b99SanctionMembers: null, b99SanctionRepeat: null,
  b99SanctionExpiring7d: null, b99TablesReadable: null,
  b99TablesKnown: null, b99MasterReadable: null,
};

export function summarizeBatch99AdminMetrics(input: {
  errors: B99ErrorRow[] | null;
  audit: B99AuditRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  blocks: number | null;
  probes: B99Probe[];
}, now = new Date()): Batch99AdminMetrics {
  const errors = summarizeB99Errors(input.errors, now);
  const audit = summarizeB99Audit(input.audit, now);
  const queue = summarizeB99ContentQueue(input.reports, now);
  const sanctions = summarizeB99Sanctions(input.sanctions, input.reports, now);
  const probes = summarizeB99Probes(input.probes);
  return {
    b99Errors24h: errors?.last24h ?? null,
    b99Errors7d: errors?.last7d ?? null,
    b99ErrorKinds: errors?.byKind.length ?? null,
    b99OpenReports: queue?.openReports ?? null,
    b99Blocks: input.blocks,
    b99ActiveSanctions: sanctions?.active ?? null,
    b99Audit7d: audit?.last7d ?? null,
    b99AuditActions: audit?.byAction.length ?? null,
    b99AuditAdmins: audit?.admins ?? null,
    b99QueueTargets: queue?.openTargets ?? null,
    b99QueueRepeat: queue?.repeatTargets ?? null,
    b99QueueOldestDays: queue?.oldestOpenDays ?? null,
    b99SanctionMembers: sanctions?.activeMembers ?? null,
    b99SanctionRepeat: sanctions?.repeatMembers ?? null,
    b99SanctionExpiring7d: sanctions?.expiring7d ?? null,
    b99TablesReadable: probes.known ? probes.readable : null,
    b99TablesKnown: probes.known ? probes.known : null,
    b99MasterReadable: probes.masterKnown ? probes.masterReadable : null,
  };
}
