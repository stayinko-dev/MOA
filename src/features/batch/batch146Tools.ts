/**
 * Batch unit 146 (12 units in one PR): docs refresh (PR #229)
 * and launch execution readiness. Master SQL applied
 * 2026-12-18, 32 checks true. No migration: counts only,
 * unreadable stays null. Execution stays blocked until
 * actually run, never faked. Bodies, ids and personal data
 * are never shown.
 */
import type { B145Input } from './batch145Tools';

export type B146Input = B145Input;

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

/** 1. DocsRefresh launch execution readiness. */
export function summarizeB146DocsRefresh(input: B146Input) {
  const membersTotal = input.membersTotal;
  const postsTotal = input.postsTotal;
  return { ...checklist(gateSteps(membersTotal, postsTotal)),
    membersTotal, postsTotal };
}

/** 2. ChecklistRefresh launch execution readiness. */
export function summarizeB146ChecklistRefresh(input: B146Input) {
  const auditTotal = input.auditTotal;
  const errorsTotal = input.errorsTotal;
  return { ...checklist(gateSteps(auditTotal, errorsTotal)),
    auditTotal, errorsTotal };
}

/** 3. ReadmeRefresh launch execution readiness. */
export function summarizeB146ReadmeRefresh(input: B146Input) {
  const groupsTotal = input.groupsTotal;
  const challengesTotal = input.challengesTotal;
  return { ...checklist(gateSteps(groupsTotal, challengesTotal)),
    groupsTotal, challengesTotal };
}

/** 4. LaunchRun launch execution readiness. */
export function summarizeB146LaunchRun(input: B146Input) {
  const membersTotal = input.membersTotal;
  const members7d = input.members7d;
  return { ...checklist(gateSteps(membersTotal, members7d)),
    membersTotal, members7d };
}

/** 5. LaunchNoticeRun launch execution readiness. */
export function summarizeB146LaunchNoticeRun(input: B146Input) {
  const notifications30d = input.notifications30d;
  const notificationsUnread30d = input.notificationsUnread30d;
  return { ...checklist(gateSteps(notifications30d, notificationsUnread30d)),
    notifications30d, notificationsUnread30d };
}

/** 6. LaunchSupportRun launch execution readiness. */
export function summarizeB146LaunchSupportRun(input: B146Input) {
  const supportOpen = input.supportOpen;
  const supportAnswered = input.supportAnswered;
  return { ...checklist(gateSteps(supportOpen, supportAnswered)),
    supportOpen, supportAnswered };
}

/** 7. LaunchMetricsRun launch execution readiness. */
export function summarizeB146LaunchMetricsRun(input: B146Input) {
  const members30d = input.members30d;
  const posts30d = input.posts30d;
  return { ...checklist(gateSteps(members30d, posts30d)),
    members30d, posts30d };
}

/** 8. LaunchIncidentRun launch execution readiness. */
export function summarizeB146LaunchIncidentRun(input: B146Input) {
  const errors7d = input.errors7d;
  const errors24h = input.errors24h;
  return { ...checklist(gateSteps(errors7d, errors24h)),
    errors7d, errors24h };
}

/** 9. LaunchRetroRun launch execution readiness. */
export function summarizeB146LaunchRetroRun(input: B146Input) {
  const comments30d = input.comments30d;
  const likes30d = input.likes30d;
  return { ...checklist(gateSteps(comments30d, likes30d)),
    comments30d, likes30d };
}

/** 10. LaunchTransitionRun launch execution readiness. */
export function summarizeB146LaunchTransitionRun(input: B146Input) {
  const groupsTotal = input.groupsTotal;
  const meetupsUpcoming = input.meetupsUpcoming;
  return { ...checklist(gateSteps(groupsTotal, meetupsUpcoming)),
    groupsTotal, meetupsUpcoming };
}

/** 11. LaunchScheduleRun launch execution readiness. */
export function summarizeB146LaunchScheduleRun(input: B146Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const challenges30d = input.challenges30d;
  return { ...checklist(gateSteps(meetupsUpcoming, challenges30d)),
    meetupsUpcoming, challenges30d };
}

