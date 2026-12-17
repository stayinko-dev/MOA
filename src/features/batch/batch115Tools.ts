/**
 * Batch unit 115 (12 units in one PR): launch-gate closing, round 2.
 * No migration: reuses batch 114 rows and published policy pages.
 * Device records (permission/signup/deletion results) live on this
 * device only and are never reported as server metrics. Anything
 * unreadable stays null ("preparing"), never a fake zero.
 */
import {
  B114_DELETE_STEPS, B114_SIGNUP_STEPS, B114_TWO_ACCOUNT_STEPS,
  summarizeB114AccountChecks, summarizeB114Beta,
  summarizeB114ErrorAccumulation, summarizeB114GateProgress,
  summarizeB114MasterSql, summarizeB114Placeholders,
  summarizeB114Push, summarizeB114RealData, summarizeB114Scheduled,
  type B114BetaEntry, type B114Input,
} from './batch114Tools';

export type B115Input = B114Input & {
  policyDocs: { id: string; text: string | null }[];
};

/** 3. Placeholder locations: which published page and line still
 *  carries a [출시 placeholder, so the owner can fill it in place.
 *  Only the location is reported, never surrounding personal text. */
export function summarizeB115PlaceholderLocations(
  docs: { id: string; text: string | null }[],
) {
  const rows = docs.map((doc) => {
    if (doc.text === null) return { id: doc.id, lines: null as number[] | null };
    const lines: number[] = [];
    doc.text.split('\n').forEach((line, index) => {
      if (line.includes('[출시')) lines.push(index + 1);
    });
    return { id: doc.id, lines };
  });
  const known = rows.filter((r) => r.lines !== null);
  return {
    rows,
    total: known.length
      ? known.reduce((sum, r) => sum + (r.lines?.length ?? 0), 0) : null,
    known: known.length, unknown: rows.length - known.length,
    clean: known.length === rows.length
      && known.every((r) => (r.lines?.length ?? 0) === 0),
  };
}

/** 4. Beta scenarios to walk through with a real account, in order. */
export const B115_BETA_SCENARIOS = [
  'guestLanding', 'signupMail', 'onboarding', 'homeExplore',
  'postComment', 'groupMeetup', 'challenge', 'messageReport',
  'adminCheck', 'accountDeletion',
] as const;

export function summarizeB115BetaScenarios(entries: B114BetaEntry[]) {
  const beta = summarizeB114Beta(entries);
  return {
    scenarios: B115_BETA_SCENARIOS.length,
    recorded: beta.total, passed: beta.passed, failed: beta.failed,
    passPercent: beta.passPercent,
    covered: Math.min(beta.total, B115_BETA_SCENARIOS.length),
  };
}

/** 5. Real-account verification summary from device-only records:
 *  account checklist, beta runs and the three result records. */
export function summarizeB115RealAccountSummary(input: {
  checks: Record<string, boolean>;
  beta: B114BetaEntry[];
  permission: B115Record;
  signup: B115Record;
  deletion: B115Record;
}) {
  const account = summarizeB114AccountChecks(input.checks);
  const beta = summarizeB114Beta(input.beta);
  const records = [
    summarizeB115Record(input.permission, B115_PERMISSION_STEPS),
    summarizeB115Record(input.signup, B115_SIGNUP_RECORD_STEPS),
    summarizeB115Record(input.deletion, B115_DELETE_RECORD_STEPS),
  ];
  const passed = records.reduce((sum, r) => sum + r.passed, 0);
  const failed = records.reduce((sum, r) => sum + r.failed, 0);
  const pending = records.reduce((sum, r) => sum + r.pending, 0);
  return {
    accountDone: account.done, accountTotal: account.total,
    accountPercent: account.percent,
    betaRuns: beta.total, betaPassed: beta.passed,
    recordPassed: passed, recordFailed: failed, recordPending: pending,
    allRecorded: pending === 0 && failed === 0,
  };
}

/** 6. Master SQL verification guidance: the master file ends with
 *  32 checks that must all read true in moa-development. Readable
 *  tables here are only an estimate, never proof it ran. */
export const B115_MASTER_CHECKS = 32;

export function summarizeB115MasterVerification(input: B115Input) {
  const master = summarizeB114MasterSql(input.probes);
  const placeholders = summarizeB114Placeholders(input.policyDocs);
  return {
    expectedChecks: B115_MASTER_CHECKS,
    masterReady: master.masterReady,
    masterBlocked: master.masterBlocked,
    masterUnknown: master.masterUnknown,
    masterPercent: master.masterPercent,
    allMasterReady: master.allMasterReady,
    placeholderTotal: placeholders.total,
    nextStep: master.allMasterReady ? 'verifyTrue' : 'runMaster',
  };
}

/** 7. Error accumulation alert criteria: when the admin should
 *  treat new error rows as an incident instead of background. */
export const B115_ERROR_ALERT = { last24h: 10, server24h: 3, last7d: 50 };

