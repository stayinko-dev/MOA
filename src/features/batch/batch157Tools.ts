/**
 * Batch unit 157 (12 units in one PR): verification
 * execution readiness. Master SQL applied 2026-12-18, 32
 * checks true. No migration, no payment or social-login
 * work: counts only, unreadable stays null. Verification
 * stays blocked until actually run with a real account,
 * never faked. Bodies, ids and personal data never shown.
 */
import type { B156Input } from './batch156Tools';

export type B157Input = B156Input;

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

/** 1. VerifyOrderRun verification execution readiness. */
export function summarizeB157VerifyOrderRun(input: B157Input) {
  const membersTotal = input.membersTotal;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(membersTotal, groupsTotal)),
    membersTotal, groupsTotal };
}

/** 2. Essential13Run verification execution readiness. */
export function summarizeB157Essential13Run(input: B157Input) {
  const membersTotal = input.membersTotal;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(membersTotal, supportOpen)),
    membersTotal, supportOpen };
}

/** 3. SignupRun verification execution readiness. */
export function summarizeB157SignupRun(input: B157Input) {
  const members30d = input.members30d;
  const members7d = input.members7d;
  return { ...checklist(gateSteps(members30d, members7d)),
    members30d, members7d };
}

/** 4. MailRun verification execution readiness. */
export function summarizeB157MailRun(input: B157Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const members30d = input.members30d;
  return { ...checklist(gateSteps(onboardingCompleted, members30d)),
    onboardingCompleted, members30d };
}

/** 5. OnboardingRun verification execution readiness. */
export function summarizeB157OnboardingRun(input: B157Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const onboardingSkipped = input.onboardingSkipped;
  return { ...checklist(gateSteps(onboardingCompleted, onboardingSkipped)),
    onboardingCompleted, onboardingSkipped };
}

/** 6. PostRun verification execution readiness. */
export function summarizeB157PostRun(input: B157Input) {
  const postsTotal = input.postsTotal;
  const posts30d = input.posts30d;
  return { ...checklist(gateSteps(postsTotal, posts30d)),
    postsTotal, posts30d };
}

/** 7. MeetupRun verification execution readiness. */
export function summarizeB157MeetupRun(input: B157Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(meetupsUpcoming, rsvpsGoing)),
    meetupsUpcoming, rsvpsGoing };
}

/** 8. MessageRun verification execution readiness. */
export function summarizeB157MessageRun(input: B157Input) {
  const messagesTotal = input.messagesTotal;
  const messageReplies = input.messageReplies;
  return { ...checklist(gateSteps(messagesTotal, messageReplies)),
    messagesTotal, messageReplies };
}

/** 9. ReportRun verification execution readiness. */
export function summarizeB157ReportRun(input: B157Input) {
  const reportsTotal = input.reportsTotal;
  const reports30d = input.reports30d;
  return { ...checklist(gateSteps(reportsTotal, reports30d)),
    reportsTotal, reports30d };
}

/** 10. BlockRun verification execution readiness. */
export function summarizeB157BlockRun(input: B157Input) {
  const blocks = input.blocks;
  const blocks30d = input.blocks30d;
  return { ...checklist(gateSteps(blocks, blocks30d)),
    blocks, blocks30d };
}

/** 11. LogoutRun verification execution readiness. */
export function summarizeB157LogoutRun(input: B157Input) {
  const members7d = input.members7d;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(members7d, membersTotal)),
    members7d, membersTotal };
}

/** 12. DeleteRun verification execution readiness. */
export function summarizeB157DeleteRun(input: B157Input) {
  const dataExports = input.dataExports;
  const dataExports30d = input.dataExports30d;
  return { ...checklist(gateSteps(dataExports, dataExports30d)),
    dataExports, dataExports30d };
}

export type Batch157AdminMetrics = {
  b157VerifyOrderRunValue: number | null;
  b157VerifyOrderRunDone: number | null;
  b157Essential13RunValue: number | null;
  b157Essential13RunDone: number | null;
  b157SignupRunValue: number | null;
  b157SignupRunDone: number | null;
  b157MailRunValue: number | null;
  b157MailRunDone: number | null;
  b157OnboardingRunValue: number | null;
  b157OnboardingRunDone: number | null;
  b157PostRunValue: number | null;
  b157PostRunDone: number | null;
  b157MeetupRunValue: number | null;
  b157MeetupRunDone: number | null;
  b157MessageRunValue: number | null;
  b157MessageRunDone: number | null;
  b157ReportRunValue: number | null;
  b157ReportRunDone: number | null;
  b157BlockRunValue: number | null;
  b157BlockRunDone: number | null;
  b157LogoutRunValue: number | null;
  b157LogoutRunDone: number | null;
  b157DeleteRunValue: number | null;
  b157DeleteRunDone: number | null;
};

export function summarizeBatch157AdminMetrics(
  input: B157Input,
): Batch157AdminMetrics {
  const verifyOrderRun = summarizeB157VerifyOrderRun(input);
  const essential13Run = summarizeB157Essential13Run(input);
  const signupRun = summarizeB157SignupRun(input);
  const mailRun = summarizeB157MailRun(input);
  const onboardingRun = summarizeB157OnboardingRun(input);
  const postRun = summarizeB157PostRun(input);
  const meetupRun = summarizeB157MeetupRun(input);
  const messageRun = summarizeB157MessageRun(input);
  const reportRun = summarizeB157ReportRun(input);
  const blockRun = summarizeB157BlockRun(input);
  const logoutRun = summarizeB157LogoutRun(input);
  const deleteRun = summarizeB157DeleteRun(input);
  return {
    b157VerifyOrderRunValue: verifyOrderRun.membersTotal,
    b157VerifyOrderRunDone: verifyOrderRun.done,
    b157Essential13RunValue: essential13Run.membersTotal,
    b157Essential13RunDone: essential13Run.done,
    b157SignupRunValue: signupRun.members30d,
    b157SignupRunDone: signupRun.done,
    b157MailRunValue: mailRun.onboardingCompleted,
    b157MailRunDone: mailRun.done,
    b157OnboardingRunValue: onboardingRun.onboardingCompleted,
    b157OnboardingRunDone: onboardingRun.done,
    b157PostRunValue: postRun.postsTotal,
    b157PostRunDone: postRun.done,
    b157MeetupRunValue: meetupRun.meetupsUpcoming,
    b157MeetupRunDone: meetupRun.done,
    b157MessageRunValue: messageRun.messagesTotal,
    b157MessageRunDone: messageRun.done,
    b157ReportRunValue: reportRun.reportsTotal,
    b157ReportRunDone: reportRun.done,
    b157BlockRunValue: blockRun.blocks,
    b157BlockRunDone: blockRun.done,
    b157LogoutRunValue: logoutRun.members7d,
    b157LogoutRunDone: logoutRun.done,
    b157DeleteRunValue: deleteRun.dataExports,
    b157DeleteRunDone: deleteRun.done,
  };
}
