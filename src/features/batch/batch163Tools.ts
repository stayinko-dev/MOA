/**
 * Batch unit 163 (12 units in one PR): docs refresh
 * (PR #245) and operations execution readiness. Master
 * SQL applied 2026-12-18, 32 checks true. No migration,
 * no payment or social-login work: counts only,
 * unreadable stays null. Operations execution stays
 * blocked until actually run, never faked. Bodies, ids
 * and personal data never shown.
 */
import type { B160Input } from './batch160Tools';

export type B163Input = B160Input;

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});
const gateSteps = (primary: number | null, secondary: number | null) => [
  { id: 'primaryReadable', done: primary !== null },
  { id: 'secondaryReadable', done: secondary !== null },
  { id: 'sqlApplied', done: true },
  { id: 'decisionPending', done: false },
];

/** 1. DocsRun operations execution readiness. */
export function summarizeB163DocsRun(input: B163Input) {
  const membersTotal = input.membersTotal;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(membersTotal, groupsTotal)),
    membersTotal, groupsTotal };
}

/** 2. OpsRun operations execution readiness. */
export function summarizeB163OpsRun(input: B163Input) {
  const supportOpen = input.supportOpen;
  const errors24h = input.errors24h;
  return { ...checklist(gateSteps(supportOpen, errors24h)),
    supportOpen, errors24h };
}

/** 3. DailyRun operations execution readiness. */
export function summarizeB163DailyRun(input: B163Input) {
  const errors24h = input.errors24h;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(errors24h, supportOpen)),
    errors24h, supportOpen };
}

/** 4. WeeklyRun operations execution readiness. */
export function summarizeB163WeeklyRun(input: B163Input) {
  const errors7d = input.errors7d;
  const members7d = input.members7d;
  return { ...checklist(gateSteps(errors7d, members7d)),
    errors7d, members7d };
}

/** 5. IncidentRun operations execution readiness. */
export function summarizeB163IncidentRun(input: B163Input) {
  const errors24h = input.errors24h;
  const reports30d = input.reports30d;
  return { ...checklist(gateSteps(errors24h, reports30d)),
    errors24h, reports30d };
}

/** 6. BackupRun operations execution readiness. */
export function summarizeB163BackupRun(input: B163Input) {
  const mediaTotal = input.mediaTotal;
  const mediaOld90 = input.mediaOld90;
  return { ...checklist(gateSteps(mediaTotal, mediaOld90)),
    mediaTotal, mediaOld90 };
}

/** 7. RecoveryRun operations execution readiness. */
export function summarizeB163RecoveryRun(input: B163Input) {
  const auditTotal = input.auditTotal;
  const supportTotal = input.supportTotal;
  return { ...checklist(gateSteps(auditTotal, supportTotal)),
    auditTotal, supportTotal };
}

/** 8. HandoverRun operations execution readiness. */
export function summarizeB163HandoverRun(input: B163Input) {
  const auditTotal = input.auditTotal;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(auditTotal, membersTotal)),
    auditTotal, membersTotal };
}

/** 9. ReleaseRun operations execution readiness. */
export function summarizeB163ReleaseRun(input: B163Input) {
  const posts30d = input.posts30d;
  const errors7d = input.errors7d;
  return { ...checklist(gateSteps(posts30d, errors7d)),
    posts30d, errors7d };
}

/** 10. RollbackRun operations execution readiness. */
export function summarizeB163RollbackRun(input: B163Input) {
  const audit30d = input.audit30d;
  const errorsTotal = input.errorsTotal;
  return { ...checklist(gateSteps(audit30d, errorsTotal)),
    audit30d, errorsTotal };
}

/** 11. SupportRun operations execution readiness. */
export function summarizeB163SupportRun(input: B163Input) {
  const supportAnswered = input.supportAnswered;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(supportAnswered, supportOpen)),
    supportAnswered, supportOpen };
}

/** 12. ReportRun operations execution readiness. */
export function summarizeB163ReportRun(input: B163Input) {
  const reportsTotal = input.reportsTotal;
  const reports30d = input.reports30d;
  return { ...checklist(gateSteps(reportsTotal, reports30d)),
    reportsTotal, reports30d };
}

export type Batch163AdminMetrics = {
  b163DocsRunValue: number | null;
  b163DocsRunDone: number | null;
  b163OpsRunValue: number | null;
  b163OpsRunDone: number | null;
  b163DailyRunValue: number | null;
  b163DailyRunDone: number | null;
  b163WeeklyRunValue: number | null;
  b163WeeklyRunDone: number | null;
  b163IncidentRunValue: number | null;
  b163IncidentRunDone: number | null;
  b163BackupRunValue: number | null;
  b163BackupRunDone: number | null;
  b163RecoveryRunValue: number | null;
  b163RecoveryRunDone: number | null;
  b163HandoverRunValue: number | null;
  b163HandoverRunDone: number | null;
  b163ReleaseRunValue: number | null;
  b163ReleaseRunDone: number | null;
  b163RollbackRunValue: number | null;
  b163RollbackRunDone: number | null;
  b163SupportRunValue: number | null;
  b163SupportRunDone: number | null;
  b163ReportRunValue: number | null;
  b163ReportRunDone: number | null;
};

export function summarizeBatch163AdminMetrics(
  input: B163Input,
): Batch163AdminMetrics {
  const docsRun = summarizeB163DocsRun(input);
  const opsRun = summarizeB163OpsRun(input);
  const dailyRun = summarizeB163DailyRun(input);
  const weeklyRun = summarizeB163WeeklyRun(input);
  const incidentRun = summarizeB163IncidentRun(input);
  const backupRun = summarizeB163BackupRun(input);
  const recoveryRun = summarizeB163RecoveryRun(input);
  const handoverRun = summarizeB163HandoverRun(input);
  const releaseRun = summarizeB163ReleaseRun(input);
  const rollbackRun = summarizeB163RollbackRun(input);
  const supportRun = summarizeB163SupportRun(input);
  const reportRun = summarizeB163ReportRun(input);
  return {
    b163DocsRunValue: docsRun.membersTotal,
    b163DocsRunDone: docsRun.done,
    b163OpsRunValue: opsRun.supportOpen,
    b163OpsRunDone: opsRun.done,
    b163DailyRunValue: dailyRun.errors24h,
    b163DailyRunDone: dailyRun.done,
    b163WeeklyRunValue: weeklyRun.errors7d,
    b163WeeklyRunDone: weeklyRun.done,
    b163IncidentRunValue: incidentRun.errors24h,
    b163IncidentRunDone: incidentRun.done,
    b163BackupRunValue: backupRun.mediaTotal,
    b163BackupRunDone: backupRun.done,
    b163RecoveryRunValue: recoveryRun.auditTotal,
    b163RecoveryRunDone: recoveryRun.done,
    b163HandoverRunValue: handoverRun.auditTotal,
    b163HandoverRunDone: handoverRun.done,
    b163ReleaseRunValue: releaseRun.posts30d,
    b163ReleaseRunDone: releaseRun.done,
    b163RollbackRunValue: rollbackRun.audit30d,
    b163RollbackRunDone: rollbackRun.done,
    b163SupportRunValue: supportRun.supportAnswered,
    b163SupportRunDone: supportRun.done,
    b163ReportRunValue: reportRun.reportsTotal,
    b163ReportRunDone: reportRun.done,
  };
}
