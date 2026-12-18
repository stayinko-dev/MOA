/**
 * Batch unit 131 (12 units in one PR): real-account verification
 * preparation. Master SQL applied 2026-12-18, 32 checks true.
 * Panels show real counts and keep the real-account walk-through
 * step blocked until a person actually runs it. No migration:
 * counts only, unreadable stays null. Bodies, reasons, ids,
 * tokens and endpoints are never shown.
 */
import type { B130Input } from './batch130Tools';

export type B131Input = B130Input;

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});

/** 1. VerifyOrder preparation. */
export function summarizeB131VerifyOrder(input: B131Input) {
  const steps = [
    { id: 'primaryReadable', done: input.membersTotal !== null },
    { id: 'secondaryReadable', done: input.posts30d !== null },
    { id: 'sqlApplied', done: true },
    { id: 'realAccountWalk', done: false },
  ];
  return { ...checklist(steps), membersTotal: input.membersTotal, posts30d: input.posts30d };
}

/** 2. SignupVerify preparation. */
export function summarizeB131SignupVerify(input: B131Input) {
  const steps = [
    { id: 'primaryReadable', done: input.members7d !== null },
    { id: 'secondaryReadable', done: input.membersTotal !== null },
    { id: 'sqlApplied', done: true },
    { id: 'realAccountWalk', done: false },
  ];
  return { ...checklist(steps), members7d: input.members7d, membersTotal: input.membersTotal };
}

/** 3. MailVerify preparation. */
export function summarizeB131MailVerify(input: B131Input) {
  const steps = [
    { id: 'primaryReadable', done: input.members30d !== null },
    { id: 'secondaryReadable', done: input.onboardingCompleted !== null },
    { id: 'sqlApplied', done: true },
    { id: 'realAccountWalk', done: false },
  ];
  return { ...checklist(steps), members30d: input.members30d, onboardingCompleted: input.onboardingCompleted };
}

/** 4. OnboardingVerify preparation. */
export function summarizeB131OnboardingVerify(input: B131Input) {
  const steps = [
    { id: 'primaryReadable', done: input.onboardingCompleted !== null },
    { id: 'secondaryReadable', done: input.onboardingSkipped !== null },
    { id: 'sqlApplied', done: true },
    { id: 'realAccountWalk', done: false },
  ];
  return { ...checklist(steps), onboardingCompleted: input.onboardingCompleted, onboardingSkipped: input.onboardingSkipped };
}

/** 5. PostVerify preparation. */
export function summarizeB131PostVerify(input: B131Input) {
  const steps = [
    { id: 'primaryReadable', done: input.posts7d !== null },
    { id: 'secondaryReadable', done: input.posts30d !== null },
    { id: 'sqlApplied', done: true },
    { id: 'realAccountWalk', done: false },
  ];
  return { ...checklist(steps), posts7d: input.posts7d, posts30d: input.posts30d };
}

/** 6. MeetupVerify preparation. */
export function summarizeB131MeetupVerify(input: B131Input) {
  const steps = [
    { id: 'primaryReadable', done: input.meetupsUpcoming !== null },
    { id: 'secondaryReadable', done: input.rsvpsGoing !== null },
    { id: 'sqlApplied', done: true },
    { id: 'realAccountWalk', done: false },
  ];
  return { ...checklist(steps), meetupsUpcoming: input.meetupsUpcoming, rsvpsGoing: input.rsvpsGoing };
}

/** 7. ChallengeVerify preparation. */
export function summarizeB131ChallengeVerify(input: B131Input) {
  const steps = [
    { id: 'primaryReadable', done: input.challengesTotal !== null },
    { id: 'secondaryReadable', done: input.challenges30d !== null },
    { id: 'sqlApplied', done: true },
    { id: 'realAccountWalk', done: false },
  ];
  return { ...checklist(steps), challengesTotal: input.challengesTotal, challenges30d: input.challenges30d };
}

/** 8. MessageVerify preparation. */
export function summarizeB131MessageVerify(input: B131Input) {
  const steps = [
    { id: 'primaryReadable', done: input.messagesTotal !== null },
    { id: 'secondaryReadable', done: input.messageReplies !== null },
    { id: 'sqlApplied', done: true },
    { id: 'realAccountWalk', done: false },
  ];
  return { ...checklist(steps), messagesTotal: input.messagesTotal, messageReplies: input.messageReplies };
}

/** 9. ReportVerify preparation. */
export function summarizeB131ReportVerify(input: B131Input) {
  const steps = [
    { id: 'primaryReadable', done: input.reportsTotal !== null },
    { id: 'secondaryReadable', done: input.reports30d !== null },
    { id: 'sqlApplied', done: true },
    { id: 'realAccountWalk', done: false },
  ];
  return { ...checklist(steps), reportsTotal: input.reportsTotal, reports30d: input.reports30d };
}

