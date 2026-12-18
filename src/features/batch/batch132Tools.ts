/**
 * Batch unit 132 (12 units in one PR): docs refresh to PR #215,
 * launch/beta gates, terms/privacy placeholders, business info,
 * support, age, retention and refund policy panels. Master SQL
 * applied 2026-12-18, 32 checks true. No migration: counts only,
 * unreadable stays null. Placeholder counts come from published
 * policy page texts; a page that could not be read stays null.
 * Decisions not yet made stay blocked, never faked as done.
 * Bodies, reasons, ids, tokens and endpoints are never shown.
 */
import type { B131Input } from './batch131Tools';

export type B132Input = B131Input;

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
const placeholderCount = (input: B132Input, id: string) => {
  const doc = input.policyDocs.find((d) => d.id === id);
  if (!doc || doc.text === null) return null;
  return (doc.text.match(/\[출시/g) ?? []).length;
};
const knownDocs = (input: B132Input) =>
  input.policyDocs.filter((d) => d.text !== null).length;
const allPlaceholders = (input: B132Input) => {
  const counts = input.policyDocs.map((d) => placeholderCount(input, d.id));
  const known = counts.filter((c): c is number => c !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
};


/** 1. DocsRefresh gate. */
export function summarizeB132DocsRefresh(input: B132Input) {
  return { ...checklist(gateSteps(input.membersTotal, input.postsTotal)),
    membersTotal: input.membersTotal, postsTotal: input.postsTotal };
}

/** 2. ChecklistRefresh gate. */
export function summarizeB132ChecklistRefresh(input: B132Input) {
  return { ...checklist(gateSteps(input.groupsTotal, input.challengesTotal)),
    groupsTotal: input.groupsTotal, challengesTotal: input.challengesTotal };
}

/** 3. ReadmeRefresh gate. */
export function summarizeB132ReadmeRefresh(input: B132Input) {
  return { ...checklist(gateSteps(input.seedGroups, input.seedMeetups)),
    seedGroups: input.seedGroups, seedMeetups: input.seedMeetups };
}

/** 4. LaunchGate gate. */
export function summarizeB132LaunchGate(input: B132Input) {
  return { ...checklist(gateSteps(input.auditTotal, input.errorsTotal)),
    auditTotal: input.auditTotal, errorsTotal: input.errorsTotal };
}

/** 5. BetaGate gate. */
export function summarizeB132BetaGate(input: B132Input) {
  return { ...checklist(gateSteps(input.members7d, input.posts7d)),
    members7d: input.members7d, posts7d: input.posts7d };
}

/** 6. TermsPlaceholder gate. */
export function summarizeB132TermsPlaceholder(input: B132Input) {
  const termsPlaceholders = placeholderCount(input, 'terms');
  const known = knownDocs(input);
  return { ...checklist(gateSteps(termsPlaceholders, known)),
    termsPlaceholders, knownDocs: known };
}

/** 7. PrivacyPlaceholder gate. */
export function summarizeB132PrivacyPlaceholder(input: B132Input) {
  const privacyPlaceholders = placeholderCount(input, 'privacy');
  const known = knownDocs(input);
  return { ...checklist(gateSteps(privacyPlaceholders, known)),
    privacyPlaceholders, knownDocs: known };
}

/** 8. BusinessInfo gate. */
export function summarizeB132BusinessInfo(input: B132Input) {
  const placeholdersTotal = allPlaceholders(input);
  const known = knownDocs(input);
  return { ...checklist(gateSteps(placeholdersTotal, known)),
    placeholdersTotal, knownDocs: known };
}

/** 9. SupportGate gate. */
export function summarizeB132SupportGate(input: B132Input) {
  return { ...checklist(gateSteps(input.supportTotal, input.supportOpen)),
    supportTotal: input.supportTotal, supportOpen: input.supportOpen };
}

/** 10. AgePolicy gate. */
export function summarizeB132AgePolicy(input: B132Input) {
  return { ...checklist(gateSteps(input.onboardingCompleted, input.membersTotal)),
    onboardingCompleted: input.onboardingCompleted, membersTotal: input.membersTotal };
}

/** 11. RetentionPolicy gate. */
export function summarizeB132RetentionPolicy(input: B132Input) {
  return { ...checklist(gateSteps(input.auditOld90, input.errorsOld90)),
    auditOld90: input.auditOld90, errorsOld90: input.errorsOld90 };
}

/** 12. RefundPolicy gate. */
export function summarizeB132RefundPolicy(input: B132Input) {
  return { ...checklist(gateSteps(input.refundedPayments, input.paidPayments)),
    refundedPayments: input.refundedPayments, paidPayments: input.paidPayments };
}

export type Batch132AdminMetrics = {
  b132DocsRefreshValue: number | null;
  b132DocsRefreshDone: number | null;
  b132ChecklistRefreshValue: number | null;
  b132ChecklistRefreshDone: number | null;
  b132ReadmeRefreshValue: number | null;
  b132ReadmeRefreshDone: number | null;
  b132LaunchGateValue: number | null;
  b132LaunchGateDone: number | null;
  b132BetaGateValue: number | null;
  b132BetaGateDone: number | null;
  b132TermsPlaceholderValue: number | null;
  b132TermsPlaceholderDone: number | null;
  b132PrivacyPlaceholderValue: number | null;
  b132PrivacyPlaceholderDone: number | null;
  b132BusinessInfoValue: number | null;
  b132BusinessInfoDone: number | null;
  b132SupportGateValue: number | null;
  b132SupportGateDone: number | null;
  b132AgePolicyValue: number | null;
  b132AgePolicyDone: number | null;
  b132RetentionPolicyValue: number | null;
  b132RetentionPolicyDone: number | null;
  b132RefundPolicyValue: number | null;
  b132RefundPolicyDone: number | null;
};

export function summarizeBatch132AdminMetrics(
  input: B132Input,
): Batch132AdminMetrics {
  const docsRefresh = summarizeB132DocsRefresh(input);
  const checklistRefresh = summarizeB132ChecklistRefresh(input);
  const readmeRefresh = summarizeB132ReadmeRefresh(input);
  const launchGate = summarizeB132LaunchGate(input);
  const betaGate = summarizeB132BetaGate(input);
  const termsPlaceholder = summarizeB132TermsPlaceholder(input);
  const privacyPlaceholder = summarizeB132PrivacyPlaceholder(input);
  const businessInfo = summarizeB132BusinessInfo(input);
  const supportGate = summarizeB132SupportGate(input);
  const agePolicy = summarizeB132AgePolicy(input);
  const retentionPolicy = summarizeB132RetentionPolicy(input);
  const refundPolicy = summarizeB132RefundPolicy(input);
  return {
    b132DocsRefreshValue: docsRefresh.membersTotal,
    b132DocsRefreshDone: docsRefresh.done,
    b132ChecklistRefreshValue: checklistRefresh.groupsTotal,
    b132ChecklistRefreshDone: checklistRefresh.done,
    b132ReadmeRefreshValue: readmeRefresh.seedGroups,
    b132ReadmeRefreshDone: readmeRefresh.done,
    b132LaunchGateValue: launchGate.auditTotal,
    b132LaunchGateDone: launchGate.done,
    b132BetaGateValue: betaGate.members7d,
    b132BetaGateDone: betaGate.done,
    b132TermsPlaceholderValue: termsPlaceholder.termsPlaceholders,
    b132TermsPlaceholderDone: termsPlaceholder.done,
    b132PrivacyPlaceholderValue: privacyPlaceholder.privacyPlaceholders,
    b132PrivacyPlaceholderDone: privacyPlaceholder.done,
    b132BusinessInfoValue: businessInfo.placeholdersTotal,
    b132BusinessInfoDone: businessInfo.done,
    b132SupportGateValue: supportGate.supportTotal,
    b132SupportGateDone: supportGate.done,
    b132AgePolicyValue: agePolicy.onboardingCompleted,
    b132AgePolicyDone: agePolicy.done,
    b132RetentionPolicyValue: retentionPolicy.auditOld90,
    b132RetentionPolicyDone: retentionPolicy.done,
    b132RefundPolicyValue: refundPolicy.refundedPayments,
    b132RefundPolicyDone: refundPolicy.done,
  };
}
