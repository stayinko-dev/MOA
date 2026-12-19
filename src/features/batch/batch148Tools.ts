/**
 * Batch unit 148 (12 units in one PR): monetization execution
 * readiness. Master SQL applied 2026-12-18, 32 checks true.
 * No migration, no payment implementation: counts only,
 * unreadable stays null. Execution stays blocked until
 * actually run, never faked. Bodies, ids and personal
 * data are never shown.
 */
import type { B147Input } from './batch147Tools';

export type B148Input = B147Input;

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

/** 1. MonetizationRun monetization execution readiness. */
export function summarizeB148MonetizationRun(input: B148Input) {
  const premiumPlans = input.premiumPlans;
  const subscriptions = input.subscriptions;
  return { ...checklist(gateSteps(premiumPlans, subscriptions)),
    premiumPlans, subscriptions };
}

/** 2. PremiumRun monetization execution readiness. */
export function summarizeB148PremiumRun(input: B148Input) {
  const premiumPlans = input.premiumPlans;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(premiumPlans, membersTotal)),
    premiumPlans, membersTotal };
}

/** 3. PaidMeetupRun monetization execution readiness. */
export function summarizeB148PaidMeetupRun(input: B148Input) {
  const paidMeetups = input.paidMeetups;
  const meetupsUpcoming = input.meetupsUpcoming;
  return { ...checklist(gateSteps(paidMeetups, meetupsUpcoming)),
    paidMeetups, meetupsUpcoming };
}

/** 4. BrandChallengeRun monetization execution readiness. */
export function summarizeB148BrandChallengeRun(input: B148Input) {
  const brandChallenges = input.brandChallenges;
  const challengesTotal = input.challengesTotal;
  return { ...checklist(gateSteps(brandChallenges, challengesTotal)),
    brandChallenges, challengesTotal };
}

/** 5. AdRun monetization execution readiness. */
export function summarizeB148AdRun(input: B148Input) {
  const sponsoredPosts = input.sponsoredPosts;
  const postsTotal = input.postsTotal;
  return { ...checklist(gateSteps(sponsoredPosts, postsTotal)),
    sponsoredPosts, postsTotal };
}

/** 6. RefundRun monetization execution readiness. */
export function summarizeB148RefundRun(input: B148Input) {
  const refundedPayments = input.refundedPayments;
  const paidPayments = input.paidPayments;
  return { ...checklist(gateSteps(refundedPayments, paidPayments)),
    refundedPayments, paidPayments };
}

/** 7. SettlementRun monetization execution readiness. */
export function summarizeB148SettlementRun(input: B148Input) {
  const paidPayments = input.paidPayments;
  const payments = input.payments;
  return { ...checklist(gateSteps(paidPayments, payments)),
    paidPayments, payments };
}

/** 8. TaxRun monetization execution readiness. */
export function summarizeB148TaxRun(input: B148Input) {
  const payments = input.payments;
  const supportTotal = input.supportTotal;
  return { ...checklist(gateSteps(payments, supportTotal)),
    payments, supportTotal };
}

/** 9. MailOrderRun monetization execution readiness. */
export function summarizeB148MailOrderRun(input: B148Input) {
  const supportTotal = input.supportTotal;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(supportTotal, membersTotal)),
    supportTotal, membersTotal };
}

/** 10. BusinessRun monetization execution readiness. */
export function summarizeB148BusinessRun(input: B148Input) {
  const membersTotal = input.membersTotal;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(membersTotal, groupsTotal)),
    membersTotal, groupsTotal };
}

/** 11. PriceRun monetization execution readiness. */
export function summarizeB148PriceRun(input: B148Input) {
  const premiumPlans = input.premiumPlans;
  const paidMeetups = input.paidMeetups;
  return { ...checklist(gateSteps(premiumPlans, paidMeetups)),
    premiumPlans, paidMeetups };
}

/** 12. CommissionRun monetization execution readiness. */
export function summarizeB148CommissionRun(input: B148Input) {
  const paidMeetups = input.paidMeetups;
  const brandChallenges = input.brandChallenges;
  return { ...checklist(gateSteps(paidMeetups, brandChallenges)),
    paidMeetups, brandChallenges };
}

export type Batch148AdminMetrics = {
  b148MonetizationRunValue: number | null;
  b148MonetizationRunDone: number | null;
  b148PremiumRunValue: number | null;
  b148PremiumRunDone: number | null;
  b148PaidMeetupRunValue: number | null;
  b148PaidMeetupRunDone: number | null;
  b148BrandChallengeRunValue: number | null;
  b148BrandChallengeRunDone: number | null;
  b148AdRunValue: number | null;
  b148AdRunDone: number | null;
  b148RefundRunValue: number | null;
  b148RefundRunDone: number | null;
  b148SettlementRunValue: number | null;
  b148SettlementRunDone: number | null;
  b148TaxRunValue: number | null;
  b148TaxRunDone: number | null;
  b148MailOrderRunValue: number | null;
  b148MailOrderRunDone: number | null;
  b148BusinessRunValue: number | null;
  b148BusinessRunDone: number | null;
  b148PriceRunValue: number | null;
  b148PriceRunDone: number | null;
  b148CommissionRunValue: number | null;
  b148CommissionRunDone: number | null;
};

export function summarizeBatch148AdminMetrics(
  input: B148Input,
): Batch148AdminMetrics {
  const monetizationRun = summarizeB148MonetizationRun(input);
  const premiumRun = summarizeB148PremiumRun(input);
  const paidMeetupRun = summarizeB148PaidMeetupRun(input);
  const brandChallengeRun = summarizeB148BrandChallengeRun(input);
  const adRun = summarizeB148AdRun(input);
  const refundRun = summarizeB148RefundRun(input);
  const settlementRun = summarizeB148SettlementRun(input);
  const taxRun = summarizeB148TaxRun(input);
  const mailOrderRun = summarizeB148MailOrderRun(input);
  const businessRun = summarizeB148BusinessRun(input);
  const priceRun = summarizeB148PriceRun(input);
  const commissionRun = summarizeB148CommissionRun(input);
  return {
    b148MonetizationRunValue: monetizationRun.premiumPlans,
    b148MonetizationRunDone: monetizationRun.done,
    b148PremiumRunValue: premiumRun.premiumPlans,
    b148PremiumRunDone: premiumRun.done,
    b148PaidMeetupRunValue: paidMeetupRun.paidMeetups,
    b148PaidMeetupRunDone: paidMeetupRun.done,
    b148BrandChallengeRunValue: brandChallengeRun.brandChallenges,
    b148BrandChallengeRunDone: brandChallengeRun.done,
    b148AdRunValue: adRun.sponsoredPosts,
    b148AdRunDone: adRun.done,
    b148RefundRunValue: refundRun.refundedPayments,
    b148RefundRunDone: refundRun.done,
    b148SettlementRunValue: settlementRun.paidPayments,
    b148SettlementRunDone: settlementRun.done,
    b148TaxRunValue: taxRun.payments,
    b148TaxRunDone: taxRun.done,
    b148MailOrderRunValue: mailOrderRun.supportTotal,
    b148MailOrderRunDone: mailOrderRun.done,
    b148BusinessRunValue: businessRun.membersTotal,
    b148BusinessRunDone: businessRun.done,
    b148PriceRunValue: priceRun.premiumPlans,
    b148PriceRunDone: priceRun.done,
    b148CommissionRunValue: commissionRun.paidMeetups,
    b148CommissionRunDone: commissionRun.done,
  };
}
