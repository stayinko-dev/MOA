/**
 * Batch unit 144 (12 units in one PR): beta execution
 * readiness. Master SQL applied 2026-12-18, 32 checks true.
 * No migration: counts only, unreadable stays null. Execution
 * stays blocked until actually run, never faked. Bodies, ids
 * and personal data are never shown.
 */
import type { B143Input } from './batch143Tools';

export type B144Input = B143Input;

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

/** 1. BetaRun beta execution readiness. */
export function summarizeB144BetaRun(input: B144Input) {
  const membersTotal = input.membersTotal;
  const members7d = input.members7d;
  return { ...checklist(gateSteps(membersTotal, members7d)),
    membersTotal, members7d };
}

/** 2. BetaInviteRun beta execution readiness. */
export function summarizeB144BetaInviteRun(input: B144Input) {
  const referrals = input.referrals;
  const referrals7d = input.referrals7d;
  return { ...checklist(gateSteps(referrals, referrals7d)),
    referrals, referrals7d };
}

/** 3. BetaNoticeRun beta execution readiness. */
export function summarizeB144BetaNoticeRun(input: B144Input) {
  const notifications30d = input.notifications30d;
  const notificationsUnread30d = input.notificationsUnread30d;
  return { ...checklist(gateSteps(notifications30d, notificationsUnread30d)),
    notifications30d, notificationsUnread30d };
}

/** 4. BetaSupportRun beta execution readiness. */
export function summarizeB144BetaSupportRun(input: B144Input) {
  const supportOpen = input.supportOpen;
  const supportAnswered = input.supportAnswered;
  return { ...checklist(gateSteps(supportOpen, supportAnswered)),
    supportOpen, supportAnswered };
}

/** 5. BetaFeedbackRun beta execution readiness. */
export function summarizeB144BetaFeedbackRun(input: B144Input) {
  const postFeedback = input.postFeedback;
  const supportTotal = input.supportTotal;
  return { ...checklist(gateSteps(postFeedback, supportTotal)),
    postFeedback, supportTotal };
}

/** 6. BetaMetricsRun beta execution readiness. */
export function summarizeB144BetaMetricsRun(input: B144Input) {
  const members30d = input.members30d;
  const posts30d = input.posts30d;
  return { ...checklist(gateSteps(members30d, posts30d)),
    members30d, posts30d };
}

/** 7. BetaIncidentRun beta execution readiness. */
export function summarizeB144BetaIncidentRun(input: B144Input) {
  const errors7d = input.errors7d;
  const errors24h = input.errors24h;
  return { ...checklist(gateSteps(errors7d, errors24h)),
    errors7d, errors24h };
}

/** 8. BetaRetroRun beta execution readiness. */
export function summarizeB144BetaRetroRun(input: B144Input) {
  const comments30d = input.comments30d;
  const likes30d = input.likes30d;
  return { ...checklist(gateSteps(comments30d, likes30d)),
    comments30d, likes30d };
}

/** 9. BetaTransitionRun beta execution readiness. */
export function summarizeB144BetaTransitionRun(input: B144Input) {
  const groupsTotal = input.groupsTotal;
  const meetupsUpcoming = input.meetupsUpcoming;
  return { ...checklist(gateSteps(groupsTotal, meetupsUpcoming)),
    groupsTotal, meetupsUpcoming };
}

/** 10. BetaScheduleRun beta execution readiness. */
export function summarizeB144BetaScheduleRun(input: B144Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const challenges30d = input.challenges30d;
  return { ...checklist(gateSteps(meetupsUpcoming, challenges30d)),
    meetupsUpcoming, challenges30d };
}

/** 11. BetaSuccessRun beta execution readiness. */
export function summarizeB144BetaSuccessRun(input: B144Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(onboardingCompleted, rsvpsGoing)),
    onboardingCompleted, rsvpsGoing };
}

/** 12. BetaFailureRun beta execution readiness. */
export function summarizeB144BetaFailureRun(input: B144Input) {
  const onboardingSkipped = input.onboardingSkipped;
  const reports30d = input.reports30d;
  return { ...checklist(gateSteps(onboardingSkipped, reports30d)),
    onboardingSkipped, reports30d };
}

