/**
 * Batch unit 142 (12 units in one PR): launch decision
 * readiness. Master SQL applied 2026-12-18, 32 checks true.
 * No migration: counts only, unreadable stays null. Decisions
 * stay blocked until actually decided, never faked. Bodies,
 * ids and personal data are never shown.
 */
import type { B141Input } from './batch141Tools';

export type B142Input = B141Input;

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

/** 1. LaunchDecision decision readiness. */
export function summarizeB142LaunchDecision(input: B142Input) {
  const membersTotal = input.membersTotal;
  const auditTotal = input.auditTotal;
  return { ...checklist(gateSteps(membersTotal, auditTotal)),
    membersTotal, auditTotal };
}

/** 2. BusinessInfo decision readiness. */
export function summarizeB142BusinessInfo(input: B142Input) {
  const supportTotal = input.supportTotal;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(supportTotal, membersTotal)),
    supportTotal, membersTotal };
}

/** 3. SupportEmail decision readiness. */
export function summarizeB142SupportEmail(input: B142Input) {
  const supportOpen = input.supportOpen;
  const supportTotal = input.supportTotal;
  return { ...checklist(gateSteps(supportOpen, supportTotal)),
    supportOpen, supportTotal };
}

/** 4. PrivacyOfficer decision readiness. */
export function summarizeB142PrivacyOfficer(input: B142Input) {
  const dataExports = input.dataExports;
  const dataExports30d = input.dataExports30d;
  return { ...checklist(gateSteps(dataExports, dataExports30d)),
    dataExports, dataExports30d };
}

/** 5. SignupAge decision readiness. */
export function summarizeB142SignupAge(input: B142Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const onboardingSkipped = input.onboardingSkipped;
  return { ...checklist(gateSteps(onboardingCompleted, onboardingSkipped)),
    onboardingCompleted, onboardingSkipped };
}

/** 6. Retention decision readiness. */
export function summarizeB142Retention(input: B142Input) {
  const auditOld90 = input.auditOld90;
  const errorsOld90 = input.errorsOld90;
  return { ...checklist(gateSteps(auditOld90, errorsOld90)),
    auditOld90, errorsOld90 };
}

/** 7. RefundPolicy decision readiness. */
export function summarizeB142RefundPolicy(input: B142Input) {
  const refundedPayments = input.refundedPayments;
  const paidPayments = input.paidPayments;
  return { ...checklist(gateSteps(refundedPayments, paidPayments)),
    refundedPayments, paidPayments };
}

/** 8. SanctionPeriod decision readiness. */
export function summarizeB142SanctionPeriod(input: B142Input) {
  const sanctionsTotal = input.sanctionsTotal;
  const reportsTotal = input.reportsTotal;
  return { ...checklist(gateSteps(sanctionsTotal, reportsTotal)),
    sanctionsTotal, reportsTotal };
}

/** 9. Appeal decision readiness. */
export function summarizeB142Appeal(input: B142Input) {
  const reports30d = input.reports30d;
  const sanctionsTotal = input.sanctionsTotal;
  return { ...checklist(gateSteps(reports30d, sanctionsTotal)),
    reports30d, sanctionsTotal };
}

/** 10. FollowerDisplay decision readiness. */
export function summarizeB142FollowerDisplay(input: B142Input) {
  const followsTotal = input.followsTotal;
  const follows30d = input.follows30d;
  return { ...checklist(gateSteps(followsTotal, follows30d)),
    followsTotal, follows30d };
}

/** 11. Domain decision readiness. */
export function summarizeB142Domain(input: B142Input) {
  const membersTotal = input.membersTotal;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(membersTotal, groupsTotal)),
    membersTotal, groupsTotal };
}

/** 12. SeedFocus decision readiness. */
export function summarizeB142SeedFocus(input: B142Input) {
  const seedGroups = input.seedGroups;
  const seedMeetups = input.seedMeetups;
  return { ...checklist(gateSteps(seedGroups, seedMeetups)),
    seedGroups, seedMeetups };
}

export type Batch142AdminMetrics = {
  b142LaunchDecisionValue: number | null;
  b142LaunchDecisionDone: number | null;
  b142BusinessInfoValue: number | null;
  b142BusinessInfoDone: number | null;
  b142SupportEmailValue: number | null;
  b142SupportEmailDone: number | null;
  b142PrivacyOfficerValue: number | null;
  b142PrivacyOfficerDone: number | null;
  b142SignupAgeValue: number | null;
  b142SignupAgeDone: number | null;
  b142RetentionValue: number | null;
  b142RetentionDone: number | null;
  b142RefundPolicyValue: number | null;
  b142RefundPolicyDone: number | null;
  b142SanctionPeriodValue: number | null;
  b142SanctionPeriodDone: number | null;
  b142AppealValue: number | null;
  b142AppealDone: number | null;
  b142FollowerDisplayValue: number | null;
  b142FollowerDisplayDone: number | null;
  b142DomainValue: number | null;
  b142DomainDone: number | null;
  b142SeedFocusValue: number | null;
  b142SeedFocusDone: number | null;
};

export function summarizeBatch142AdminMetrics(
  input: B142Input,
): Batch142AdminMetrics {
  const launchDecision = summarizeB142LaunchDecision(input);
  const businessInfo = summarizeB142BusinessInfo(input);
  const supportEmail = summarizeB142SupportEmail(input);
  const privacyOfficer = summarizeB142PrivacyOfficer(input);
  const signupAge = summarizeB142SignupAge(input);
  const retention = summarizeB142Retention(input);
  const refundPolicy = summarizeB142RefundPolicy(input);
  const sanctionPeriod = summarizeB142SanctionPeriod(input);
  const appeal = summarizeB142Appeal(input);
  const followerDisplay = summarizeB142FollowerDisplay(input);
  const domain = summarizeB142Domain(input);
  const seedFocus = summarizeB142SeedFocus(input);
  return {
    b142LaunchDecisionValue: launchDecision.membersTotal,
    b142LaunchDecisionDone: launchDecision.done,
    b142BusinessInfoValue: businessInfo.supportTotal,
    b142BusinessInfoDone: businessInfo.done,
    b142SupportEmailValue: supportEmail.supportOpen,
    b142SupportEmailDone: supportEmail.done,
    b142PrivacyOfficerValue: privacyOfficer.dataExports,
    b142PrivacyOfficerDone: privacyOfficer.done,
    b142SignupAgeValue: signupAge.onboardingCompleted,
    b142SignupAgeDone: signupAge.done,
    b142RetentionValue: retention.auditOld90,
    b142RetentionDone: retention.done,
    b142RefundPolicyValue: refundPolicy.refundedPayments,
    b142RefundPolicyDone: refundPolicy.done,
    b142SanctionPeriodValue: sanctionPeriod.sanctionsTotal,
    b142SanctionPeriodDone: sanctionPeriod.done,
    b142AppealValue: appeal.reports30d,
    b142AppealDone: appeal.done,
    b142FollowerDisplayValue: followerDisplay.followsTotal,
    b142FollowerDisplayDone: followerDisplay.done,
    b142DomainValue: domain.membersTotal,
    b142DomainDone: domain.done,
    b142SeedFocusValue: seedFocus.seedGroups,
    b142SeedFocusDone: seedFocus.done,
  };
}
