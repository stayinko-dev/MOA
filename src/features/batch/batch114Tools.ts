/**
 * Batch unit 114 (12 units in one PR): launch-gate closing panels.
 * No migration: reuses batch 99/101 rows plus push subscription and
 * scheduled-post counts, and counts policy placeholders from the
 * published policy pages. Anything unreadable stays null
 * ("preparing"), never a fake zero. Checklist and beta records are
 * device-only and say so; they never claim a server verification.
 */
import type {
  B99AuditRow, B99ErrorRow, B99Probe, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import { LAUNCH_GATES, summarizeLaunchReadiness } from './batch21Tools';

const DAY_MS = 86_400_000;
const ageDays = (iso: string, now: Date) =>
  (now.getTime() - new Date(iso).getTime()) / DAY_MS;
const inDays = (iso: string, now: Date, days: number) => {
  const age = ageDays(iso, now);
  return Number.isFinite(age) && age >= 0 && age < days;
};

/** Tables that only exist after the master combined SQL. */
export const B114_MASTER_TABLES = [
  'client_errors', 'admin_audit_log', 'member_sanctions',
  'push_subscriptions', 'notification_preferences',
] as const;

export type B114ScheduledRow = {
  scheduledAt: string | null; status: string;
};

export type B114Input = {
  probes: B99Probe[];
  errors: B99ErrorRow[] | null;
  reports: B99ReportRow[] | null;
  sanctions: B99SanctionRow[] | null;
  audit: B99AuditRow[] | null;
  blocks: number | null;
  pushCount: number | null;
  scheduled: B114ScheduledRow[] | null;
  vapidConfigured: boolean;
};

/** 1. Master SQL readiness: per-table readable state at a glance.
 *  Readability is an estimate from the client, not proof the SQL
 *  ran; the panel copy says so. */
export function summarizeB114MasterSql(probes: B99Probe[]) {
  const byTable = new Map(probes.map((p) => [p.table, p.readable]));
  const master = B114_MASTER_TABLES.map((table) => ({
    table, readable: byTable.get(table) ?? null,
  }));
  const ready = master.filter((m) => m.readable === true).length;
  const blocked = master.filter((m) => m.readable === false).length;
  return {
    total: probes.length,
    readable: probes.filter((p) => p.readable === true).length,
    master, masterReady: ready, masterBlocked: blocked,
    masterUnknown: master.length - ready - blocked,
    masterPercent: Math.round((ready / master.length) * 100),
    allMasterReady: ready === master.length,
  };
}

/** 2. Error accumulation: are records actually piling up yet? */
export function summarizeB114ErrorAccumulation(
  rows: B99ErrorRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const times = rows.map((r) => new Date(r.createdAt).getTime())
    .filter(Number.isFinite);
  return {
    total: rows.length,
    last24h: rows.filter((r) => inDays(r.createdAt, now, 1)).length,
    last7d: rows.filter((r) => inDays(r.createdAt, now, 7)).length,
    server: rows.filter((r) => r.kind === 'server').length,
    latestAgeDays: times.length
      ? Math.max(0, Math.floor((now.getTime() - Math.max(...times)) / DAY_MS))
      : null,
    accumulating: rows.some((r) => inDays(r.createdAt, now, 7)),
  };
}

export const B114_ACCOUNT_CHECKS = [
  'signupMail', 'mailReturn', 'loginLogout', 'passwordReset',
  'onboardingSave', 'postComment', 'groupMeetup', 'challengeCheckin',
  'messageReportBlock', 'accountDeletion',
] as const;

/** 3. Real-account checklist progress from device-only records. */
export function summarizeB114AccountChecks(
  checks: Record<string, boolean>,
) {
  const items = B114_ACCOUNT_CHECKS.map((id) => ({
    id, done: checks[id] === true,
  }));
  const done = items.filter((i) => i.done).length;
  return {
    items, done, total: items.length,
    percent: Math.round((done / items.length) * 100),
  };
}

/** 4. Policy placeholder count from published page texts. A page
 *  that could not be fetched stays null, never zero. */
export function summarizeB114Placeholders(
  docs: { id: string; text: string | null }[],
) {
  const rows = docs.map((doc) => ({
    id: doc.id,
    count: doc.text === null
      ? null : (doc.text.match(/\[출시/g) ?? []).length,
  }));
  const known = rows.filter((r) => r.count !== null);
  return {
    rows,
    total: known.length
      ? known.reduce((sum, r) => sum + (r.count ?? 0), 0) : null,
    known: known.length, unknown: rows.length - known.length,
    clean: known.length === rows.length
      && known.every((r) => r.count === 0),
  };
}

/** 5. Launch gate progress, same gates as the readiness panel. */
export function summarizeB114GateProgress() {
  const summary = summarizeLaunchReadiness(LAUNCH_GATES);
  return {
    ...summary,
    remainingIds: summary.remaining.map((g) => `${g.id}:${g.state}`),
  };
}

export type B114BetaEntry = { at: string; pass: boolean };

/** 6. Beta test records kept on this device only. */
export function summarizeB114Beta(entries: B114BetaEntry[]) {
  const valid = entries.filter(
    (e) => Number.isFinite(new Date(e.at).getTime()));
  const passed = valid.filter((e) => e.pass).length;
  return {
    total: valid.length, passed, failed: valid.length - passed,
    passPercent: valid.length
      ? Math.round((passed / valid.length) * 100) : null,
    latestAt: valid.length
      ? valid.map((e) => e.at).sort().at(-1) ?? null : null,
  };
}

export const B114_TWO_ACCOUNT_STEPS = [
  'makeTwo', 'postAsA', 'checkAsB', 'reportBlock', 'adminCheck',
  'recordResult',
] as const;

/** 7. Two-account permission test guide state: which security
 *  tables are readable decides what can be checked today. */
export function summarizeB114TwoAccount(probes: B99Probe[]) {
  const byTable = new Map(probes.map((p) => [p.table, p.readable]));
  const security = ['reports', 'blocks', 'member_sanctions',
    'admin_audit_log'].map((table) => ({
    table, readable: byTable.get(table) ?? null,
  }));
  return {
    steps: B114_TWO_ACCOUNT_STEPS.length,
    security,
    readyTables: security.filter((s) => s.readable === true).length,
    blockedTables: security.filter((s) => s.readable === false).length,
  };
}

export const B114_SIGNUP_STEPS = [
  'signup', 'checkMail', 'resend', 'mailLink', 'completePopup',
  'loginAfter',
] as const;

/** 8. Signup and mail-confirmation flow check state. */
export function summarizeB114SignupFlow(probes: B99Probe[]) {
  const byTable = new Map(probes.map((p) => [p.table, p.readable]));
  return {
    steps: B114_SIGNUP_STEPS.length,
    profilesReadable: byTable.get('profiles') ?? null,
    notificationsReadable: byTable.get('notifications') ?? null,
  };
}

export const B114_DELETE_STEPS = [
  'disposable', 'requestDelete', 'confirmDialog', 'signedOut',
  'loginBlocked', 'dataGone',
] as const;

/** 9. Account deletion flow check state. */
export function summarizeB114DeleteFlow(input: B114Input) {
  return {
    steps: B114_DELETE_STEPS.length,
    auditReadable: input.audit !== null,
    auditRows: input.audit?.length ?? null,
  };
}

/** 10. Admin real-data numbers: what reads real rows today. */
export function summarizeB114RealData(input: B114Input) {
  const sources = [
    { id: 'errors', rows: input.errors?.length ?? null },
    { id: 'reports', rows: input.reports?.length ?? null },
    { id: 'sanctions', rows: input.sanctions?.length ?? null },
    { id: 'audit', rows: input.audit?.length ?? null },
    { id: 'blocks', rows: input.blocks },
  ];
  const known = sources.filter((s) => s.rows !== null);
  return {
    sources, known: known.length,
    unknown: sources.length - known.length,
    totalRows: known.length
      ? known.reduce((sum, s) => sum + (s.rows ?? 0), 0) : null,
  };
}

/** 11. Push readiness: table, subscriptions, VAPID public key.
 *  Actual receipt still needs the sending Edge Function. */
export function summarizeB114Push(input: B114Input) {
  const steps = [
    { id: 'table', done: input.pushCount !== null },
    { id: 'subscriptions', done: (input.pushCount ?? 0) > 0 },
    { id: 'vapid', done: input.vapidConfigured },
  ];
  return {
    steps, done: steps.filter((s) => s.done).length,
    total: steps.length, subscriptions: input.pushCount,
    vapidConfigured: input.vapidConfigured,
  };
}

/** 12. Scheduled publishing readiness: due rows waiting for the
 *  publisher schedule, which SQL alone does not run. */
export function summarizeB114Scheduled(
  rows: B114ScheduledRow[] | null, now = new Date(),
) {
  if (rows === null) return null;
  const scheduled = rows.filter((r) => r.status === 'scheduled');
  const due = scheduled.filter((r) => r.scheduledAt
    && new Date(r.scheduledAt).getTime() <= now.getTime());
  const upcoming = scheduled.filter((r) => r.scheduledAt
    && new Date(r.scheduledAt).getTime() > now.getTime());
  return {
    total: rows.length, scheduled: scheduled.length,
    due: due.length, upcoming: upcoming.length,
    overdue: due.length,
  };
}

export type Batch114AdminMetrics = {
  b114MasterReady: number | null;
  b114MasterBlocked: number | null;
  b114MasterPercent: number | null;
  b114ErrTotal: number | null;
  b114ErrLast7d: number | null;
  b114ErrAccumulating: number | null;
  b114GateDone: number | null;
  b114GatePending: number | null;
  b114GatePercent: number | null;
  b114RealKnown: number | null;
  b114RealUnknown: number | null;
  b114RealRows: number | null;
  b114PushDone: number | null;
  b114PushSubs: number | null;
  b114PushVapid: number | null;
  b114SchedDue: number | null;
  b114SchedUpcoming: number | null;
  b114SchedTotal: number | null;
};

/** Count-only admin metrics. Device-only checklist/beta records and
 *  policy placeholder fetches are not reported as server metrics. */
export function summarizeBatch114AdminMetrics(
  input: B114Input, now = new Date(),
): Batch114AdminMetrics {
  const master = summarizeB114MasterSql(input.probes);
  const errors = summarizeB114ErrorAccumulation(input.errors, now);
  const gates = summarizeB114GateProgress();
  const real = summarizeB114RealData(input);
  const push = summarizeB114Push(input);
  const scheduled = summarizeB114Scheduled(input.scheduled, now);
  return {
    b114MasterReady: master.masterReady,
    b114MasterBlocked: master.masterBlocked,
    b114MasterPercent: master.masterPercent,
    b114ErrTotal: errors?.total ?? null,
    b114ErrLast7d: errors?.last7d ?? null,
    b114ErrAccumulating: errors === null
      ? null : errors.accumulating ? 1 : 0,
    b114GateDone: gates.done,
    b114GatePending: gates.pending + gates.owner,
    b114GatePercent: gates.donePercent,
    b114RealKnown: real.known,
    b114RealUnknown: real.unknown,
    b114RealRows: real.totalRows,
    b114PushDone: push.done,
    b114PushSubs: push.subscriptions,
    b114PushVapid: push.vapidConfigured ? 1 : 0,
    b114SchedDue: scheduled?.due ?? null,
    b114SchedUpcoming: scheduled?.upcoming ?? null,
    b114SchedTotal: scheduled?.scheduled ?? null,
  };
}
