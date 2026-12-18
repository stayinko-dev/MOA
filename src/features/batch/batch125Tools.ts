/**
 * Batch unit 125 (12 units in one PR): launch-gate closing, round 12.
 * Retention, deletion, archive, backup cycle, restore drill, and
 * audit/error/report/sanction/message/media/log retention. No
 * migration: counts only, 90-day-old rows, unreadable stays null.
 * No ids, reasons, bodies, messages or storage paths are read.
 * Retention periods, backup cycle and restore targets stay owner
 * decisions, so no policy is claimed as decided.
 */
import type { B124Input } from './batch124Tools';

export type B125Input = B124Input & {
  auditTotal: number | null;
  auditOld90: number | null;
  errorsTotal: number | null;
  errorsOld90: number | null;
  reportsOld90: number | null;
  sanctionsTotal: number | null;
  sanctionsOld90: number | null;
  messagesOld90: number | null;
  mediaTotal: number | null;
  mediaOld90: number | null;
  archivedGroups: number | null;
};

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});
const share = (part: number | null, whole: number | null) => (
  part === null || whole === null || whole === 0 ? null
    : Math.min(100, Math.round((part / whole) * 100)));
const sum = (parts: (number | null)[]) => (
  parts.some((v) => v === null) ? null
    : parts.reduce<number>((acc, v) => acc + (v ?? 0), 0));
const readableTables = (input: B125Input) => (
  input.probes === null ? null
    : input.probes.filter((p) => p.readable === true).length);
const probeTotal = (input: B125Input) => (
  input.probes === null ? null : input.probes.length);

/** 1. Retention policy. */
export function summarizeB125Retention(input: B125Input) {
  const oldRows = sum([input.postsOld90, input.commentsOld90,
    input.notificationsOld90]);
  const steps = [
    { id: 'oldReadable', done: oldRows !== null },
    { id: 'periodDecided', done: false },
    { id: 'ownerDecided', done: false },
  ];
  return { ...checklist(steps),
    oldRows, postsTotal: input.postsTotal };
}

/** 2. Deletion policy. */
export function summarizeB125Deletion(input: B125Input) {
  const steps = [
    { id: 'exportsReadable', done: input.dataExports !== null },
    { id: 'flowExists', done: true },
    { id: 'graceDecided', done: false },
  ];
  return { ...checklist(steps),
    dataExports: input.dataExports, membersTotal: input.membersTotal };
}

/** 3. Archive policy. */
export function summarizeB125Archive(input: B125Input) {
  const steps = [
    { id: 'archivedReadable', done: input.archivedGroups !== null },
    { id: 'groupsReadable', done: input.groupsTotal !== null },
    { id: 'archiveDecided', done: false },
  ];
  return { ...checklist(steps),
    archivedGroups: input.archivedGroups, groupsTotal: input.groupsTotal, oldShare: share(input.archivedGroups, input.groupsTotal) };
}

/** 4. Backup cycle. */
export function summarizeB125Backup(input: B125Input) {
  const readable = readableTables(input);
  const probed = probeTotal(input);
  const steps = [
    { id: 'tablesReadable', done: readable !== null },
    { id: 'cycleDecided', done: false },
    { id: 'offsiteDecided', done: false },
  ];
  return { ...checklist(steps),
    readableTables: readable, probeTotal: probed };
}

/** 5. Restore drill. */
export function summarizeB125Restore(input: B125Input) {
  const readable = readableTables(input);
  const probed = probeTotal(input);
  const steps = [
    { id: 'tablesReadable', done: readable !== null },
    { id: 'drillDone', done: false },
    { id: 'rtoDecided', done: false },
  ];
  return { ...checklist(steps),
    readableTables: readable, probeTotal: probed };
}

/** 6. Audit retention. */
export function summarizeB125Audit(input: B125Input) {
  const steps = [
    { id: 'oldReadable', done: input.auditOld90 !== null },
    { id: 'totalReadable', done: input.auditTotal !== null },
    { id: 'retentionDecided', done: false },
  ];
  return { ...checklist(steps),
    auditOld90: input.auditOld90, auditTotal: input.auditTotal, oldShare: share(input.auditOld90, input.auditTotal) };
}

/** 7. Error retention. */
export function summarizeB125Errors(input: B125Input) {
  const steps = [
    { id: 'oldReadable', done: input.errorsOld90 !== null },
    { id: 'totalReadable', done: input.errorsTotal !== null },
    { id: 'retentionDecided', done: false },
  ];
  return { ...checklist(steps),
    errorsOld90: input.errorsOld90, errorsTotal: input.errorsTotal, oldShare: share(input.errorsOld90, input.errorsTotal) };
}

/** 8. Report retention. */
export function summarizeB125Reports(input: B125Input) {
  const steps = [
    { id: 'oldReadable', done: input.reportsOld90 !== null },
    { id: 'totalReadable', done: input.reportsTotal !== null },
    { id: 'retentionDecided', done: false },
  ];
  return { ...checklist(steps),
    reportsOld90: input.reportsOld90, reportsTotal: input.reportsTotal, oldShare: share(input.reportsOld90, input.reportsTotal) };
}

