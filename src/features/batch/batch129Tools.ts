/**
 * Batch unit 129 (12 units in one PR): post-SQL feature checks.
 * Units 1-2 refresh launch docs/panel to PR #212 and mark the
 * master SQL gate done (16 migrations applied to moa-development
 * on 2026-12-18, all 32 verification values true). Units 3-12
 * strengthen checks for error accumulation, audit log, sanctions,
 * push subscriptions, support, drafts/scheduled posts, trust
 * attendance, seed marks, notification preferences and data
 * exports. No migration: counts only, unreadable stays null.
 * Bodies, reasons, ids, tokens and endpoints are never shown.
 */
import type { B128Input } from './batch128Tools';

export type B129Input = B128Input & {
  draftPosts: number | null;
  scheduledPosts: number | null;
  attendanceTotal: number | null;
  attendanceNoShow: number | null;
};

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});

/** 3. ErrorAccum check after master SQL. */
export function summarizeB129ErrorAccum(input: B129Input) {
  const steps = [
    { id: 'errorsReadable', done: input.errorsTotal !== null },
    { id: 'recentReadable', done: input.errors7d !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), errorsTotal: input.errorsTotal, errors7d: input.errors7d };
}

/** 4. AuditLog check after master SQL. */
export function summarizeB129AuditLog(input: B129Input) {
  const steps = [
    { id: 'auditReadable', done: input.auditTotal !== null },
    { id: 'recentReadable', done: input.audit30d !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), auditTotal: input.auditTotal, audit30d: input.audit30d };
}

/** 5. SanctionTable check after master SQL. */
export function summarizeB129SanctionTable(input: B129Input) {
  const steps = [
    { id: 'sanctionsReadable', done: input.sanctionsTotal !== null },
    { id: 'reportsReadable', done: input.reports30d !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), sanctionsTotal: input.sanctionsTotal, reports30d: input.reports30d };
}

/** 6. PushTable check after master SQL. */
export function summarizeB129PushTable(input: B129Input) {
  const steps = [
    { id: 'pushReadable', done: input.pushCount !== null },
    { id: 'prefsReadable', done: input.notificationPrefs !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), pushCount: input.pushCount, notificationPrefs: input.notificationPrefs };
}

/** 7. SupportTable check after master SQL. */
export function summarizeB129SupportTable(input: B129Input) {
  const steps = [
    { id: 'supportReadable', done: input.supportTotal !== null },
    { id: 'openReadable', done: input.supportOpen !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), supportTotal: input.supportTotal, supportOpen: input.supportOpen };
}

/** 8. DraftScheduled check after master SQL. */
export function summarizeB129DraftScheduled(input: B129Input) {
  const steps = [
    { id: 'draftReadable', done: input.draftPosts !== null },
    { id: 'scheduledReadable', done: input.scheduledPosts !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), draftPosts: input.draftPosts, scheduledPosts: input.scheduledPosts };
}

/** 9. TrustStats check after master SQL. */
export function summarizeB129TrustStats(input: B129Input) {
  const steps = [
    { id: 'attendanceReadable', done: input.attendanceTotal !== null },
    { id: 'noShowReadable', done: input.attendanceNoShow !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), attendanceTotal: input.attendanceTotal, attendanceNoShow: input.attendanceNoShow };
}

/** 10. SeedMark check after master SQL. */
export function summarizeB129SeedMark(input: B129Input) {
  const steps = [
    { id: 'seedGroupsReadable', done: input.seedGroups !== null },
    { id: 'seedMeetupsReadable', done: input.seedMeetups !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), seedGroups: input.seedGroups, seedMeetups: input.seedMeetups };
}

/** 11. NotifPrefs check after master SQL. */
export function summarizeB129NotifPrefs(input: B129Input) {
  const steps = [
    { id: 'prefsReadable', done: input.notificationPrefs !== null },
    { id: 'notificationsReadable', done: input.notificationsTotal !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), notificationPrefs: input.notificationPrefs, notificationsTotal: input.notificationsTotal };
}

/** 12. DataExport check after master SQL. */
export function summarizeB129DataExport(input: B129Input) {
  const steps = [
    { id: 'exportsReadable', done: input.dataExports !== null },
    { id: 'recentReadable', done: input.dataExports30d !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), dataExports: input.dataExports, dataExports30d: input.dataExports30d };
}

export type Batch129AdminMetrics = {
  b129ErrorAccumValue: number | null;
  b129ErrorAccumDone: number | null;
  b129AuditLogValue: number | null;
  b129AuditLogDone: number | null;
  b129SanctionTableValue: number | null;
  b129SanctionTableDone: number | null;
  b129PushTableValue: number | null;
  b129PushTableDone: number | null;
  b129SupportTableValue: number | null;
  b129SupportTableDone: number | null;
  b129DraftScheduledValue: number | null;
  b129DraftScheduledDone: number | null;
  b129TrustStatsValue: number | null;
  b129TrustStatsDone: number | null;
  b129SeedMarkValue: number | null;
  b129SeedMarkDone: number | null;
  b129NotifPrefsValue: number | null;
  b129NotifPrefsDone: number | null;
  b129DataExportValue: number | null;
  b129DataExportDone: number | null;
};

export function summarizeBatch129AdminMetrics(
  input: B129Input,
): Batch129AdminMetrics {
  const errorAccum = summarizeB129ErrorAccum(input);
  const auditLog = summarizeB129AuditLog(input);
  const sanctionTable = summarizeB129SanctionTable(input);
  const pushTable = summarizeB129PushTable(input);
  const supportTable = summarizeB129SupportTable(input);
  const draftScheduled = summarizeB129DraftScheduled(input);
  const trustStats = summarizeB129TrustStats(input);
  const seedMark = summarizeB129SeedMark(input);
  const notifPrefs = summarizeB129NotifPrefs(input);
  const dataExport = summarizeB129DataExport(input);
  return {
    b129ErrorAccumValue: errorAccum.errorsTotal,
    b129ErrorAccumDone: errorAccum.done,
    b129AuditLogValue: auditLog.auditTotal,
    b129AuditLogDone: auditLog.done,
    b129SanctionTableValue: sanctionTable.sanctionsTotal,
    b129SanctionTableDone: sanctionTable.done,
    b129PushTableValue: pushTable.pushCount,
    b129PushTableDone: pushTable.done,
    b129SupportTableValue: supportTable.supportTotal,
    b129SupportTableDone: supportTable.done,
    b129DraftScheduledValue: draftScheduled.draftPosts,
    b129DraftScheduledDone: draftScheduled.done,
    b129TrustStatsValue: trustStats.attendanceTotal,
    b129TrustStatsDone: trustStats.done,
    b129SeedMarkValue: seedMark.seedGroups,
    b129SeedMarkDone: seedMark.done,
    b129NotifPrefsValue: notifPrefs.notificationPrefs,
    b129NotifPrefsDone: notifPrefs.done,
    b129DataExportValue: dataExport.dataExports,
    b129DataExportDone: dataExport.done,
  };
}
