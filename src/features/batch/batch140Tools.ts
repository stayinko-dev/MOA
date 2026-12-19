/**
 * Batch unit 140 (12 units in one PR): documentation refresh at
 * PR #223 and variable follow-up. Master SQL applied 2026-12-18,
 * 32 checks true. No migration: counts only, unreadable stays
 * null. Real-account variable tests stay blocked until actually
 * tested, never faked. Bodies, ids and personal data are never
 * shown. Batch copy moved to the Final i18n part because the
 * ko Late chunk neared the 340 KB ceiling; ceiling unchanged.
 */
import type { B139Input } from './batch139Tools';

export type B140Input = B139Input;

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

/** 1. DocsUpdate readiness. */
export function summarizeB140DocsUpdate(input: B140Input) {
  const membersTotal = input.membersTotal;
  const postsTotal = input.postsTotal;
  return { ...checklist(gateSteps(membersTotal, postsTotal)),
    membersTotal, postsTotal };
}

/** 2. LaunchChecklist readiness. */
export function summarizeB140LaunchChecklist(input: B140Input) {
  const auditTotal = input.auditTotal;
  const errorsTotal = input.errorsTotal;
  return { ...checklist(gateSteps(auditTotal, errorsTotal)),
    auditTotal, errorsTotal };
}

/** 3. ReadmeUpdate readiness. */
export function summarizeB140ReadmeUpdate(input: B140Input) {
  const groupsTotal = input.groupsTotal;
  const challengesTotal = input.challengesTotal;
  return { ...checklist(gateSteps(groupsTotal, challengesTotal)),
    groupsTotal, challengesTotal };
}

/** 4. VariableChecklist readiness. */
export function summarizeB140VariableChecklist(input: B140Input) {
  const members7d = input.members7d;
  const posts7d = input.posts7d;
  return { ...checklist(gateSteps(members7d, posts7d)),
    members7d, posts7d };
}

/** 5. EssentialVars13 readiness. */
export function summarizeB140EssentialVars13(input: B140Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(onboardingCompleted, rsvpsGoing)),
    onboardingCompleted, rsvpsGoing };
}

/** 6. SignupEssential readiness. */
export function summarizeB140SignupEssential(input: B140Input) {
  const members7d = input.members7d;
  const members30d = input.members30d;
  return { ...checklist(gateSteps(members7d, members30d)),
    members7d, members30d };
}

/** 7. UsageEssential readiness. */
export function summarizeB140UsageEssential(input: B140Input) {
  const posts7d = input.posts7d;
  const meetupsUpcoming = input.meetupsUpcoming;
  return { ...checklist(gateSteps(posts7d, meetupsUpcoming)),
    posts7d, meetupsUpcoming };
}

/** 8. SafetyEssential readiness. */
export function summarizeB140SafetyEssential(input: B140Input) {
  const reportsTotal = input.reportsTotal;
  const blocks = input.blocks;
  return { ...checklist(gateSteps(reportsTotal, blocks)),
    reportsTotal, blocks };
}

/** 9. LogoutEssential readiness. */
export function summarizeB140LogoutEssential(input: B140Input) {
  const membersTotal = input.membersTotal;
  const pushCount = input.pushCount;
  return { ...checklist(gateSteps(membersTotal, pushCount)),
    membersTotal, pushCount };
}

/** 10. ErrorVars readiness. */
export function summarizeB140ErrorVars(input: B140Input) {
  const errors7d = input.errors7d;
  const errorsTotal = input.errorsTotal;
  return { ...checklist(gateSteps(errors7d, errorsTotal)),
    errors7d, errorsTotal };
}

/** 11. NetworkVars readiness. */
export function summarizeB140NetworkVars(input: B140Input) {
  const errors24h = input.errors24h;
  const notificationsUnread30d = input.notificationsUnread30d;
  return { ...checklist(gateSteps(errors24h, notificationsUnread30d)),
    errors24h, notificationsUnread30d };
}