/** 9. Sanction retention. */
export function summarizeB125Sanctions(input: B125Input) {
  const steps = [
    { id: 'oldReadable', done: input.sanctionsOld90 !== null },
    { id: 'totalReadable', done: input.sanctionsTotal !== null },
    { id: 'retentionDecided', done: false },
  ];
  return { ...checklist(steps),
    sanctionsOld90: input.sanctionsOld90, sanctionsTotal: input.sanctionsTotal, oldShare: share(input.sanctionsOld90, input.sanctionsTotal) };
}

/** 10. Message retention. */
export function summarizeB125Messages(input: B125Input) {
  const steps = [
    { id: 'oldReadable', done: input.messagesOld90 !== null },
    { id: 'totalReadable', done: input.messagesTotal !== null },
    { id: 'retentionDecided', done: false },
  ];
  return { ...checklist(steps),
    messagesOld90: input.messagesOld90, messagesTotal: input.messagesTotal, oldShare: share(input.messagesOld90, input.messagesTotal) };
}

/** 11. Media retention. */
export function summarizeB125Media(input: B125Input) {
  const steps = [
    { id: 'oldReadable', done: input.mediaOld90 !== null },
    { id: 'totalReadable', done: input.mediaTotal !== null },
    { id: 'retentionDecided', done: false },
  ];
  return { ...checklist(steps),
    mediaOld90: input.mediaOld90, mediaTotal: input.mediaTotal, oldShare: share(input.mediaOld90, input.mediaTotal) };
}

/** 12. Log retention. */
export function summarizeB125Logs(input: B125Input) {
  const oldLogs = sum([input.auditOld90, input.errorsOld90]);
  const logsTotal = sum([input.auditTotal, input.errorsTotal]);
  const steps = [
    { id: 'oldReadable', done: oldLogs !== null },
    { id: 'totalReadable', done: logsTotal !== null },
    { id: 'retentionDecided', done: false },
  ];
  return { ...checklist(steps),
    oldLogs, logsTotal, oldShare: share(oldLogs, logsTotal) };
}

export type Batch125AdminMetrics = {
  b125RetentionValue: number | null;
  b125RetentionDone: number | null;
  b125DeletionValue: number | null;
  b125DeletionDone: number | null;
  b125ArchiveValue: number | null;
  b125ArchiveDone: number | null;
  b125BackupValue: number | null;
  b125BackupDone: number | null;
  b125RestoreValue: number | null;
  b125RestoreDone: number | null;
  b125AuditValue: number | null;
  b125AuditDone: number | null;
  b125ErrorsValue: number | null;
  b125ErrorsDone: number | null;
  b125ReportsValue: number | null;
  b125ReportsDone: number | null;
  b125SanctionsValue: number | null;
  b125SanctionsDone: number | null;
  b125MessagesValue: number | null;
  b125MessagesDone: number | null;
  b125MediaValue: number | null;
  b125MediaDone: number | null;
  b125LogsValue: number | null;
  b125LogsDone: number | null;
};

export function summarizeBatch125AdminMetrics(
  input: B125Input,
): Batch125AdminMetrics {
  const retention = summarizeB125Retention(input);
  const deletion = summarizeB125Deletion(input);
  const archive = summarizeB125Archive(input);
  const backup = summarizeB125Backup(input);
  const restore = summarizeB125Restore(input);
  const audit = summarizeB125Audit(input);
  const errors = summarizeB125Errors(input);
  const reports = summarizeB125Reports(input);
  const sanctions = summarizeB125Sanctions(input);
  const messages = summarizeB125Messages(input);
  const media = summarizeB125Media(input);
  const logs = summarizeB125Logs(input);
  return {
    b125RetentionValue: retention.oldRows,
    b125RetentionDone: retention.done,
    b125DeletionValue: deletion.dataExports,
    b125DeletionDone: deletion.done,
    b125ArchiveValue: archive.archivedGroups,
    b125ArchiveDone: archive.done,
    b125BackupValue: backup.readableTables,
    b125BackupDone: backup.done,
    b125RestoreValue: restore.probeTotal,
    b125RestoreDone: restore.done,
    b125AuditValue: audit.auditOld90,
    b125AuditDone: audit.done,
    b125ErrorsValue: errors.errorsOld90,
    b125ErrorsDone: errors.done,
    b125ReportsValue: reports.reportsOld90,
    b125ReportsDone: reports.done,
    b125SanctionsValue: sanctions.sanctionsOld90,
    b125SanctionsDone: sanctions.done,
    b125MessagesValue: messages.messagesOld90,
    b125MessagesDone: messages.done,
    b125MediaValue: media.mediaOld90,
    b125MediaDone: media.done,
    b125LogsValue: logs.oldLogs,
    b125LogsDone: logs.done,
  };
}
