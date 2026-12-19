/**
 * Batch unit 149 (12 units in one PR): docs refresh to PR #232
 * and legal execution readiness. Master SQL applied
 * 2026-12-18, 32 checks true. No migration, no payment or
 * social-login work: counts only, unreadable stays null.
 * Legal decisions stay blocked until actually decided/run,
 * never faked. Bodies, ids and personal data never shown.
 */
import type { B148Input } from './batch148Tools';

export type B149Input = B148Input;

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

/** 1. DocsRefresh legal execution readiness. */
export function summarizeB149DocsRefresh(input: B149Input) {
  const membersTotal = input.membersTotal;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(membersTotal, groupsTotal)),
    membersTotal, groupsTotal };
}

/** 2. TermsRun legal execution readiness. */
export function summarizeB149TermsRun(input: B149Input) {
  const membersTotal = input.membersTotal;
  const supportTotal = input.supportTotal;
  return { ...checklist(gateSteps(membersTotal, supportTotal)),
    membersTotal, supportTotal };
}

/** 3. PrivacyRun legal execution readiness. */
export function summarizeB149PrivacyRun(input: B149Input) {
  const dataExports = input.dataExports;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(dataExports, membersTotal)),
    dataExports, membersTotal };
}

/** 4. AgeRun legal execution readiness. */
export function summarizeB149AgeRun(input: B149Input) {
  const membersTotal = input.membersTotal;
  const onboardingCompleted = input.onboardingCompleted;
  return { ...checklist(gateSteps(membersTotal, onboardingCompleted)),
    membersTotal, onboardingCompleted };
}

/** 5. RetentionRun legal execution readiness. */
export function summarizeB149RetentionRun(input: B149Input) {
  const notificationsOld90 = input.notificationsOld90;
  const auditOld90 = input.auditOld90;
  return { ...checklist(gateSteps(notificationsOld90, auditOld90)),
    notificationsOld90, auditOld90 };
}

/** 6. RefundPolicyRun legal execution readiness. */
export function summarizeB149RefundPolicyRun(input: B149Input) {
  const refundedPayments = input.refundedPayments;
  const paidPayments = input.paidPayments;
  return { ...checklist(gateSteps(refundedPayments, paidPayments)),
    refundedPayments, paidPayments };
}

/** 7. SanctionPeriodRun legal execution readiness. */
export function summarizeB149SanctionPeriodRun(input: B149Input) {
  const sanctionsTotal = input.sanctionsTotal;
  const reportsTotal = input.reportsTotal;
  return { ...checklist(gateSteps(sanctionsTotal, reportsTotal)),
    sanctionsTotal, reportsTotal };
}

/** 8. AppealRun legal execution readiness. */
export function summarizeB149AppealRun(input: B149Input) {
  const sanctionsTotal = input.sanctionsTotal;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(sanctionsTotal, supportOpen)),
    sanctionsTotal, supportOpen };
}

/** 9. FollowerCountRun legal execution readiness. */
export function summarizeB149FollowerCountRun(input: B149Input) {
  const followsTotal = input.followsTotal;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(followsTotal, membersTotal)),
    followsTotal, membersTotal };
}

/** 10. DomainRun legal execution readiness. */
export function summarizeB149DomainRun(input: B149Input) {
  const membersTotal = input.membersTotal;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(membersTotal, groupsTotal)),
    membersTotal, groupsTotal };
}

/** 11. SeedFocusRun legal execution readiness. */
export function summarizeB149SeedFocusRun(input: B149Input) {
  const seedGroups = input.seedGroups;
  const seedMeetups = input.seedMeetups;
  return { ...checklist(gateSteps(seedGroups, seedMeetups)),
    seedGroups, seedMeetups };
}

/** 12. LegalReviewRun legal execution readiness. */
export function summarizeB149LegalReviewRun(input: B149Input) {
  const supportTotal = input.supportTotal;
  const reportsTotal = input.reportsTotal;
  return { ...checklist(gateSteps(supportTotal, reportsTotal)),
    supportTotal, reportsTotal };
}

export type Batch149AdminMetrics = {
  b149DocsRefreshValue: number | null;
  b149DocsRefreshDone: number | null;
  b149TermsRunValue: number | null;
  b149TermsRunDone: number | null;
  b149PrivacyRunValue: number | null;
  b149PrivacyRunDone: number | null;
  b149AgeRunValue: number | null;
  b149AgeRunDone: number | null;
  b149RetentionRunValue: number | null;
  b149RetentionRunDone: number | null;
  b149RefundPolicyRunValue: number | null;
  b149RefundPolicyRunDone: number | null;
  b149SanctionPeriodRunValue: number | null;
  b149SanctionPeriodRunDone: number | null;
  b149AppealRunValue: number | null;
  b149AppealRunDone: number | null;
  b149FollowerCountRunValue: number | null;
  b149FollowerCountRunDone: number | null;
  b149DomainRunValue: number | null;
  b149DomainRunDone: number | null;
  b149SeedFocusRunValue: number | null;
  b149SeedFocusRunDone: number | null;
  b149LegalReviewRunValue: number | null;
  b149LegalReviewRunDone: number | null;
};

export function summarizeBatch149AdminMetrics(
  input: B149Input,
): Batch149AdminMetrics {
  const docsRefresh = summarizeB149DocsRefresh(input);
  const termsRun = summarizeB149TermsRun(input);
  const privacyRun = summarizeB149PrivacyRun(input);
  const ageRun = summarizeB149AgeRun(input);
  const retentionRun = summarizeB149RetentionRun(input);
  const refundPolicyRun = summarizeB149RefundPolicyRun(input);
  const sanctionPeriodRun = summarizeB149SanctionPeriodRun(input);
  const appealRun = summarizeB149AppealRun(input);
  const followerCountRun = summarizeB149FollowerCountRun(input);
  const domainRun = summarizeB149DomainRun(input);
  const seedFocusRun = summarizeB149SeedFocusRun(input);
  const legalReviewRun = summarizeB149LegalReviewRun(input);
  return {
    b149DocsRefreshValue: docsRefresh.membersTotal,
    b149DocsRefreshDone: docsRefresh.done,
    b149TermsRunValue: termsRun.membersTotal,
    b149TermsRunDone: termsRun.done,
    b149PrivacyRunValue: privacyRun.dataExports,
    b149PrivacyRunDone: privacyRun.done,
    b149AgeRunValue: ageRun.membersTotal,
    b149AgeRunDone: ageRun.done,
    b149RetentionRunValue: retentionRun.notificationsOld90,
    b149RetentionRunDone: retentionRun.done,
    b149RefundPolicyRunValue: refundPolicyRun.refundedPayments,
    b149RefundPolicyRunDone: refundPolicyRun.done,
    b149SanctionPeriodRunValue: sanctionPeriodRun.sanctionsTotal,
    b149SanctionPeriodRunDone: sanctionPeriodRun.done,
    b149AppealRunValue: appealRun.sanctionsTotal,
    b149AppealRunDone: appealRun.done,
    b149FollowerCountRunValue: followerCountRun.followsTotal,
    b149FollowerCountRunDone: followerCountRun.done,
    b149DomainRunValue: domainRun.membersTotal,
    b149DomainRunDone: domainRun.done,
    b149SeedFocusRunValue: seedFocusRun.seedGroups,
    b149SeedFocusRunDone: seedFocusRun.done,
    b149LegalReviewRunValue: legalReviewRun.supportTotal,
    b149LegalReviewRunDone: legalReviewRun.done,
  };
}