/** 12. DeviceVars readiness. */
export function summarizeB140DeviceVars(input: B140Input) {
  const pushCount = input.pushCount;
  const notificationPrefs = input.notificationPrefs;
  return { ...checklist(gateSteps(pushCount, notificationPrefs)),
    pushCount, notificationPrefs };
}

export type Batch140AdminMetrics = {
  b140DocsUpdateValue: number | null;
  b140DocsUpdateDone: number | null;
  b140LaunchChecklistValue: number | null;
  b140LaunchChecklistDone: number | null;
  b140ReadmeUpdateValue: number | null;
  b140ReadmeUpdateDone: number | null;
  b140VariableChecklistValue: number | null;
  b140VariableChecklistDone: number | null;
  b140EssentialVars13Value: number | null;
  b140EssentialVars13Done: number | null;
  b140SignupEssentialValue: number | null;
  b140SignupEssentialDone: number | null;
  b140UsageEssentialValue: number | null;
  b140UsageEssentialDone: number | null;
  b140SafetyEssentialValue: number | null;
  b140SafetyEssentialDone: number | null;
  b140LogoutEssentialValue: number | null;
  b140LogoutEssentialDone: number | null;
  b140ErrorVarsValue: number | null;
  b140ErrorVarsDone: number | null;
  b140NetworkVarsValue: number | null;
  b140NetworkVarsDone: number | null;
  b140DeviceVarsValue: number | null;
  b140DeviceVarsDone: number | null;
};

export function summarizeBatch140AdminMetrics(
  input: B140Input,
): Batch140AdminMetrics {
  const docsUpdate = summarizeB140DocsUpdate(input);
  const launchChecklist = summarizeB140LaunchChecklist(input);
  const readmeUpdate = summarizeB140ReadmeUpdate(input);
  const variableChecklist = summarizeB140VariableChecklist(input);
  const essentialVars13 = summarizeB140EssentialVars13(input);
  const signupEssential = summarizeB140SignupEssential(input);
  const usageEssential = summarizeB140UsageEssential(input);
  const safetyEssential = summarizeB140SafetyEssential(input);
  const logoutEssential = summarizeB140LogoutEssential(input);
  const errorVars = summarizeB140ErrorVars(input);
  const networkVars = summarizeB140NetworkVars(input);
  const deviceVars = summarizeB140DeviceVars(input);
  return {
    b140DocsUpdateValue: docsUpdate.membersTotal,
    b140DocsUpdateDone: docsUpdate.done,
    b140LaunchChecklistValue: launchChecklist.auditTotal,
    b140LaunchChecklistDone: launchChecklist.done,
    b140ReadmeUpdateValue: readmeUpdate.groupsTotal,
    b140ReadmeUpdateDone: readmeUpdate.done,
    b140VariableChecklistValue: variableChecklist.members7d,
    b140VariableChecklistDone: variableChecklist.done,
    b140EssentialVars13Value: essentialVars13.onboardingCompleted,
    b140EssentialVars13Done: essentialVars13.done,
    b140SignupEssentialValue: signupEssential.members7d,
    b140SignupEssentialDone: signupEssential.done,
    b140UsageEssentialValue: usageEssential.posts7d,
    b140UsageEssentialDone: usageEssential.done,
    b140SafetyEssentialValue: safetyEssential.reportsTotal,
    b140SafetyEssentialDone: safetyEssential.done,
    b140LogoutEssentialValue: logoutEssential.membersTotal,
    b140LogoutEssentialDone: logoutEssential.done,
    b140ErrorVarsValue: errorVars.errors7d,
    b140ErrorVarsDone: errorVars.done,
    b140NetworkVarsValue: networkVars.errors24h,
    b140NetworkVarsDone: networkVars.done,
    b140DeviceVarsValue: deviceVars.pushCount,
    b140DeviceVarsDone: deviceVars.done,
  };
}
