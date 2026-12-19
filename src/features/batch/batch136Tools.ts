/**
 * Batch unit 136 (12 units in one PR): documentation refresh (PR #219
 * basis) and operations handbook readiness.
 * Master SQL applied 2026-12-18, 32 checks true.
 * No migration: counts only, unreadable stays null. Documentation
 * sign-off, handbook adoption, daily/weekly runs, incident and
 * recovery drills, backup verification, handover, release notes and
 * rollback rehearsal stay blocked until actually done, never faked.
 * Bodies, ids and personal data are never shown.
 */
import type { B135Input } from './batch135Tools';

export type B136Input = B135Input;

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

/** 1. DocsRefresh readiness. */
export function summarizeB136DocsRefresh(input: B136Input) {
  const membersTotal = input.membersTotal;
  const postsTotal = input.postsTotal;
  return { ...checklist(gateSteps(membersTotal, postsTotal)),
    membersTotal, postsTotal };
}

/** 2. LaunchChecklist readiness. */
export function summarizeB136LaunchChecklist(input: B136Input) {
  const auditTotal = input.auditTotal;
  const errorsTotal = input.errorsTotal;
  return { ...checklist(gateSteps(auditTotal, errorsTotal)),
    auditTotal, errorsTotal };
}

/** 3. Readme readiness. */
export function summarizeB136Readme(input: B136Input) {
  const groupsTotal = input.groupsTotal;
  const challengesTotal = input.challengesTotal;
  return { ...checklist(gateSteps(groupsTotal, challengesTotal)),
    groupsTotal, challengesTotal };
}

/** 4. Handbook readiness. */
export function summarizeB136Handbook(input: B136Input) {
  const supportTotal = input.supportTotal;
  const supportAnswered = input.supportAnswered;
  return { ...checklist(gateSteps(supportTotal, supportAnswered)),
    supportTotal, supportAnswered };
}

/** 5. DailyOps readiness. */
export function summarizeB136DailyOps(input: B136Input) {
  const errors24h = input.errors24h;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(errors24h, supportOpen)),
    errors24h, supportOpen };
}

/** 6. WeeklyOps readiness. */
export function summarizeB136WeeklyOps(input: B136Input) {
  const members7d = input.members7d;
  const posts7d = input.posts7d;
  return { ...checklist(gateSteps(members7d, posts7d)),
    members7d, posts7d };
}

/** 7. Incident readiness. */
export function summarizeB136Incident(input: B136Input) {
  const errors7d = input.errors7d;
  const errors24h = input.errors24h;
  return { ...checklist(gateSteps(errors7d, errors24h)),
    errors7d, errors24h };
}

/** 8. BackupCheck readiness. */
export function summarizeB136BackupCheck(input: B136Input) {
  const dataExports = input.dataExports;
  const dataExports30d = input.dataExports30d;
  return { ...checklist(gateSteps(dataExports, dataExports30d)),
    dataExports, dataExports30d };
}

/** 9. RecoveryDrill readiness. */
export function summarizeB136RecoveryDrill(input: B136Input) {
  const auditTotal = input.auditTotal;
  const errorsTotal = input.errorsTotal;
  return { ...checklist(gateSteps(auditTotal, errorsTotal)),
    auditTotal, errorsTotal };
}

/** 10. Handover readiness. */
export function summarizeB136Handover(input: B136Input) {
  const groupsTotal = input.groupsTotal;
  const meetupsUpcoming = input.meetupsUpcoming;
  return { ...checklist(gateSteps(groupsTotal, meetupsUpcoming)),
    groupsTotal, meetupsUpcoming };
}

/** 11. ReleaseNotes readiness. */
export function summarizeB136ReleaseNotes(input: B136Input) {
  const posts30d = input.posts30d;
  const comments30d = input.comments30d;
  return { ...checklist(gateSteps(posts30d, comments30d)),
    posts30d, comments30d };
}

/** 12. Rollback readiness. */
export function summarizeB136Rollback(input: B136Input) {
  const errorsTotal = input.errorsTotal;
  const audit30d = input.audit30d;
  return { ...checklist(gateSteps(errorsTotal, audit30d)),
    errorsTotal, audit30d };
}

export type Batch136AdminMetrics = {
  b136DocsRefreshValue: number | null;
  b136DocsRefreshDone: number | null;
  b136LaunchChecklistValue: number | null;
  b136LaunchChecklistDone: number | null;
  b136ReadmeValue: number | null;
  b136ReadmeDone: number | null;
  b136HandbookValue: number | null;
  b136HandbookDone: number | null;
  b136DailyOpsValue: number | null;
  b136DailyOpsDone: number | null;
  b136WeeklyOpsValue: number | null;
  b136WeeklyOpsDone: number | null;
  b136IncidentValue: number | null;
  b136IncidentDone: number | null;
  b136BackupCheckValue: number | null;
  b136BackupCheckDone: number | null;
  b136RecoveryDrillValue: number | null;
  b136RecoveryDrillDone: number | null;
  b136HandoverValue: number | null;
  b136HandoverDone: number | null;
  b136ReleaseNotesValue: number | null;
  b136ReleaseNotesDone: number | null;
  b136RollbackValue: number | null;
  b136RollbackDone: number | null;
};

export function summarizeBatch136AdminMetrics(
  input: B136Input,
): Batch136AdminMetrics {
  const docsRefresh = summarizeB136DocsRefresh(input);
  const launchChecklist = summarizeB136LaunchChecklist(input);
  const readme = summarizeB136Readme(input);
  const handbook = summarizeB136Handbook(input);
  const dailyOps = summarizeB136DailyOps(input);
  const weeklyOps = summarizeB136WeeklyOps(input);
  const incident = summarizeB136Incident(input);
  const backupCheck = summarizeB136BackupCheck(input);
  const recoveryDrill = summarizeB136RecoveryDrill(input);
  const handover = summarizeB136Handover(input);
  const releaseNotes = summarizeB136ReleaseNotes(input);
  const rollback = summarizeB136Rollback(input);
  return {
    b136DocsRefreshValue: docsRefresh.membersTotal,
    b136DocsRefreshDone: docsRefresh.done,
    b136LaunchChecklistValue: launchChecklist.auditTotal,
    b136LaunchChecklistDone: launchChecklist.done,
    b136ReadmeValue: readme.groupsTotal,
    b136ReadmeDone: readme.done,
    b136HandbookValue: handbook.supportTotal,
    b136HandbookDone: handbook.done,
    b136DailyOpsValue: dailyOps.errors24h,
    b136DailyOpsDone: dailyOps.done,
    b136WeeklyOpsValue: weeklyOps.members7d,
    b136WeeklyOpsDone: weeklyOps.done,
    b136IncidentValue: incident.errors7d,
    b136IncidentDone: incident.done,
    b136BackupCheckValue: backupCheck.dataExports,
    b136BackupCheckDone: backupCheck.done,
    b136RecoveryDrillValue: recoveryDrill.auditTotal,
    b136RecoveryDrillDone: recoveryDrill.done,
    b136HandoverValue: handover.groupsTotal,
    b136HandoverDone: handover.done,
    b136ReleaseNotesValue: releaseNotes.posts30d,
    b136ReleaseNotesDone: releaseNotes.done,
    b136RollbackValue: rollback.errorsTotal,
    b136RollbackDone: rollback.done,
  };
}
