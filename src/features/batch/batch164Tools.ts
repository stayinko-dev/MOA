/**
 * Batch unit 164 (12 units in one PR): launch execution
 * readiness. Master SQL applied 2026-12-18, 32 checks
 * true. No migration, no payment or social-login work:
 * counts only, unreadable stays null. Launch execution
 * stays blocked until actually run, never faked.
 * Bodies, ids and personal data never shown.
 */
import type { B163Input } from './batch163Tools';

export type B164Input = B163Input;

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

/** 1. LaunchRun launch execution readiness. */
export function summarizeB164LaunchRun(input: B164Input) {
  const membersTotal = input.membersTotal;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(membersTotal, supportOpen)),
    membersTotal, supportOpen };
}

/** 2. NoticeRun launch execution readiness. */
export function summarizeB164NoticeRun(input: B164Input) {
  const challengeAnnouncements = input.challengeAnnouncements;
  const groupPinnedPosts = input.groupPinnedPosts;
  return { ...checklist(gateSteps(challengeAnnouncements, groupPinnedPosts)),
    challengeAnnouncements, groupPinnedPosts };
}

/** 3. SupportRun launch execution readiness. */
export function summarizeB164SupportRun(input: B164Input) {
  const supportOpen = input.supportOpen;
  const supportTotal = input.supportTotal;
  return { ...checklist(gateSteps(supportOpen, supportTotal)),
    supportOpen, supportTotal };
}

/** 4. MetricsRun launch execution readiness. */
export function summarizeB164MetricsRun(input: B164Input) {
  const membersTotal = input.membersTotal;
  const postsTotal = input.postsTotal;
  return { ...checklist(gateSteps(membersTotal, postsTotal)),
    membersTotal, postsTotal };
}

/** 5. IncidentRun launch execution readiness. */
export function summarizeB164IncidentRun(input: B164Input) {
  const errors24h = input.errors24h;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(errors24h, supportOpen)),
    errors24h, supportOpen };
}

/** 6. RetroRun launch execution readiness. */
export function summarizeB164RetroRun(input: B164Input) {
  const supportTotal = input.supportTotal;
  const reportsTotal = input.reportsTotal;
  return { ...checklist(gateSteps(supportTotal, reportsTotal)),
    supportTotal, reportsTotal };
}

/** 7. TransitionRun launch execution readiness. */
export function summarizeB164TransitionRun(input: B164Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(onboardingCompleted, membersTotal)),
    onboardingCompleted, membersTotal };
}

/** 8. ScheduleRun launch execution readiness. */
export function summarizeB164ScheduleRun(input: B164Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(meetupsUpcoming, rsvpsGoing)),
    meetupsUpcoming, rsvpsGoing };
}

/** 9. JudgmentRun launch execution readiness. */
export function summarizeB164JudgmentRun(input: B164Input) {
  const membersTotal = input.membersTotal;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(membersTotal, supportOpen)),
    membersTotal, supportOpen };
}

/** 10. GateRun launch execution readiness. */
export function summarizeB164GateRun(input: B164Input) {
  const membersTotal = input.membersTotal;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(membersTotal, groupsTotal)),
    membersTotal, groupsTotal };
}

/** 11. BetaTransitionRun launch execution readiness. */
export function summarizeB164BetaTransitionRun(input: B164Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const posts30d = input.posts30d;
  return { ...checklist(gateSteps(onboardingCompleted, posts30d)),
    onboardingCompleted, posts30d };
}

/** 12. LaunchJudgmentRun launch execution readiness. */
export function summarizeB164LaunchJudgmentRun(input: B164Input) {
  const membersTotal = input.membersTotal;
  const errorsTotal = input.errorsTotal;
  return { ...checklist(gateSteps(membersTotal, errorsTotal)),
    membersTotal, errorsTotal };
}

export type Batch164AdminMetrics = {
  b164LaunchRunValue: number | null;
  b164LaunchRunDone: number | null;
  b164NoticeRunValue: number | null;
  b164NoticeRunDone: number | null;
  b164SupportRunValue: number | null;
  b164SupportRunDone: number | null;
  b164MetricsRunValue: number | null;
  b164MetricsRunDone: number | null;
  b164IncidentRunValue: number | null;
  b164IncidentRunDone: number | null;
  b164RetroRunValue: number | null;
  b164RetroRunDone: number | null;
  b164TransitionRunValue: number | null;
  b164TransitionRunDone: number | null;
  b164ScheduleRunValue: number | null;
  b164ScheduleRunDone: number | null;
  b164JudgmentRunValue: number | null;
  b164JudgmentRunDone: number | null;
  b164GateRunValue: number | null;
  b164GateRunDone: number | null;
  b164BetaTransitionRunValue: number | null;
  b164BetaTransitionRunDone: number | null;
  b164LaunchJudgmentRunValue: number | null;
  b164LaunchJudgmentRunDone: number | null;
};

export function summarizeBatch164AdminMetrics(
  input: B164Input,
): Batch164AdminMetrics {
  const launchRun = summarizeB164LaunchRun(input);
  const noticeRun = summarizeB164NoticeRun(input);
  const supportRun = summarizeB164SupportRun(input);
  const metricsRun = summarizeB164MetricsRun(input);
  const incidentRun = summarizeB164IncidentRun(input);
  const retroRun = summarizeB164RetroRun(input);
  const transitionRun = summarizeB164TransitionRun(input);
  const scheduleRun = summarizeB164ScheduleRun(input);
  const judgmentRun = summarizeB164JudgmentRun(input);
  const gateRun = summarizeB164GateRun(input);
  const betaTransitionRun = summarizeB164BetaTransitionRun(input);
  const launchJudgmentRun = summarizeB164LaunchJudgmentRun(input);
  return {
    b164LaunchRunValue: launchRun.membersTotal,
    b164LaunchRunDone: launchRun.done,
    b164NoticeRunValue: noticeRun.challengeAnnouncements,
    b164NoticeRunDone: noticeRun.done,
    b164SupportRunValue: supportRun.supportOpen,
    b164SupportRunDone: supportRun.done,
    b164MetricsRunValue: metricsRun.membersTotal,
    b164MetricsRunDone: metricsRun.done,
    b164IncidentRunValue: incidentRun.errors24h,
    b164IncidentRunDone: incidentRun.done,
    b164RetroRunValue: retroRun.supportTotal,
    b164RetroRunDone: retroRun.done,
    b164TransitionRunValue: transitionRun.onboardingCompleted,
    b164TransitionRunDone: transitionRun.done,
    b164ScheduleRunValue: scheduleRun.meetupsUpcoming,
    b164ScheduleRunDone: scheduleRun.done,
    b164JudgmentRunValue: judgmentRun.membersTotal,
    b164JudgmentRunDone: judgmentRun.done,
    b164GateRunValue: gateRun.membersTotal,
    b164GateRunDone: gateRun.done,
    b164BetaTransitionRunValue: betaTransitionRun.onboardingCompleted,
    b164BetaTransitionRunDone: betaTransitionRun.done,
    b164LaunchJudgmentRunValue: launchJudgmentRun.membersTotal,
    b164LaunchJudgmentRunDone: launchJudgmentRun.done,
  };
}
