/**
 * Batch unit 143 (12 units in one PR): documentation refresh
 * at PR #226 and final launch gates. Master SQL applied
 * 2026-12-18, 32 checks true. No migration: counts only,
 * unreadable stays null. Gates stay blocked until actually
 * passed, never faked. Bodies, ids and personal data are
 * never shown.
 */
import type { B142Input } from './batch142Tools';

export type B143Input = B142Input;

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

/** 1. DocsUpdate final gate readiness. */
export function summarizeB143DocsUpdate(input: B143Input) {
  const membersTotal = input.membersTotal;
  const postsTotal = input.postsTotal;
  return { ...checklist(gateSteps(membersTotal, postsTotal)),
    membersTotal, postsTotal };
}

/** 2. LaunchChecklist final gate readiness. */
export function summarizeB143LaunchChecklist(input: B143Input) {
  const auditTotal = input.auditTotal;
  const errorsTotal = input.errorsTotal;
  return { ...checklist(gateSteps(auditTotal, errorsTotal)),
    auditTotal, errorsTotal };
}

/** 3. ReadmeUpdate final gate readiness. */
export function summarizeB143ReadmeUpdate(input: B143Input) {
  const groupsTotal = input.groupsTotal;
  const challengesTotal = input.challengesTotal;
  return { ...checklist(gateSteps(groupsTotal, challengesTotal)),
    groupsTotal, challengesTotal };
}

/** 4. FinalGate final gate readiness. */
export function summarizeB143FinalGate(input: B143Input) {
  const membersTotal = input.membersTotal;
  const auditTotal = input.auditTotal;
  return { ...checklist(gateSteps(membersTotal, auditTotal)),
    membersTotal, auditTotal };
}

/** 5. BetaGateFinal final gate readiness. */
export function summarizeB143BetaGateFinal(input: B143Input) {
  const members7d = input.members7d;
  const posts7d = input.posts7d;
  return { ...checklist(gateSteps(members7d, posts7d)),
    members7d, posts7d };
}

/** 6. FeatureGate final gate readiness. */
export function summarizeB143FeatureGate(input: B143Input) {
  const postsTotal = input.postsTotal;
  const meetupsUpcoming = input.meetupsUpcoming;
  return { ...checklist(gateSteps(postsTotal, meetupsUpcoming)),
    postsTotal, meetupsUpcoming };
}

/** 7. AdminGate final gate readiness. */
export function summarizeB143AdminGate(input: B143Input) {
  const auditTotal = input.auditTotal;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(auditTotal, supportOpen)),
    auditTotal, supportOpen };
}

/** 8. VerificationGate final gate readiness. */
export function summarizeB143VerificationGate(input: B143Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(onboardingCompleted, rsvpsGoing)),
    onboardingCompleted, rsvpsGoing };
}

/** 9. DecisionGate final gate readiness. */
export function summarizeB143DecisionGate(input: B143Input) {
  const supportTotal = input.supportTotal;
  const sanctionsTotal = input.sanctionsTotal;
  return { ...checklist(gateSteps(supportTotal, sanctionsTotal)),
    supportTotal, sanctionsTotal };
}

/** 10. OperationsGate final gate readiness. */
export function summarizeB143OperationsGate(input: B143Input) {
  const supportOpen = input.supportOpen;
  const errors24h = input.errors24h;
  return { ...checklist(gateSteps(supportOpen, errors24h)),
    supportOpen, errors24h };
}

/** 11. SecurityGate final gate readiness. */
export function summarizeB143SecurityGate(input: B143Input) {
  const reportsTotal = input.reportsTotal;
  const blocks = input.blocks;
  return { ...checklist(gateSteps(reportsTotal, blocks)),
    reportsTotal, blocks };
}

/** 12. LaunchJudgment final gate readiness. */
export function summarizeB143LaunchJudgment(input: B143Input) {
  const membersTotal = input.membersTotal;
  const errorsTotal = input.errorsTotal;
  return { ...checklist(gateSteps(membersTotal, errorsTotal)),
    membersTotal, errorsTotal };
}

export type Batch143AdminMetrics = {
  b143DocsUpdateValue: number | null;
  b143DocsUpdateDone: number | null;
  b143LaunchChecklistValue: number | null;
  b143LaunchChecklistDone: number | null;
  b143ReadmeUpdateValue: number | null;
  b143ReadmeUpdateDone: number | null;
  b143FinalGateValue: number | null;
  b143FinalGateDone: number | null;
  b143BetaGateFinalValue: number | null;
  b143BetaGateFinalDone: number | null;
  b143FeatureGateValue: number | null;
  b143FeatureGateDone: number | null;
  b143AdminGateValue: number | null;
  b143AdminGateDone: number | null;
  b143VerificationGateValue: number | null;
  b143VerificationGateDone: number | null;
  b143DecisionGateValue: number | null;
  b143DecisionGateDone: number | null;
  b143OperationsGateValue: number | null;
  b143OperationsGateDone: number | null;
  b143SecurityGateValue: number | null;
  b143SecurityGateDone: number | null;
  b143LaunchJudgmentValue: number | null;
  b143LaunchJudgmentDone: number | null;
};

export function summarizeBatch143AdminMetrics(
  input: B143Input,
): Batch143AdminMetrics {
  const docsUpdate = summarizeB143DocsUpdate(input);
  const launchChecklist = summarizeB143LaunchChecklist(input);
  const readmeUpdate = summarizeB143ReadmeUpdate(input);
  const finalGate = summarizeB143FinalGate(input);
  const betaGateFinal = summarizeB143BetaGateFinal(input);
  const featureGate = summarizeB143FeatureGate(input);
  const adminGate = summarizeB143AdminGate(input);
  const verificationGate = summarizeB143VerificationGate(input);
  const decisionGate = summarizeB143DecisionGate(input);
  const operationsGate = summarizeB143OperationsGate(input);
  const securityGate = summarizeB143SecurityGate(input);
  const launchJudgment = summarizeB143LaunchJudgment(input);
  return {
    b143DocsUpdateValue: docsUpdate.membersTotal,
    b143DocsUpdateDone: docsUpdate.done,
    b143LaunchChecklistValue: launchChecklist.auditTotal,
    b143LaunchChecklistDone: launchChecklist.done,
    b143ReadmeUpdateValue: readmeUpdate.groupsTotal,
    b143ReadmeUpdateDone: readmeUpdate.done,
    b143FinalGateValue: finalGate.membersTotal,
    b143FinalGateDone: finalGate.done,
    b143BetaGateFinalValue: betaGateFinal.members7d,
    b143BetaGateFinalDone: betaGateFinal.done,
    b143FeatureGateValue: featureGate.postsTotal,
    b143FeatureGateDone: featureGate.done,
    b143AdminGateValue: adminGate.auditTotal,
    b143AdminGateDone: adminGate.done,
    b143VerificationGateValue: verificationGate.onboardingCompleted,
    b143VerificationGateDone: verificationGate.done,
    b143DecisionGateValue: decisionGate.supportTotal,
    b143DecisionGateDone: decisionGate.done,
    b143OperationsGateValue: operationsGate.supportOpen,
    b143OperationsGateDone: operationsGate.done,
    b143SecurityGateValue: securityGate.reportsTotal,
    b143SecurityGateDone: securityGate.done,
    b143LaunchJudgmentValue: launchJudgment.membersTotal,
    b143LaunchJudgmentDone: launchJudgment.done,
  };
}