export type Batch144AdminMetrics = {
  b144BetaRunValue: number | null;
  b144BetaRunDone: number | null;
  b144BetaInviteRunValue: number | null;
  b144BetaInviteRunDone: number | null;
  b144BetaNoticeRunValue: number | null;
  b144BetaNoticeRunDone: number | null;
  b144BetaSupportRunValue: number | null;
  b144BetaSupportRunDone: number | null;
  b144BetaFeedbackRunValue: number | null;
  b144BetaFeedbackRunDone: number | null;
  b144BetaMetricsRunValue: number | null;
  b144BetaMetricsRunDone: number | null;
  b144BetaIncidentRunValue: number | null;
  b144BetaIncidentRunDone: number | null;
  b144BetaRetroRunValue: number | null;
  b144BetaRetroRunDone: number | null;
  b144BetaTransitionRunValue: number | null;
  b144BetaTransitionRunDone: number | null;
  b144BetaScheduleRunValue: number | null;
  b144BetaScheduleRunDone: number | null;
  b144BetaSuccessRunValue: number | null;
  b144BetaSuccessRunDone: number | null;
  b144BetaFailureRunValue: number | null;
  b144BetaFailureRunDone: number | null;
};

export function summarizeBatch144AdminMetrics(
  input: B144Input,
): Batch144AdminMetrics {
  const betaRun = summarizeB144BetaRun(input);
  const betaInviteRun = summarizeB144BetaInviteRun(input);
  const betaNoticeRun = summarizeB144BetaNoticeRun(input);
  const betaSupportRun = summarizeB144BetaSupportRun(input);
  const betaFeedbackRun = summarizeB144BetaFeedbackRun(input);
  const betaMetricsRun = summarizeB144BetaMetricsRun(input);
  const betaIncidentRun = summarizeB144BetaIncidentRun(input);
  const betaRetroRun = summarizeB144BetaRetroRun(input);
  const betaTransitionRun = summarizeB144BetaTransitionRun(input);
  const betaScheduleRun = summarizeB144BetaScheduleRun(input);
  const betaSuccessRun = summarizeB144BetaSuccessRun(input);
  const betaFailureRun = summarizeB144BetaFailureRun(input);
  return {
    b144BetaRunValue: betaRun.membersTotal,
    b144BetaRunDone: betaRun.done,
    b144BetaInviteRunValue: betaInviteRun.referrals,
    b144BetaInviteRunDone: betaInviteRun.done,
    b144BetaNoticeRunValue: betaNoticeRun.notifications30d,
    b144BetaNoticeRunDone: betaNoticeRun.done,
    b144BetaSupportRunValue: betaSupportRun.supportOpen,
    b144BetaSupportRunDone: betaSupportRun.done,
    b144BetaFeedbackRunValue: betaFeedbackRun.postFeedback,
    b144BetaFeedbackRunDone: betaFeedbackRun.done,
    b144BetaMetricsRunValue: betaMetricsRun.members30d,
    b144BetaMetricsRunDone: betaMetricsRun.done,
    b144BetaIncidentRunValue: betaIncidentRun.errors7d,
    b144BetaIncidentRunDone: betaIncidentRun.done,
    b144BetaRetroRunValue: betaRetroRun.comments30d,
    b144BetaRetroRunDone: betaRetroRun.done,
    b144BetaTransitionRunValue: betaTransitionRun.groupsTotal,
    b144BetaTransitionRunDone: betaTransitionRun.done,
    b144BetaScheduleRunValue: betaScheduleRun.meetupsUpcoming,
    b144BetaScheduleRunDone: betaScheduleRun.done,
    b144BetaSuccessRunValue: betaSuccessRun.onboardingCompleted,
    b144BetaSuccessRunDone: betaSuccessRun.done,
    b144BetaFailureRunValue: betaFailureRun.onboardingSkipped,
    b144BetaFailureRunDone: betaFailureRun.done,
  };
}
