/**
 * Batch unit 150 (12 units in one PR): gate execution
 * readiness. Master SQL applied 2026-12-18, 32 checks true.
 * No migration, no payment or social-login work: counts
 * only, unreadable stays null. Gate execution stays blocked
 * until actually run/decided, never faked. Bodies, ids and
 * personal data are never shown.
 */
import type { B149Input } from './batch149Tools';

export type B150Input = B149Input;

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

/** 1. FinalGateRun gate execution readiness. */
export function summarizeB150FinalGateRun(input: B150Input) {
  const membersTotal = input.membersTotal;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(membersTotal, groupsTotal)),
    membersTotal, groupsTotal };
}

/** 2. BetaGateRun gate execution readiness. */
export function summarizeB150BetaGateRun(input: B150Input) {
  const membersTotal = input.membersTotal;
  const supportTotal = input.supportTotal;
  return { ...checklist(gateSteps(membersTotal, supportTotal)),
    membersTotal, supportTotal };
}

/** 3. FeatureGateRun gate execution readiness. */
export function summarizeB150FeatureGateRun(input: B150Input) {
  const postsTotal = input.postsTotal;
  const meetupsUpcoming = input.meetupsUpcoming;
  return { ...checklist(gateSteps(postsTotal, meetupsUpcoming)),
    postsTotal, meetupsUpcoming };
}

/** 4. AdminGateRun gate execution readiness. */
export function summarizeB150AdminGateRun(input: B150Input) {
  const auditTotal = input.auditTotal;
  const reportsTotal = input.reportsTotal;
  return { ...checklist(gateSteps(auditTotal, reportsTotal)),
    auditTotal, reportsTotal };
}

/** 5. VerifyGateRun gate execution readiness. */
export function summarizeB150VerifyGateRun(input: B150Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(onboardingCompleted, membersTotal)),
    onboardingCompleted, membersTotal };
}

/** 6. DecisionGateRun gate execution readiness. */
export function summarizeB150DecisionGateRun(input: B150Input) {
  const supportTotal = input.supportTotal;
  const reportsTotal = input.reportsTotal;
  return { ...checklist(gateSteps(supportTotal, reportsTotal)),
    supportTotal, reportsTotal };
}

/** 7. OpsGateRun gate execution readiness. */
export function summarizeB150OpsGateRun(input: B150Input) {
  const supportOpen = input.supportOpen;
  const errorsTotal = input.errorsTotal;
  return { ...checklist(gateSteps(supportOpen, errorsTotal)),
    supportOpen, errorsTotal };
}

/** 8. SecurityGateRun gate execution readiness. */
export function summarizeB150SecurityGateRun(input: B150Input) {
  const sanctionsTotal = input.sanctionsTotal;
  const blocks = input.blocks;
  return { ...checklist(gateSteps(sanctionsTotal, blocks)),
    sanctionsTotal, blocks };
}

/** 9. MonetizationGateRun gate execution readiness. */
export function summarizeB150MonetizationGateRun(input: B150Input) {
  const premiumPlans = input.premiumPlans;
  const paidMeetups = input.paidMeetups;
  return { ...checklist(gateSteps(premiumPlans, paidMeetups)),
    premiumPlans, paidMeetups };
}

/** 10. LegalGateRun gate execution readiness. */
export function summarizeB150LegalGateRun(input: B150Input) {
  const supportTotal = input.supportTotal;
  const dataExports = input.dataExports;
  return { ...checklist(gateSteps(supportTotal, dataExports)),
    supportTotal, dataExports };
}

/** 11. LaunchGateRun gate execution readiness. */
export function summarizeB150LaunchGateRun(input: B150Input) {
  const membersTotal = input.membersTotal;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(membersTotal, groupsTotal)),
    membersTotal, groupsTotal };
}