/** 10. BlockVerify preparation. */
export function summarizeB131BlockVerify(input: B131Input) {
  const steps = [
    { id: 'primaryReadable', done: input.blocks !== null },
    { id: 'secondaryReadable', done: input.sanctionsTotal !== null },
    { id: 'sqlApplied', done: true },
    { id: 'realAccountWalk', done: false },
  ];
  return { ...checklist(steps), blocks: input.blocks, sanctionsTotal: input.sanctionsTotal };
}

/** 11. DeleteVerify preparation. */
export function summarizeB131DeleteVerify(input: B131Input) {
  const steps = [
    { id: 'primaryReadable', done: input.dataExports !== null },
    { id: 'secondaryReadable', done: input.membersTotal !== null },
    { id: 'sqlApplied', done: true },
    { id: 'realAccountWalk', done: false },
  ];
  return { ...checklist(steps), dataExports: input.dataExports, membersTotal: input.membersTotal };
}

/** 12. AdminVerify preparation. */
export function summarizeB131AdminVerify(input: B131Input) {
  const steps = [
    { id: 'primaryReadable', done: input.auditTotal !== null },
    { id: 'secondaryReadable', done: input.errorsTotal !== null },
    { id: 'sqlApplied', done: true },
    { id: 'realAccountWalk', done: false },
  ];
  return { ...checklist(steps), auditTotal: input.auditTotal, errorsTotal: input.errorsTotal };
}

export type Batch131AdminMetrics = {
  b131VerifyOrderValue: number | null;
  b131VerifyOrderDone: number | null;
  b131SignupVerifyValue: number | null;
  b131SignupVerifyDone: number | null;
  b131MailVerifyValue: number | null;
  b131MailVerifyDone: number | null;
  b131OnboardingVerifyValue: number | null;
  b131OnboardingVerifyDone: number | null;
  b131PostVerifyValue: number | null;
  b131PostVerifyDone: number | null;
  b131MeetupVerifyValue: number | null;
  b131MeetupVerifyDone: number | null;
  b131ChallengeVerifyValue: number | null;
  b131ChallengeVerifyDone: number | null;
  b131MessageVerifyValue: number | null;
  b131MessageVerifyDone: number | null;
  b131ReportVerifyValue: number | null;
  b131ReportVerifyDone: number | null;
  b131BlockVerifyValue: number | null;
  b131BlockVerifyDone: number | null;
  b131DeleteVerifyValue: number | null;
  b131DeleteVerifyDone: number | null;
  b131AdminVerifyValue: number | null;
  b131AdminVerifyDone: number | null;
};

export function summarizeBatch131AdminMetrics(
  input: B131Input,
): Batch131AdminMetrics {
  const verifyOrder = summarizeB131VerifyOrder(input);
  const signupVerify = summarizeB131SignupVerify(input);
  const mailVerify = summarizeB131MailVerify(input);
  const onboardingVerify = summarizeB131OnboardingVerify(input);
  const postVerify = summarizeB131PostVerify(input);
  const meetupVerify = summarizeB131MeetupVerify(input);
  const challengeVerify = summarizeB131ChallengeVerify(input);
  const messageVerify = summarizeB131MessageVerify(input);
  const reportVerify = summarizeB131ReportVerify(input);
  const blockVerify = summarizeB131BlockVerify(input);
  const deleteVerify = summarizeB131DeleteVerify(input);
  const adminVerify = summarizeB131AdminVerify(input);
  return {
    b131VerifyOrderValue: verifyOrder.membersTotal,
    b131VerifyOrderDone: verifyOrder.done,
    b131SignupVerifyValue: signupVerify.members7d,
    b131SignupVerifyDone: signupVerify.done,
    b131MailVerifyValue: mailVerify.members30d,
    b131MailVerifyDone: mailVerify.done,
    b131OnboardingVerifyValue: onboardingVerify.onboardingCompleted,
    b131OnboardingVerifyDone: onboardingVerify.done,
    b131PostVerifyValue: postVerify.posts7d,
    b131PostVerifyDone: postVerify.done,
    b131MeetupVerifyValue: meetupVerify.meetupsUpcoming,
    b131MeetupVerifyDone: meetupVerify.done,
    b131ChallengeVerifyValue: challengeVerify.challengesTotal,
    b131ChallengeVerifyDone: challengeVerify.done,
    b131MessageVerifyValue: messageVerify.messagesTotal,
    b131MessageVerifyDone: messageVerify.done,
    b131ReportVerifyValue: reportVerify.reportsTotal,
    b131ReportVerifyDone: reportVerify.done,
    b131BlockVerifyValue: blockVerify.blocks,
    b131BlockVerifyDone: blockVerify.done,
    b131DeleteVerifyValue: deleteVerify.dataExports,
    b131DeleteVerifyDone: deleteVerify.done,
    b131AdminVerifyValue: adminVerify.auditTotal,
    b131AdminVerifyDone: adminVerify.done,
  };
}