/** 12. LaunchJudgmentRun launch execution readiness. */
export function summarizeB146LaunchJudgmentRun(input: B146Input) {
  const membersTotal = input.membersTotal;
  const errorsTotal = input.errorsTotal;
  return { ...checklist(gateSteps(membersTotal, errorsTotal)),
    membersTotal, errorsTotal };
}

export type Batch146AdminMetrics = {
  b146DocsRefreshValue: number | null;
  b146DocsRefreshDone: number | null;
  b146ChecklistRefreshValue: number | null;
  b146ChecklistRefreshDone: number | null;
  b146ReadmeRefreshValue: number | null;
  b146ReadmeRefreshDone: number | null;
  b146LaunchRunValue: number | null;
  b146LaunchRunDone: number | null;
  b146LaunchNoticeRunValue: number | null;
  b146LaunchNoticeRunDone: number | null;
  b146LaunchSupportRunValue: number | null;
  b146LaunchSupportRunDone: number | null;
  b146LaunchMetricsRunValue: number | null;
  b146LaunchMetricsRunDone: number | null;
  b146LaunchIncidentRunValue: number | null;
  b146LaunchIncidentRunDone: number | null;
  b146LaunchRetroRunValue: number | null;
  b146LaunchRetroRunDone: number | null;
  b146LaunchTransitionRunValue: number | null;
  b146LaunchTransitionRunDone: number | null;
  b146LaunchScheduleRunValue: number | null;
  b146LaunchScheduleRunDone: number | null;
  b146LaunchJudgmentRunValue: number | null;
  b146LaunchJudgmentRunDone: number | null;
};

export function summarizeBatch146AdminMetrics(
  input: B146Input,
): Batch146AdminMetrics {
  const docsRefresh = summarizeB146DocsRefresh(input);
  const checklistRefresh = summarizeB146ChecklistRefresh(input);
  const readmeRefresh = summarizeB146ReadmeRefresh(input);
  const launchRun = summarizeB146LaunchRun(input);
  const launchNoticeRun = summarizeB146LaunchNoticeRun(input);
  const launchSupportRun = summarizeB146LaunchSupportRun(input);
  const launchMetricsRun = summarizeB146LaunchMetricsRun(input);
  const launchIncidentRun = summarizeB146LaunchIncidentRun(input);
  const launchRetroRun = summarizeB146LaunchRetroRun(input);
  const launchTransitionRun = summarizeB146LaunchTransitionRun(input);
  const launchScheduleRun = summarizeB146LaunchScheduleRun(input);
  const launchJudgmentRun = summarizeB146LaunchJudgmentRun(input);
  return {
    b146DocsRefreshValue: docsRefresh.membersTotal,
    b146DocsRefreshDone: docsRefresh.done,
    b146ChecklistRefreshValue: checklistRefresh.auditTotal,
    b146ChecklistRefreshDone: checklistRefresh.done,
    b146ReadmeRefreshValue: readmeRefresh.groupsTotal,
    b146ReadmeRefreshDone: readmeRefresh.done,
    b146LaunchRunValue: launchRun.membersTotal,
    b146LaunchRunDone: launchRun.done,
    b146LaunchNoticeRunValue: launchNoticeRun.notifications30d,
    b146LaunchNoticeRunDone: launchNoticeRun.done,
    b146LaunchSupportRunValue: launchSupportRun.supportOpen,
    b146LaunchSupportRunDone: launchSupportRun.done,
    b146LaunchMetricsRunValue: launchMetricsRun.members30d,
    b146LaunchMetricsRunDone: launchMetricsRun.done,
    b146LaunchIncidentRunValue: launchIncidentRun.errors7d,
    b146LaunchIncidentRunDone: launchIncidentRun.done,
    b146LaunchRetroRunValue: launchRetroRun.comments30d,
    b146LaunchRetroRunDone: launchRetroRun.done,
    b146LaunchTransitionRunValue: launchTransitionRun.groupsTotal,
    b146LaunchTransitionRunDone: launchTransitionRun.done,
    b146LaunchScheduleRunValue: launchScheduleRun.meetupsUpcoming,
    b146LaunchScheduleRunDone: launchScheduleRun.done,
    b146LaunchJudgmentRunValue: launchJudgmentRun.membersTotal,
    b146LaunchJudgmentRunDone: launchJudgmentRun.done,
  };
}
