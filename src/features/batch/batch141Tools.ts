/**
 * Batch unit 141 (12 units in one PR): real-account verification
 * run readiness, from signup to account deletion. Master SQL
 * applied 2026-12-18, 32 checks true. No migration: counts only,
 * unreadable stays null. The actual real-account run stays
 * blocked until a person runs it, never faked. Bodies, ids and
 * personal data are never shown.
 */
import type { B140Input } from './batch140Tools';

export type B141Input = B140Input;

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

/** 1. AccountRun readiness. */
export function summarizeB141AccountRun(input: B141Input) {
  const membersTotal = input.membersTotal;
  const posts7d = input.posts7d;
  return { ...checklist(gateSteps(membersTotal, posts7d)),
    membersTotal, posts7d };
}

/** 2. Essential13Run readiness. */
export function summarizeB141Essential13Run(input: B141Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(onboardingCompleted, rsvpsGoing)),
    onboardingCompleted, rsvpsGoing };
}

/** 3. SignupRun readiness. */
export function summarizeB141SignupRun(input: B141Input) {
  const members7d = input.members7d;
  const members30d = input.members30d;
  return { ...checklist(gateSteps(members7d, members30d)),
    members7d, members30d };
}

/** 4. EmailRun readiness. */
export function summarizeB141EmailRun(input: B141Input) {
  const members30d = input.members30d;
  const onboardingCompleted = input.onboardingCompleted;
  return { ...checklist(gateSteps(members30d, onboardingCompleted)),
    members30d, onboardingCompleted };
}

/** 5. OnboardingRun readiness. */
export function summarizeB141OnboardingRun(input: B141Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const onboardingSkipped = input.onboardingSkipped;
  return { ...checklist(gateSteps(onboardingCompleted, onboardingSkipped)),
    onboardingCompleted, onboardingSkipped };
}

/** 6. ComposeRun readiness. */
export function summarizeB141ComposeRun(input: B141Input) {
  const posts7d = input.posts7d;
  const draftPosts = input.draftPosts;
  return { ...checklist(gateSteps(posts7d, draftPosts)),
    posts7d, draftPosts };
}

/** 7. MeetupRun readiness. */
export function summarizeB141MeetupRun(input: B141Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(meetupsUpcoming, rsvpsGoing)),
    meetupsUpcoming, rsvpsGoing };
}

/** 8. MessageRun readiness. */
export function summarizeB141MessageRun(input: B141Input) {
  const messagesTotal = input.messagesTotal;
  const messageReplies = input.messageReplies;
  return { ...checklist(gateSteps(messagesTotal, messageReplies)),
    messagesTotal, messageReplies };
}

/** 9. ReportRun readiness. */
export function summarizeB141ReportRun(input: B141Input) {
  const reportsTotal = input.reportsTotal;
  const reports30d = input.reports30d;
  return { ...checklist(gateSteps(reportsTotal, reports30d)),
    reportsTotal, reports30d };
}

/** 10. BlockRun readiness. */
export function summarizeB141BlockRun(input: B141Input) {
  const blocks = input.blocks;
  const blocks30d = input.blocks30d;
  return { ...checklist(gateSteps(blocks, blocks30d)),
    blocks, blocks30d };
}

/** 11. LogoutRun readiness. */
export function summarizeB141LogoutRun(input: B141Input) {
  const membersTotal = input.membersTotal;
  const pushCount = input.pushCount;
  return { ...checklist(gateSteps(membersTotal, pushCount)),
    membersTotal, pushCount };
}

/** 12. DeletionRun readiness. */
export function summarizeB141DeletionRun(input: B141Input) {
  const dataExports = input.dataExports;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(dataExports, membersTotal)),
    dataExports, membersTotal };
}

export type Batch141AdminMetrics = {
  b141AccountRunValue: number | null;
  b141AccountRunDone: number | null;
  b141Essential13RunValue: number | null;
  b141Essential13RunDone: number | null;
  b141SignupRunValue: number | null;
  b141SignupRunDone: number | null;
  b141EmailRunValue: number | null;
  b141EmailRunDone: number | null;
  b141OnboardingRunValue: number | null;
  b141OnboardingRunDone: number | null;
  b141ComposeRunValue: number | null;
  b141ComposeRunDone: number | null;
  b141MeetupRunValue: number | null;
  b141MeetupRunDone: number | null;
  b141MessageRunValue: number | null;
  b141MessageRunDone: number | null;
  b141ReportRunValue: number | null;
  b141ReportRunDone: number | null;
  b141BlockRunValue: number | null;
  b141BlockRunDone: number | null;
  b141LogoutRunValue: number | null;
  b141LogoutRunDone: number | null;
  b141DeletionRunValue: number | null;
  b141DeletionRunDone: number | null;
};

export function summarizeBatch141AdminMetrics(
  input: B141Input,
): Batch141AdminMetrics {
  const accountRun = summarizeB141AccountRun(input);
  const essential13Run = summarizeB141Essential13Run(input);
  const signupRun = summarizeB141SignupRun(input);
  const emailRun = summarizeB141EmailRun(input);
  const onboardingRun = summarizeB141OnboardingRun(input);
  const composeRun = summarizeB141ComposeRun(input);
  const meetupRun = summarizeB141MeetupRun(input);
  const messageRun = summarizeB141MessageRun(input);
  const reportRun = summarizeB141ReportRun(input);
  const blockRun = summarizeB141BlockRun(input);
  const logoutRun = summarizeB141LogoutRun(input);
  const deletionRun = summarizeB141DeletionRun(input);
  return {
    b141AccountRunValue: accountRun.membersTotal,
    b141AccountRunDone: accountRun.done,
    b141Essential13RunValue: essential13Run.onboardingCompleted,
    b141Essential13RunDone: essential13Run.done,
    b141SignupRunValue: signupRun.members7d,
    b141SignupRunDone: signupRun.done,
    b141EmailRunValue: emailRun.members30d,
    b141EmailRunDone: emailRun.done,
    b141OnboardingRunValue: onboardingRun.onboardingCompleted,
    b141OnboardingRunDone: onboardingRun.done,
    b141ComposeRunValue: composeRun.posts7d,
    b141ComposeRunDone: composeRun.done,
    b141MeetupRunValue: meetupRun.meetupsUpcoming,
    b141MeetupRunDone: meetupRun.done,
    b141MessageRunValue: messageRun.messagesTotal,
    b141MessageRunDone: messageRun.done,
    b141ReportRunValue: reportRun.reportsTotal,
    b141ReportRunDone: reportRun.done,
    b141BlockRunValue: blockRun.blocks,
    b141BlockRunDone: blockRun.done,
    b141LogoutRunValue: logoutRun.membersTotal,
    b141LogoutRunDone: logoutRun.done,
    b141DeletionRunValue: deletionRun.dataExports,
    b141DeletionRunDone: deletionRun.done,
  };
}
