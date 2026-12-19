/**
 * Batch unit 145 (12 units in one PR): operations execution
 * readiness. Master SQL applied 2026-12-18, 32 checks true.
 * No migration: counts only, unreadable stays null. Execution
 * stays blocked until actually run, never faked. Bodies, ids
 * and personal data are never shown.
 */
import type { B144Input } from './batch144Tools';

export type B145Input = B144Input;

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

/** 1. OpsRun operations execution readiness. */
export function summarizeB145OpsRun(input: B145Input) {
  const supportTotal = input.supportTotal;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(supportTotal, supportOpen)),
    supportTotal, supportOpen };
}

/** 2. DailyOpsRun operations execution readiness. */
export function summarizeB145DailyOpsRun(input: B145Input) {
  const errors24h = input.errors24h;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(errors24h, supportOpen)),
    errors24h, supportOpen };
}

/** 3. WeeklyOpsRun operations execution readiness. */
export function summarizeB145WeeklyOpsRun(input: B145Input) {
  const members7d = input.members7d;
  const posts7d = input.posts7d;
  return { ...checklist(gateSteps(members7d, posts7d)),
    members7d, posts7d };
}

/** 4. IncidentRun operations execution readiness. */
export function summarizeB145IncidentRun(input: B145Input) {
  const errors7d = input.errors7d;
  const errors24h = input.errors24h;
  return { ...checklist(gateSteps(errors7d, errors24h)),
    errors7d, errors24h };
}

/** 5. BackupRun operations execution readiness. */
export function summarizeB145BackupRun(input: B145Input) {
  const dataExports = input.dataExports;
  const dataExports30d = input.dataExports30d;
  return { ...checklist(gateSteps(dataExports, dataExports30d)),
    dataExports, dataExports30d };
}

/** 6. RecoveryRun operations execution readiness. */
export function summarizeB145RecoveryRun(input: B145Input) {
  const auditTotal = input.auditTotal;
  const errorsTotal = input.errorsTotal;
  return { ...checklist(gateSteps(auditTotal, errorsTotal)),
    auditTotal, errorsTotal };
}

/** 7. HandoverRun operations execution readiness. */
export function summarizeB145HandoverRun(input: B145Input) {
  const groupsTotal = input.groupsTotal;
  const meetupsUpcoming = input.meetupsUpcoming;
  return { ...checklist(gateSteps(groupsTotal, meetupsUpcoming)),
    groupsTotal, meetupsUpcoming };
}

/** 8. ReleaseRun operations execution readiness. */
export function summarizeB145ReleaseRun(input: B145Input) {
  const posts30d = input.posts30d;
  const comments30d = input.comments30d;
  return { ...checklist(gateSteps(posts30d, comments30d)),
    posts30d, comments30d };
}

/** 9. RollbackRun operations execution readiness. */
export function summarizeB145RollbackRun(input: B145Input) {
  const errorsTotal = input.errorsTotal;
  const audit30d = input.audit30d;
  return { ...checklist(gateSteps(errorsTotal, audit30d)),
    errorsTotal, audit30d };
}

/** 10. SupportRun operations execution readiness. */
export function summarizeB145SupportRun(input: B145Input) {
  const supportOpen = input.supportOpen;
  const supportAnswered = input.supportAnswered;
  return { ...checklist(gateSteps(supportOpen, supportAnswered)),
    supportOpen, supportAnswered };
}

/** 11. ReportHandlingRun operations execution readiness. */
export function summarizeB145ReportHandlingRun(input: B145Input) {
  const reportsTotal = input.reportsTotal;
  const reports30d = input.reports30d;
  return { ...checklist(gateSteps(reportsTotal, reports30d)),
    reportsTotal, reports30d };
}

/** 12. SanctionRun operations execution readiness. */
export function summarizeB145SanctionRun(input: B145Input) {
  const sanctionsTotal = input.sanctionsTotal;
  const reportsTotal = input.reportsTotal;
  return { ...checklist(gateSteps(sanctionsTotal, reportsTotal)),
    sanctionsTotal, reportsTotal };
}

export type Batch145AdminMetrics = {
  b145OpsRunValue: number | null;
  b145OpsRunDone: number | null;
  b145DailyOpsRunValue: number | null;
  b145DailyOpsRunDone: number | null;
  b145WeeklyOpsRunValue: number | null;
  b145WeeklyOpsRunDone: number | null;
  b145IncidentRunValue: number | null;
  b145IncidentRunDone: number | null;
  b145BackupRunValue: number | null;
  b145BackupRunDone: number | null;
  b145RecoveryRunValue: number | null;
  b145RecoveryRunDone: number | null;
  b145HandoverRunValue: number | null;
  b145HandoverRunDone: number | null;
  b145ReleaseRunValue: number | null;
  b145ReleaseRunDone: number | null;
  b145RollbackRunValue: number | null;
  b145RollbackRunDone: number | null;
  b145SupportRunValue: number | null;
  b145SupportRunDone: number | null;
  b145ReportHandlingRunValue: number | null;
  b145ReportHandlingRunDone: number | null;
  b145SanctionRunValue: number | null;
  b145SanctionRunDone: number | null;
};

export function summarizeBatch145AdminMetrics(
  input: B145Input,
): Batch145AdminMetrics {
  const opsRun = summarizeB145OpsRun(input);
  const dailyOpsRun = summarizeB145DailyOpsRun(input);
  const weeklyOpsRun = summarizeB145WeeklyOpsRun(input);
  const incidentRun = summarizeB145IncidentRun(input);
  const backupRun = summarizeB145BackupRun(input);
  const recoveryRun = summarizeB145RecoveryRun(input);
  const handoverRun = summarizeB145HandoverRun(input);
  const releaseRun = summarizeB145ReleaseRun(input);
  const rollbackRun = summarizeB145RollbackRun(input);
  const supportRun = summarizeB145SupportRun(input);
  const reportHandlingRun = summarizeB145ReportHandlingRun(input);
  const sanctionRun = summarizeB145SanctionRun(input);
  return {
    b145OpsRunValue: opsRun.supportTotal,
    b145OpsRunDone: opsRun.done,
    b145DailyOpsRunValue: dailyOpsRun.errors24h,
    b145DailyOpsRunDone: dailyOpsRun.done,
    b145WeeklyOpsRunValue: weeklyOpsRun.members7d,
    b145WeeklyOpsRunDone: weeklyOpsRun.done,
    b145IncidentRunValue: incidentRun.errors7d,
    b145IncidentRunDone: incidentRun.done,
    b145BackupRunValue: backupRun.dataExports,
    b145BackupRunDone: backupRun.done,
    b145RecoveryRunValue: recoveryRun.auditTotal,
    b145RecoveryRunDone: recoveryRun.done,
    b145HandoverRunValue: handoverRun.groupsTotal,
    b145HandoverRunDone: handoverRun.done,
    b145ReleaseRunValue: releaseRun.posts30d,
    b145ReleaseRunDone: releaseRun.done,
    b145RollbackRunValue: rollbackRun.errorsTotal,
    b145RollbackRunDone: rollbackRun.done,
    b145SupportRunValue: supportRun.supportOpen,
    b145SupportRunDone: supportRun.done,
    b145ReportHandlingRunValue: reportHandlingRun.reportsTotal,
    b145ReportHandlingRunDone: reportHandlingRun.done,
    b145SanctionRunValue: sanctionRun.sanctionsTotal,
    b145SanctionRunDone: sanctionRun.done,
  };
}
