/**
 * Batch unit 160 (12 units in one PR): beta execution
 * readiness. Master SQL applied 2026-12-18, 32 checks true.
 * No migration, no payment or social-login work: counts
 * only, unreadable stays null. Beta execution stays
 * blocked until actually run with real members, never
 * faked. Bodies, ids and personal data never shown.
 */
import type { B159Input } from './batch159Tools';

export type B160Input = B159Input;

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
export function summarizeB160BetaRun(input: B160Input) {
  const membersTotal = input.membersTotal;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(membersTotal, supportOpen)),
    membersTotal, supportOpen };
}

/** 2. InviteRun beta execution readiness. */
export function summarizeB160InviteRun(input: B160Input) {
  const referrals = input.referrals;
  const referrals30d = input.referrals30d;
  return { ...checklist(gateSteps(referrals, referrals30d)),
    referrals, referrals30d };
}

/** 3. NoticeRun beta execution readiness. */
export function summarizeB160NoticeRun(input: B160Input) {
  const challengeAnnouncements = input.challengeAnnouncements;
  const groupPinnedPosts = input.groupPinnedPosts;
  return { ...checklist(gateSteps(challengeAnnouncements, groupPinnedPosts)),
    challengeAnnouncements, groupPinnedPosts };
}

/** 4. SupportRun beta execution readiness. */
export function summarizeB160SupportRun(input: B160Input) {
  const supportOpen = input.supportOpen;
  const supportTotal = input.supportTotal;
  return { ...checklist(gateSteps(supportOpen, supportTotal)),
    supportOpen, supportTotal };
}

/** 5. FeedbackRun beta execution readiness. */
export function summarizeB160FeedbackRun(input: B160Input) {
  const postFeedback = input.postFeedback;
  const support30d = input.support30d;
  return { ...checklist(gateSteps(postFeedback, support30d)),
    postFeedback, support30d };
}

/** 6. MetricsRun beta execution readiness. */
export function summarizeB160MetricsRun(input: B160Input) {
  const membersTotal = input.membersTotal;
  const postsTotal = input.postsTotal;
  return { ...checklist(gateSteps(membersTotal, postsTotal)),
    membersTotal, postsTotal };
}

/** 7. IncidentRun beta execution readiness. */
export function summarizeB160IncidentRun(input: B160Input) {
  const errors24h = input.errors24h;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(errors24h, supportOpen)),
    errors24h, supportOpen };
}

/** 8. RetroRun beta execution readiness. */
export function summarizeB160RetroRun(input: B160Input) {
  const supportTotal = input.supportTotal;
  const reportsTotal = input.reportsTotal;
  return { ...checklist(gateSteps(supportTotal, reportsTotal)),
    supportTotal, reportsTotal };
}

/** 9. TransitionRun beta execution readiness. */
export function summarizeB160TransitionRun(input: B160Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(onboardingCompleted, membersTotal)),
    onboardingCompleted, membersTotal };
}

/** 10. ScheduleRun beta execution readiness. */
export function summarizeB160ScheduleRun(input: B160Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(meetupsUpcoming, rsvpsGoing)),
    meetupsUpcoming, rsvpsGoing };
}

/** 11. SuccessRun beta execution readiness. */
export function summarizeB160SuccessRun(input: B160Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const posts30d = input.posts30d;
  return { ...checklist(gateSteps(onboardingCompleted, posts30d)),
    onboardingCompleted, posts30d };
}

/** 12. FailureRun beta execution readiness. */
export function summarizeB160FailureRun(input: B160Input) {
  const errorsTotal = input.errorsTotal;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(errorsTotal, supportOpen)),
    errorsTotal, supportOpen };
}

export type Batch160AdminMetrics = {
  b160BetaRunValue: number | null;
  b160BetaRunDone: number | null;
  b160InviteRunValue: number | null;
  b160InviteRunDone: number | null;
  b160NoticeRunValue: number | null;
  b160NoticeRunDone: number | null;
  b160SupportRunValue: number | null;
  b160SupportRunDone: number | null;
  b160FeedbackRunValue: number | null;
  b160FeedbackRunDone: number | null;
  b160MetricsRunValue: number | null;
  b160MetricsRunDone: number | null;
  b160IncidentRunValue: number | null;
  b160IncidentRunDone: number | null;
  b160RetroRunValue: number | null;
  b160RetroRunDone: number | null;
  b160TransitionRunValue: number | null;
  b160TransitionRunDone: number | null;
  b160ScheduleRunValue: number | null;
  b160ScheduleRunDone: number | null;
  b160SuccessRunValue: number | null;
  b160SuccessRunDone: number | null;
  b160FailureRunValue: number | null;
  b160FailureRunDone: number | null;
};

export function summarizeBatch160AdminMetrics(
  input: B160Input,
): Batch160AdminMetrics {
  const betaRun = summarizeB160BetaRun(input);
  const inviteRun = summarizeB160InviteRun(input);
  const noticeRun = summarizeB160NoticeRun(input);
  const supportRun = summarizeB160SupportRun(input);
  const feedbackRun = summarizeB160FeedbackRun(input);
  const metricsRun = summarizeB160MetricsRun(input);
  const incidentRun = summarizeB160IncidentRun(input);
  const retroRun = summarizeB160RetroRun(input);
  const transitionRun = summarizeB160TransitionRun(input);
  const scheduleRun = summarizeB160ScheduleRun(input);
  const successRun = summarizeB160SuccessRun(input);
  const failureRun = summarizeB160FailureRun(input);
  return {
    b160BetaRunValue: betaRun.membersTotal,
    b160BetaRunDone: betaRun.done,
    b160InviteRunValue: inviteRun.referrals,
    b160InviteRunDone: inviteRun.done,
    b160NoticeRunValue: noticeRun.challengeAnnouncements,
    b160NoticeRunDone: noticeRun.done,
    b160SupportRunValue: supportRun.supportOpen,
    b160SupportRunDone: supportRun.done,
    b160FeedbackRunValue: feedbackRun.postFeedback,
    b160FeedbackRunDone: feedbackRun.done,
    b160MetricsRunValue: metricsRun.membersTotal,
    b160MetricsRunDone: metricsRun.done,
    b160IncidentRunValue: incidentRun.errors24h,
    b160IncidentRunDone: incidentRun.done,
    b160RetroRunValue: retroRun.supportTotal,
    b160RetroRunDone: retroRun.done,
    b160TransitionRunValue: transitionRun.onboardingCompleted,
    b160TransitionRunDone: transitionRun.done,
    b160ScheduleRunValue: scheduleRun.meetupsUpcoming,
    b160ScheduleRunDone: scheduleRun.done,
    b160SuccessRunValue: successRun.onboardingCompleted,
    b160SuccessRunDone: successRun.done,
    b160FailureRunValue: failureRun.errorsTotal,
    b160FailureRunDone: failureRun.done,
  };
}
