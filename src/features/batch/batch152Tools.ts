/**
 * Batch unit 152 (12 units in one PR): docs refresh to PR #235
 * and data execution readiness. Master SQL applied
 * 2026-12-18, 32 checks true. No migration, no payment or
 * social-login work: counts only, unreadable stays null.
 * Data execution stays blocked until actually run, never
 * faked. Bodies, ids and personal data are never shown.
 */
import type { B151Input } from './batch151Tools';

export type B152Input = B151Input;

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

/** 1. DocsRefresh data execution readiness. */
export function summarizeB152DocsRefresh(input: B152Input) {
  const membersTotal = input.membersTotal;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(membersTotal, groupsTotal)),
    membersTotal, groupsTotal };
}

/** 2. DataQualityRun data execution readiness. */
export function summarizeB152DataQualityRun(input: B152Input) {
  const profilesWithAvatar = input.profilesWithAvatar;
  const profilesWithCity = input.profilesWithCity;
  return { ...checklist(gateSteps(profilesWithAvatar, profilesWithCity)),
    profilesWithAvatar, profilesWithCity };
}

/** 3. DuplicateRun data execution readiness. */
export function summarizeB152DuplicateRun(input: B152Input) {
  const groupsTotal = input.groupsTotal;
  const seedGroups = input.seedGroups;
  return { ...checklist(gateSteps(groupsTotal, seedGroups)),
    groupsTotal, seedGroups };
}

/** 4. InactiveRun data execution readiness. */
export function summarizeB152InactiveRun(input: B152Input) {
  const membersTotal = input.membersTotal;
  const members30d = input.members30d;
  return { ...checklist(gateSteps(membersTotal, members30d)),
    membersTotal, members30d };
}

/** 5. DormantRun data execution readiness. */
export function summarizeB152DormantRun(input: B152Input) {
  const profilesOld90 = input.profilesOld90;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(profilesOld90, membersTotal)),
    profilesOld90, membersTotal };
}

/** 6. ExpiryRun data execution readiness. */
export function summarizeB152ExpiryRun(input: B152Input) {
  const meetupsPast = input.meetupsPast;
  const challengesEnded = input.challengesEnded;
  return { ...checklist(gateSteps(meetupsPast, challengesEnded)),
    meetupsPast, challengesEnded };
}

/** 7. OldContentRun data execution readiness. */
export function summarizeB152OldContentRun(input: B152Input) {
  const postsOld90 = input.postsOld90;
  const commentsOld90 = input.commentsOld90;
  return { ...checklist(gateSteps(postsOld90, commentsOld90)),
    postsOld90, commentsOld90 };
}

/** 8. RetentionRun data execution readiness. */
export function summarizeB152RetentionRun(input: B152Input) {
  const notificationsOld90 = input.notificationsOld90;
  const auditOld90 = input.auditOld90;
  return { ...checklist(gateSteps(notificationsOld90, auditOld90)),
    notificationsOld90, auditOld90 };
}

/** 9. DeletionRun data execution readiness. */
export function summarizeB152DeletionRun(input: B152Input) {
  const dataExports = input.dataExports;
  const dataExports30d = input.dataExports30d;
  return { ...checklist(gateSteps(dataExports, dataExports30d)),
    dataExports, dataExports30d };
}

/** 10. BackupRun data execution readiness. */
export function summarizeB152BackupRun(input: B152Input) {
  const mediaTotal = input.mediaTotal;
  const mediaOld90 = input.mediaOld90;
  return { ...checklist(gateSteps(mediaTotal, mediaOld90)),
    mediaTotal, mediaOld90 };
}

/** 11. RestoreRun data execution readiness. */
export function summarizeB152RestoreRun(input: B152Input) {
  const auditTotal = input.auditTotal;
  const supportTotal = input.supportTotal;
  return { ...checklist(gateSteps(auditTotal, supportTotal)),
    auditTotal, supportTotal };
}

/** 12. TableRetentionRun data execution readiness. */
export function summarizeB152TableRetentionRun(input: B152Input) {
  const messagesOld90 = input.messagesOld90;
  const mediaOld90 = input.mediaOld90;
  return { ...checklist(gateSteps(messagesOld90, mediaOld90)),
    messagesOld90, mediaOld90 };
}

export type Batch152AdminMetrics = {
  b152DocsRefreshValue: number | null;
  b152DocsRefreshDone: number | null;
  b152DataQualityRunValue: number | null;
  b152DataQualityRunDone: number | null;
  b152DuplicateRunValue: number | null;
  b152DuplicateRunDone: number | null;
  b152InactiveRunValue: number | null;
  b152InactiveRunDone: number | null;
  b152DormantRunValue: number | null;
  b152DormantRunDone: number | null;
  b152ExpiryRunValue: number | null;
  b152ExpiryRunDone: number | null;
  b152OldContentRunValue: number | null;
  b152OldContentRunDone: number | null;
  b152RetentionRunValue: number | null;
  b152RetentionRunDone: number | null;
  b152DeletionRunValue: number | null;
  b152DeletionRunDone: number | null;
  b152BackupRunValue: number | null;
  b152BackupRunDone: number | null;
  b152RestoreRunValue: number | null;
  b152RestoreRunDone: number | null;
  b152TableRetentionRunValue: number | null;
  b152TableRetentionRunDone: number | null;
};

export function summarizeBatch152AdminMetrics(
  input: B152Input,
): Batch152AdminMetrics {
  const docsRefresh = summarizeB152DocsRefresh(input);
  const dataQualityRun = summarizeB152DataQualityRun(input);
  const duplicateRun = summarizeB152DuplicateRun(input);
  const inactiveRun = summarizeB152InactiveRun(input);
  const dormantRun = summarizeB152DormantRun(input);
  const expiryRun = summarizeB152ExpiryRun(input);
  const oldContentRun = summarizeB152OldContentRun(input);
  const retentionRun = summarizeB152RetentionRun(input);
  const deletionRun = summarizeB152DeletionRun(input);
  const backupRun = summarizeB152BackupRun(input);
  const restoreRun = summarizeB152RestoreRun(input);
  const tableRetentionRun = summarizeB152TableRetentionRun(input);
  return {
    b152DocsRefreshValue: docsRefresh.membersTotal,
    b152DocsRefreshDone: docsRefresh.done,
    b152DataQualityRunValue: dataQualityRun.profilesWithAvatar,
    b152DataQualityRunDone: dataQualityRun.done,
    b152DuplicateRunValue: duplicateRun.groupsTotal,
    b152DuplicateRunDone: duplicateRun.done,
    b152InactiveRunValue: inactiveRun.membersTotal,
    b152InactiveRunDone: inactiveRun.done,
    b152DormantRunValue: dormantRun.profilesOld90,
    b152DormantRunDone: dormantRun.done,
    b152ExpiryRunValue: expiryRun.meetupsPast,
    b152ExpiryRunDone: expiryRun.done,
    b152OldContentRunValue: oldContentRun.postsOld90,
    b152OldContentRunDone: oldContentRun.done,
    b152RetentionRunValue: retentionRun.notificationsOld90,
    b152RetentionRunDone: retentionRun.done,
    b152DeletionRunValue: deletionRun.dataExports,
    b152DeletionRunDone: deletionRun.done,
    b152BackupRunValue: backupRun.mediaTotal,
    b152BackupRunDone: backupRun.done,
    b152RestoreRunValue: restoreRun.auditTotal,
    b152RestoreRunDone: restoreRun.done,
    b152TableRetentionRunValue: tableRetentionRun.messagesOld90,
    b152TableRetentionRunDone: tableRetentionRun.done,
  };
}