export function summarizeB115ErrorAlert(
  rows: B115Input['errors'], now = new Date(),
) {
  const errors = summarizeB114ErrorAccumulation(rows, now);
  if (errors === null || rows === null) return null;
  const dayMs = 86_400_000;
  const server24h = rows.filter((r) => r.kind === 'server'
    && now.getTime() - new Date(r.createdAt).getTime() < dayMs
    && now.getTime() >= new Date(r.createdAt).getTime()).length;
  const level = errors.last24h >= B115_ERROR_ALERT.last24h
    || server24h >= B115_ERROR_ALERT.server24h
    ? 'alert'
    : errors.last7d >= B115_ERROR_ALERT.last7d ? 'watch' : 'calm';
  return {
    total: errors.total, last24h: errors.last24h,
    last7d: errors.last7d, server24h,
    accumulating: errors.accumulating, level,
  };
}

export type B115Record = Record<string, 'pass' | 'fail'>;

/** 8-10. Device-only result records for the permission, signup and
 *  deletion walk-throughs. Unrecorded steps stay pending; nothing
 *  here claims a server verification. */
export function summarizeB115Record(
  record: B115Record, steps?: readonly string[],
) {
  const ids = steps ?? Object.keys(record);
  const passed = ids.filter((id) => record[id] === 'pass').length;
  const failed = ids.filter((id) => record[id] === 'fail').length;
  return {
    total: ids.length, passed, failed,
    pending: ids.length - passed - failed,
    percent: ids.length ? Math.round((passed / ids.length) * 100) : 0,
  };
}

export const B115_PERMISSION_STEPS = B114_TWO_ACCOUNT_STEPS;
export const B115_SIGNUP_RECORD_STEPS = B114_SIGNUP_STEPS;
export const B115_DELETE_RECORD_STEPS = B114_DELETE_STEPS;

/** 11. Push sending preparation checklist: what is done from real
 *  rows and what still needs the owner (VAPID keys, Edge Function). */
export function summarizeB115PushChecklist(input: B115Input) {
  const push = summarizeB114Push(input);
  const steps = [
    { id: 'table', done: input.pushCount !== null },
    { id: 'subscriptions', done: (input.pushCount ?? 0) > 0 },
    { id: 'vapidPublic', done: input.vapidConfigured },
    { id: 'vapidPrivate', done: false },
    { id: 'senderFunction', done: false },
    { id: 'receiptTest', done: false },
  ];
  return {
    steps, done: steps.filter((s) => s.done).length,
    total: steps.length, subscriptions: input.pushCount,
    vapidConfigured: input.vapidConfigured,
    baseDone: push.done,
  };
}

/** 12. Scheduled publishing checklist: due rows waiting mean the
 *  publisher schedule is not connected yet. */
export function summarizeB115ScheduledChecklist(
  rows: B115Input['scheduled'], now = new Date(),
) {
  const scheduled = summarizeB114Scheduled(rows, now);
  if (scheduled === null) return null;
  const steps = [
    { id: 'rowsReadable', done: true },
    { id: 'noDueWaiting', done: scheduled.due === 0 },
    { id: 'scheduleConnected', done: scheduled.due === 0 },
    { id: 'publishTest', done: false },
  ];
  return {
    steps, done: steps.filter((s) => s.done).length,
    total: steps.length,
    scheduled: scheduled.scheduled, due: scheduled.due,
    upcoming: scheduled.upcoming,
  };
}

export type Batch115AdminMetrics = {
  b115GateDone: number | null;
  b115GatePending: number | null;
  b115GatePercent: number | null;
  b115MasterReady: number | null;
  b115MasterBlocked: number | null;
  b115MasterPercent: number | null;
  b115ErrLast24h: number | null;
  b115ErrLast7d: number | null;
  b115ErrAlert: number | null;
  b115RealKnown: number | null;
  b115RealUnknown: number | null;
  b115RealRows: number | null;
  b115PushDone: number | null;
  b115PushSubs: number | null;
  b115PushVapid: number | null;
  b115SchedDue: number | null;
  b115SchedUpcoming: number | null;
  b115SchedTotal: number | null;
};

/** Count-only admin metrics. Device records and placeholder page
 *  fetches are not reported as server metrics. */
export function summarizeBatch115AdminMetrics(
  input: B115Input, now = new Date(),
): Batch115AdminMetrics {
  const gates = summarizeB114GateProgress();
  const master = summarizeB115MasterVerification(input);
  const alert = summarizeB115ErrorAlert(input.errors, now);
  const real = summarizeB114RealData(input);
  const push = summarizeB115PushChecklist(input);
  const scheduled = summarizeB115ScheduledChecklist(input.scheduled, now);
  return {
    b115GateDone: gates.done,
    b115GatePending: gates.pending + gates.owner,
    b115GatePercent: gates.donePercent,
    b115MasterReady: master.masterReady,
    b115MasterBlocked: master.masterBlocked,
    b115MasterPercent: master.masterPercent,
    b115ErrLast24h: alert?.last24h ?? null,
    b115ErrLast7d: alert?.last7d ?? null,
    b115ErrAlert: alert === null ? null : alert.level === 'alert' ? 1 : 0,
    b115RealKnown: real.known,
    b115RealUnknown: real.unknown,
    b115RealRows: real.totalRows,
    b115PushDone: push.done,
    b115PushSubs: push.subscriptions,
    b115PushVapid: push.vapidConfigured ? 1 : 0,
    b115SchedDue: scheduled?.due ?? null,
    b115SchedUpcoming: scheduled?.upcoming ?? null,
    b115SchedTotal: scheduled?.scheduled ?? null,
  };
}
