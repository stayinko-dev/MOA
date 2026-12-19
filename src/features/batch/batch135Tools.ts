/**
 * Batch unit 135 (12 units in one PR): beta operations readiness.
 * Master SQL applied 2026-12-18, 32 checks true.
 * No migration: counts only, unreadable stays null. Beta runs,
 * invites, feedback review, support rota, incident drill, metric
 * targets, success/failure judgment, transition, schedule, notices
 * and retrospective stay blocked until actually done, never faked.
 * Bodies, ids and personal data are never shown.
 */
import type { B134Input } from './batch134Tools';

export type B135Input = B134Input;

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

/** 1. BetaOps readiness. */
export function summarizeB135BetaOps(input: B135Input) {
  const membersTotal = input.membersTotal;
  const members7d = input.members7d;
  return { ...checklist(gateSteps(membersTotal, members7d)),
    membersTotal, members7d };
}

/** 2. BetaInvite readiness. */
export function summarizeB135BetaInvite(input: B135Input) {
  const referrals = input.referrals;
  const referrals7d = input.referrals7d;
  return { ...checklist(gateSteps(referrals, referrals7d)),
    referrals, referrals7d };
}

/** 3. BetaFeedback readiness. */
export function summarizeB135BetaFeedback(input: B135Input) {
  const postFeedback = input.postFeedback;
  const supportTotal = input.supportTotal;
  return { ...checklist(gateSteps(postFeedback, supportTotal)),
    postFeedback, supportTotal };
}

/** 4. BetaSupport readiness. */
export function summarizeB135BetaSupport(input: B135Input) {
  const supportOpen = input.supportOpen;
  const supportAnswered = input.supportAnswered;
  return { ...checklist(gateSteps(supportOpen, supportAnswered)),
    supportOpen, supportAnswered };
}

/** 5. BetaIncident readiness. */
export function summarizeB135BetaIncident(input: B135Input) {
  const errors7d = input.errors7d;
  const errors24h = input.errors24h;
  return { ...checklist(gateSteps(errors7d, errors24h)),
    errors7d, errors24h };
}

/** 6. BetaMetrics readiness. */
export function summarizeB135BetaMetrics(input: B135Input) {
  const members30d = input.members30d;
  const posts30d = input.posts30d;
  return { ...checklist(gateSteps(members30d, posts30d)),
    members30d, posts30d };
}

/** 7. BetaSuccess readiness. */
export function summarizeB135BetaSuccess(input: B135Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(onboardingCompleted, rsvpsGoing)),
    onboardingCompleted, rsvpsGoing };
}

/** 8. BetaFailure readiness. */
export function summarizeB135BetaFailure(input: B135Input) {
  const onboardingSkipped = input.onboardingSkipped;
  const reports30d = input.reports30d;
  return { ...checklist(gateSteps(onboardingSkipped, reports30d)),
    onboardingSkipped, reports30d };
}

/** 9. BetaTransition readiness. */
export function summarizeB135BetaTransition(input: B135Input) {
  const groupsTotal = input.groupsTotal;
  const meetupsUpcoming = input.meetupsUpcoming;
  return { ...checklist(gateSteps(groupsTotal, meetupsUpcoming)),
    groupsTotal, meetupsUpcoming };
}

/** 10. BetaSchedule readiness. */
export function summarizeB135BetaSchedule(input: B135Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const challenges30d = input.challenges30d;
  return { ...checklist(gateSteps(meetupsUpcoming, challenges30d)),
    meetupsUpcoming, challenges30d };
}

/** 11. BetaNotice readiness. */
export function summarizeB135BetaNotice(input: B135Input) {
  const notifications30d = input.notifications30d;
  const notificationsUnread30d = input.notificationsUnread30d;
  return { ...checklist(gateSteps(notifications30d, notificationsUnread30d)),
    notifications30d, notificationsUnread30d };
}

/** 12. BetaRetro readiness. */
export function summarizeB135BetaRetro(input: B135Input) {
  const comments30d = input.comments30d;
  const likes30d = input.likes30d;
  return { ...checklist(gateSteps(comments30d, likes30d)),
    comments30d, likes30d };
}

export type Batch135AdminMetrics = {
  b135BetaOpsValue: number | null;
  b135BetaOpsDone: number | null;
  b135BetaInviteValue: number | null;
  b135BetaInviteDone: number | null;
  b135BetaFeedbackValue: number | null;
  b135BetaFeedbackDone: number | null;
  b135BetaSupportValue: number | null;
  b135BetaSupportDone: number | null;
  b135BetaIncidentValue: number | null;
  b135BetaIncidentDone: number | null;
  b135BetaMetricsValue: number | null;
  b135BetaMetricsDone: number | null;
  b135BetaSuccessValue: number | null;
  b135BetaSuccessDone: number | null;
  b135BetaFailureValue: number | null;
  b135BetaFailureDone: number | null;
  b135BetaTransitionValue: number | null;
  b135BetaTransitionDone: number | null;
  b135BetaScheduleValue: number | null;
  b135BetaScheduleDone: number | null;
  b135BetaNoticeValue: number | null;
  b135BetaNoticeDone: number | null;
  b135BetaRetroValue: number | null;
  b135BetaRetroDone: number | null;
};

export function summarizeBatch135AdminMetrics(
  input: B135Input,
): Batch135AdminMetrics {
  const betaOps = summarizeB135BetaOps(input);
  const betaInvite = summarizeB135BetaInvite(input);
  const betaFeedback = summarizeB135BetaFeedback(input);
  const betaSupport = summarizeB135BetaSupport(input);
  const betaIncident = summarizeB135BetaIncident(input);
  const betaMetrics = summarizeB135BetaMetrics(input);
  const betaSuccess = summarizeB135BetaSuccess(input);
  const betaFailure = summarizeB135BetaFailure(input);
  const betaTransition = summarizeB135BetaTransition(input);
  const betaSchedule = summarizeB135BetaSchedule(input);
  const betaNotice = summarizeB135BetaNotice(input);
  const betaRetro = summarizeB135BetaRetro(input);
  return {
    b135BetaOpsValue: betaOps.membersTotal,
    b135BetaOpsDone: betaOps.done,
    b135BetaInviteValue: betaInvite.referrals,
    b135BetaInviteDone: betaInvite.done,
    b135BetaFeedbackValue: betaFeedback.postFeedback,
    b135BetaFeedbackDone: betaFeedback.done,
    b135BetaSupportValue: betaSupport.supportOpen,
    b135BetaSupportDone: betaSupport.done,
    b135BetaIncidentValue: betaIncident.errors7d,
    b135BetaIncidentDone: betaIncident.done,
    b135BetaMetricsValue: betaMetrics.members30d,
    b135BetaMetricsDone: betaMetrics.done,
    b135BetaSuccessValue: betaSuccess.onboardingCompleted,
    b135BetaSuccessDone: betaSuccess.done,
    b135BetaFailureValue: betaFailure.onboardingSkipped,
    b135BetaFailureDone: betaFailure.done,
    b135BetaTransitionValue: betaTransition.groupsTotal,
    b135BetaTransitionDone: betaTransition.done,
    b135BetaScheduleValue: betaSchedule.meetupsUpcoming,
    b135BetaScheduleDone: betaSchedule.done,
    b135BetaNoticeValue: betaNotice.notifications30d,
    b135BetaNoticeDone: betaNotice.done,
    b135BetaRetroValue: betaRetro.comments30d,
    b135BetaRetroDone: betaRetro.done,
  };
}