/** 12. LaunchJudgmentRun gate execution readiness. */
export function summarizeB150LaunchJudgmentRun(input: B150Input) {
  const membersTotal = input.membersTotal;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(membersTotal, supportOpen)),
    membersTotal, supportOpen };
}

export type Batch150AdminMetrics = {
  b150FinalGateRunValue: number | null;
  b150FinalGateRunDone: number | null;
  b150BetaGateRunValue: number | null;
  b150BetaGateRunDone: number | null;
  b150FeatureGateRunValue: number | null;
  b150FeatureGateRunDone: number | null;
  b150AdminGateRunValue: number | null;
  b150AdminGateRunDone: number | null;
  b150VerifyGateRunValue: number | null;
  b150VerifyGateRunDone: number | null;
  b150DecisionGateRunValue: number | null;
  b150DecisionGateRunDone: number | null;
  b150OpsGateRunValue: number | null;
  b150OpsGateRunDone: number | null;
  b150SecurityGateRunValue: number | null;
  b150SecurityGateRunDone: number | null;
  b150MonetizationGateRunValue: number | null;
  b150MonetizationGateRunDone: number | null;
  b150LegalGateRunValue: number | null;
  b150LegalGateRunDone: number | null;
  b150LaunchGateRunValue: number | null;
  b150LaunchGateRunDone: number | null;
  b150LaunchJudgmentRunValue: number | null;
  b150LaunchJudgmentRunDone: number | null;
};

export function summarizeBatch150AdminMetrics(
  input: B150Input,
): Batch150AdminMetrics {
  const finalGateRun = summarizeB150FinalGateRun(input);
  const betaGateRun = summarizeB150BetaGateRun(input);
  const featureGateRun = summarizeB150FeatureGateRun(input);
  const adminGateRun = summarizeB150AdminGateRun(input);
  const verifyGateRun = summarizeB150VerifyGateRun(input);
  const decisionGateRun = summarizeB150DecisionGateRun(input);
  const opsGateRun = summarizeB150OpsGateRun(input);
  const securityGateRun = summarizeB150SecurityGateRun(input);
  const monetizationGateRun = summarizeB150MonetizationGateRun(input);
  const legalGateRun = summarizeB150LegalGateRun(input);
  const launchGateRun = summarizeB150LaunchGateRun(input);
  const launchJudgmentRun = summarizeB150LaunchJudgmentRun(input);
  return {
    b150FinalGateRunValue: finalGateRun.membersTotal,
    b150FinalGateRunDone: finalGateRun.done,
    b150BetaGateRunValue: betaGateRun.membersTotal,
    b150BetaGateRunDone: betaGateRun.done,
    b150FeatureGateRunValue: featureGateRun.postsTotal,
    b150FeatureGateRunDone: featureGateRun.done,
    b150AdminGateRunValue: adminGateRun.auditTotal,
    b150AdminGateRunDone: adminGateRun.done,
    b150VerifyGateRunValue: verifyGateRun.onboardingCompleted,
    b150VerifyGateRunDone: verifyGateRun.done,
    b150DecisionGateRunValue: decisionGateRun.supportTotal,
    b150DecisionGateRunDone: decisionGateRun.done,
    b150OpsGateRunValue: opsGateRun.supportOpen,
    b150OpsGateRunDone: opsGateRun.done,
    b150SecurityGateRunValue: securityGateRun.sanctionsTotal,
    b150SecurityGateRunDone: securityGateRun.done,
    b150MonetizationGateRunValue: monetizationGateRun.premiumPlans,
    b150MonetizationGateRunDone: monetizationGateRun.done,
    b150LegalGateRunValue: legalGateRun.supportTotal,
    b150LegalGateRunDone: legalGateRun.done,
    b150LaunchGateRunValue: launchGateRun.membersTotal,
    b150LaunchGateRunDone: launchGateRun.done,
    b150LaunchJudgmentRunValue: launchJudgmentRun.membersTotal,
    b150LaunchJudgmentRunDone: launchJudgmentRun.done,
  };
}
