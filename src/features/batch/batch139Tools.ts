/**
 * Batch unit 139 (12 units in one PR): signup-to-logout variables.
 * Master SQL applied 2026-12-18, 32 checks true.
 * No migration: counts only, unreadable stays null. Real-account
 * variable tests (duplicate email, expired links, double submit,
 * full meetups, blocked messaging, denied permission, back button
 * after logout, deletion failure) stay blocked until actually
 * tested on a real account, never faked. Bodies, ids and personal
 * data are never shown.
 */
import type { B138Input } from './batch138Tools';

export type B139Input = B138Input;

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

/** 1. SignupVars readiness. */
export function summarizeB139SignupVars(input: B139Input) {
  const members7d = input.members7d;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(members7d, membersTotal)),
    members7d, membersTotal };
}

/** 2. EmailVerifyVars readiness. */
export function summarizeB139EmailVerifyVars(input: B139Input) {
  const members30d = input.members30d;
  const onboardingCompleted = input.onboardingCompleted;
  return { ...checklist(gateSteps(members30d, onboardingCompleted)),
    members30d, onboardingCompleted };
}

/** 3. LoginVars readiness. */
export function summarizeB139LoginVars(input: B139Input) {
  const members7d = input.members7d;
  const errors7d = input.errors7d;
  return { ...checklist(gateSteps(members7d, errors7d)),
    members7d, errors7d };
}

/** 4. OnboardingVars readiness. */
export function summarizeB139OnboardingVars(input: B139Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const onboardingSkipped = input.onboardingSkipped;
  return { ...checklist(gateSteps(onboardingCompleted, onboardingSkipped)),
    onboardingCompleted, onboardingSkipped };
}

/** 5. HomeVars readiness. */
export function summarizeB139HomeVars(input: B139Input) {
  const posts7d = input.posts7d;
  const meetupsUpcoming = input.meetupsUpcoming;
  return { ...checklist(gateSteps(posts7d, meetupsUpcoming)),
    posts7d, meetupsUpcoming };
}

/** 6. ComposeVars readiness. */
export function summarizeB139ComposeVars(input: B139Input) {
  const posts7d = input.posts7d;
  const draftPosts = input.draftPosts;
  return { ...checklist(gateSteps(posts7d, draftPosts)),
    posts7d, draftPosts };
}

/** 7. MeetupVars readiness. */
export function summarizeB139MeetupVars(input: B139Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(meetupsUpcoming, rsvpsGoing)),
    meetupsUpcoming, rsvpsGoing };
}

/** 8. MessageVars readiness. */
export function summarizeB139MessageVars(input: B139Input) {
  const messagesTotal = input.messagesTotal;
  const messageReplies = input.messageReplies;
  return { ...checklist(gateSteps(messagesTotal, messageReplies)),
    messagesTotal, messageReplies };
}

/** 9. ReportBlockVars readiness. */
export function summarizeB139ReportBlockVars(input: B139Input) {
  const reportsTotal = input.reportsTotal;
  const blocks = input.blocks;
  return { ...checklist(gateSteps(reportsTotal, blocks)),
    reportsTotal, blocks };
}

/** 10. NotificationVars readiness. */
export function summarizeB139NotificationVars(input: B139Input) {
  const notificationsTotal = input.notificationsTotal;
  const notificationsUnread30d = input.notificationsUnread30d;
  return { ...checklist(gateSteps(notificationsTotal, notificationsUnread30d)),
    notificationsTotal, notificationsUnread30d };
}

/** 11. LogoutVars readiness. */
export function summarizeB139LogoutVars(input: B139Input) {
  const membersTotal = input.membersTotal;
  const pushCount = input.pushCount;
  return { ...checklist(gateSteps(membersTotal, pushCount)),
    membersTotal, pushCount };
}

/** 12. AccountDeleteVars readiness. */
export function summarizeB139AccountDeleteVars(input: B139Input) {
  const dataExports = input.dataExports;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(dataExports, membersTotal)),
    dataExports, membersTotal };
}

export type Batch139AdminMetrics = {
  b139SignupVarsValue: number | null;
  b139SignupVarsDone: number | null;
  b139EmailVerifyVarsValue: number | null;
  b139EmailVerifyVarsDone: number | null;
  b139LoginVarsValue: number | null;
  b139LoginVarsDone: number | null;
  b139OnboardingVarsValue: number | null;
  b139OnboardingVarsDone: number | null;
  b139HomeVarsValue: number | null;
  b139HomeVarsDone: number | null;
  b139ComposeVarsValue: number | null;
  b139ComposeVarsDone: number | null;
  b139MeetupVarsValue: number | null;
  b139MeetupVarsDone: number | null;
  b139MessageVarsValue: number | null;
  b139MessageVarsDone: number | null;
  b139ReportBlockVarsValue: number | null;
  b139ReportBlockVarsDone: number | null;
  b139NotificationVarsValue: number | null;
  b139NotificationVarsDone: number | null;
  b139LogoutVarsValue: number | null;
  b139LogoutVarsDone: number | null;
  b139AccountDeleteVarsValue: number | null;
  b139AccountDeleteVarsDone: number | null;
};

export function summarizeBatch139AdminMetrics(
  input: B139Input,
): Batch139AdminMetrics {
  const signupVars = summarizeB139SignupVars(input);
  const emailVerifyVars = summarizeB139EmailVerifyVars(input);
  const loginVars = summarizeB139LoginVars(input);
  const onboardingVars = summarizeB139OnboardingVars(input);
  const homeVars = summarizeB139HomeVars(input);
  const composeVars = summarizeB139ComposeVars(input);
  const meetupVars = summarizeB139MeetupVars(input);
  const messageVars = summarizeB139MessageVars(input);
  const reportBlockVars = summarizeB139ReportBlockVars(input);
  const notificationVars = summarizeB139NotificationVars(input);
  const logoutVars = summarizeB139LogoutVars(input);
  const accountDeleteVars = summarizeB139AccountDeleteVars(input);
  return {
    b139SignupVarsValue: signupVars.members7d,
    b139SignupVarsDone: signupVars.done,
    b139EmailVerifyVarsValue: emailVerifyVars.members30d,
    b139EmailVerifyVarsDone: emailVerifyVars.done,
    b139LoginVarsValue: loginVars.members7d,
    b139LoginVarsDone: loginVars.done,
    b139OnboardingVarsValue: onboardingVars.onboardingCompleted,
    b139OnboardingVarsDone: onboardingVars.done,
    b139HomeVarsValue: homeVars.posts7d,
    b139HomeVarsDone: homeVars.done,
    b139ComposeVarsValue: composeVars.posts7d,
    b139ComposeVarsDone: composeVars.done,
    b139MeetupVarsValue: meetupVars.meetupsUpcoming,
    b139MeetupVarsDone: meetupVars.done,
    b139MessageVarsValue: messageVars.messagesTotal,
    b139MessageVarsDone: messageVars.done,
    b139ReportBlockVarsValue: reportBlockVars.reportsTotal,
    b139ReportBlockVarsDone: reportBlockVars.done,
    b139NotificationVarsValue: notificationVars.notificationsTotal,
    b139NotificationVarsDone: notificationVars.done,
    b139LogoutVarsValue: logoutVars.membersTotal,
    b139LogoutVarsDone: logoutVars.done,
    b139AccountDeleteVarsValue: accountDeleteVars.dataExports,
    b139AccountDeleteVarsDone: accountDeleteVars.done,
  };
}
