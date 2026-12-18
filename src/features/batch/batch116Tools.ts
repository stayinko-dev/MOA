/**
 * Batch unit 116 (12 units in one PR): launch-gate closing, round 3.
 * No migration: reuses batch 115 rows plus referral, seed and
 * support counts. Steps that need an owner decision or a dashboard
 * action stay not-done; nothing here claims they are finished.
 * Anything unreadable stays null ("preparing"), never a fake zero.
 */
import {
  summarizeB114GateProgress, summarizeB114MasterSql,
  summarizeB114Placeholders,
} from './batch114Tools';
import type { B115Input } from './batch115Tools';

export type B116Input = B115Input & {
  referrals: number | null;
  seedGroups: number | null;
  seedMeetups: number | null;
  supportOpen: number | null;
  supportTotal: number | null;
};

const DAY_MS = 86_400_000;

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});

/** 1. Beta invite preparation: real referral rows plus the owner
 *  steps (invite list, message, feedback channel) still open. */
export function summarizeB116BetaInvite(input: B116Input) {
  const steps = [
    { id: 'referralRows', done: input.referrals !== null },
    { id: 'firstInvitee', done: (input.referrals ?? 0) > 0 },
    { id: 'inviteList', done: false },
    { id: 'inviteMessage', done: false },
    { id: 'feedbackChannel', done: false },
  ];
  return { ...checklist(steps), referrals: input.referrals };
}

/** 2. Seed groups/meetups: real is_seed counts. Zero seed rows is
 *  honest; unreadable (column not applied yet) stays null. */
export function summarizeB116Seed(input: B116Input) {
  const steps = [
    { id: 'seedGroups', done: (input.seedGroups ?? 0) > 0 },
    { id: 'seedMeetups', done: (input.seedMeetups ?? 0) > 0 },
    { id: 'concentrated', done: false },
    { id: 'hostsReady', done: false },
  ];
  return {
    ...checklist(steps),
    seedGroups: input.seedGroups, seedMeetups: input.seedMeetups,
    seedTotal: input.seedGroups === null || input.seedMeetups === null
      ? null : input.seedGroups + input.seedMeetups,
  };
}

/** 3. Support response preparation: real support request counts;
 *  support email and response-time promise are owner decisions. */
export function summarizeB116Support(input: B116Input) {
  const steps = [
    { id: 'supportTable', done: input.supportTotal !== null },
    { id: 'supportEmail', done: false },
    { id: 'responsePromise', done: false },
    { id: 'faqReady', done: false },
  ];
  return {
    ...checklist(steps),
    open: input.supportOpen, totalRequests: input.supportTotal,
  };
}

/** 4. Report handling SLA: pending reports by age. A pending
 *  report older than 3 days breaches the draft SLA. */
export const B116_REPORT_SLA_DAYS = 3;

export function summarizeB116ReportSla(
  rows: B116Input['reports'], now = new Date(),
) {
  if (rows === null) return null;
  const pending = rows.filter((r) => r.status === 'pending'
    || r.status === 'reviewing');
  const age = (iso: string) =>
    (now.getTime() - new Date(iso).getTime()) / DAY_MS;
  const breached = pending.filter(
    (r) => age(r.createdAt) > B116_REPORT_SLA_DAYS).length;
  const oldest = pending.length
    ? Math.max(0, Math.floor(Math.max(...pending.map((r) => age(r.createdAt)))))
    : null;
  return {
    pending: pending.length, breached, oldestDays: oldest,
    withinSla: breached === 0,
    handled: rows.length - pending.length,
  };
}

/** 5. Sanction policy preparation: real sanction rows; duration
 *  table and appeal path are owner/legal decisions, not done. */
export function summarizeB116SanctionPolicy(
  rows: B116Input['sanctions'], now = new Date(),
) {
  const steps = [
    { id: 'sanctionTable', done: rows !== null },
    { id: 'durationTable', done: false },
    { id: 'appealPath', done: false },
    { id: 'retentionPeriod', done: false },
  ];
  if (rows === null) {
    return { ...checklist(steps), active: null, totalRows: null, repeat: null };
  }
  const active = rows.filter((r) => r.revokedAt === null
    && (r.suspendedUntil === null
      || new Date(r.suspendedUntil).getTime() > now.getTime())).length;
  const byUser = new Map<string, number>();
  rows.forEach((r) => byUser.set(r.userId, (byUser.get(r.userId) ?? 0) + 1));
  const repeat = [...byUser.values()].filter((n) => n > 1).length;
  return { ...checklist(steps), active, totalRows: rows.length, repeat };
}

/** 6. Backup/restore preparation: readable probes are shown, but
 *  backup itself is a Supabase plan/dashboard matter, not proven
 *  from the client, so those steps stay not-done. */
export function summarizeB116Backup(input: B116Input) {
  const master = summarizeB114MasterSql(input.probes);
  const steps = [
    { id: 'tablesReadable', done: master.readable > 0 },
    { id: 'backupPlan', done: false },
    { id: 'restoreTest', done: false },
    { id: 'exportRoutine', done: false },
  ];
  return {
    ...checklist(steps),
    readable: master.readable, probes: master.total,
  };
}

/** 7. Admin two-factor preparation: owner dashboard steps only. */
export function summarizeB116Admin2fa() {
  return checklist([
    { id: 'supabase2fa', done: false },
    { id: 'github2fa', done: false },
    { id: 'recoveryCodes', done: false },
    { id: 'adminAccounts', done: false },
  ]);
}

/** 8. Captcha preparation: provider choice and keys are owner
 *  decisions; no captcha is connected yet. */
export function summarizeB116Captcha() {
  return checklist([
    { id: 'providerChoice', done: false },
    { id: 'siteKey', done: false },
    { id: 'secretKey', done: false },
    { id: 'signupTest', done: false },
  ]);
}

/** 9. Domain/Cloudflare preparation: beta runs on GitHub Pages;
 *  domain purchase and DNS are launch-time owner steps. */
export function summarizeB116Domain() {
  return checklist([
    { id: 'pagesLive', done: true },
    { id: 'domainBuy', done: false },
    { id: 'cloudflareDns', done: false },
    { id: 'robotsAuthoritative', done: false },
  ]);
}

/** 10. Native app preparation: web first; parity and identifiers
 *  are later work, stated honestly. */
export function summarizeB116Native() {
  return checklist([
    { id: 'webFirst', done: true },
    { id: 'parity', done: false },
    { id: 'identifiers', done: false },
    { id: 'artwork', done: false },
  ]);
}

/** 11. Store listing preparation: accounts, listing copy and
 *  review are owner steps after native parity. */
export function summarizeB116Store() {
  return checklist([
    { id: 'developerAccounts', done: false },
    { id: 'listingCopy', done: false },
    { id: 'screenshots', done: false },
    { id: 'reviewSubmit', done: false },
  ]);
}

/** 12. Launch-day checklist: derived from real gate, master SQL
 *  and placeholder state; the day itself is not claimed done. */
export function summarizeB116LaunchDay(input: B116Input) {
  const gates = summarizeB114GateProgress();
  const master = summarizeB114MasterSql(input.probes);
  const placeholders = summarizeB114Placeholders(input.policyDocs);
  const steps = [
    { id: 'masterSql', done: master.allMasterReady },
    { id: 'policyFilled', done: placeholders.clean },
    { id: 'gatesDone', done: gates.pending + gates.owner === 0 },
    { id: 'betaWalked', done: false },
    { id: 'announce', done: false },
  ];
  return {
    ...checklist(steps),
    gatesDone: gates.done, gatesRemaining: gates.pending + gates.owner,
    masterReady: master.masterReady,
    placeholders: placeholders.total,
  };
}

export type Batch116AdminMetrics = {
  b116InviteDone: number | null;
  b116Referrals: number | null;
  b116SeedTotal: number | null;
  b116SeedGroups: number | null;
  b116SeedMeetups: number | null;
  b116SupportOpen: number | null;
  b116SupportTotal: number | null;
  b116SlaPending: number | null;
  b116SlaBreached: number | null;
  b116SlaOldest: number | null;
  b116SanctionActive: number | null;
  b116SanctionTotal: number | null;
  b116BackupReadable: number | null;
  b116BackupDone: number | null;
  b116LaunchDone: number | null;
  b116LaunchTotal: number | null;
  b116GatesRemaining: number | null;
  b116Placeholders: number | null;
};

/** Count-only admin metrics; unreadable sources stay null. */
export function summarizeBatch116AdminMetrics(
  input: B116Input, now = new Date(),
): Batch116AdminMetrics {
  const invite = summarizeB116BetaInvite(input);
  const seed = summarizeB116Seed(input);
  const support = summarizeB116Support(input);
  const sla = summarizeB116ReportSla(input.reports, now);
  const sanction = summarizeB116SanctionPolicy(input.sanctions, now);
  const backup = summarizeB116Backup(input);
  const launch = summarizeB116LaunchDay(input);
  return {
    b116InviteDone: invite.done,
    b116Referrals: invite.referrals,
    b116SeedTotal: seed.seedTotal,
    b116SeedGroups: seed.seedGroups,
    b116SeedMeetups: seed.seedMeetups,
    b116SupportOpen: support.open,
    b116SupportTotal: support.totalRequests,
    b116SlaPending: sla?.pending ?? null,
    b116SlaBreached: sla?.breached ?? null,
    b116SlaOldest: sla?.oldestDays ?? null,
    b116SanctionActive: sanction.active,
    b116SanctionTotal: sanction.totalRows,
    b116BackupReadable: backup.readable,
    b116BackupDone: backup.done,
    b116LaunchDone: launch.done,
    b116LaunchTotal: launch.total,
    b116GatesRemaining: launch.gatesRemaining,
    b116Placeholders: launch.placeholders,
  };
}
