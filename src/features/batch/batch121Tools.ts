/**
 * Batch unit 121 (12 units in one PR): launch-gate closing, round 8.
 * Refund policy, mail-order sales, tax/settlement, support SLA,
 * dispute handling, youth protection, adult verification, location
 * policy, marketing consent, cookie policy, open-source licenses,
 * legal review. No migration: reuses batch 120 rows plus refunded/
 * paid payment counts, notification-preference rows and answered
 * support counts. Payment stays deferred: nothing here takes money,
 * registers a business, verifies age or gives legal advice. Policy
 * wording and registrations stay owner/legal decisions; unreadable
 * sources stay null, never a fake zero. No personal data is shown:
 * counts only, report/sanction reasons never leave the row.
 */
import { summarizeB114GateProgress } from './batch114Tools';
import { summarizeB115PlaceholderLocations } from './batch115Tools';
import { summarizeB120BusinessInfo, type B120Input } from './batch120Tools';

export type B121Input = B120Input & {
  refundedPayments: number | null;
  paidPayments: number | null;
  notificationPrefs: number | null;
  supportAnswered: number | null;
};

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});

const pendingReports = (input: B121Input) => (input.reports === null
  ? null : input.reports.filter((r) => r.status === 'pending').length);

const activeSanctions = (input: B121Input, now: Date) => (
  input.sanctions === null ? null : input.sanctions.filter((s) => (
    s.revokedAt === null
    && (s.suspendedUntil === null
      || new Date(s.suspendedUntil).getTime() > now.getTime())
  )).length);

/** 1. Refund policy preparation: payment/refund ledger counts are
 *  real; refund window, partial-refund and no-show rules are owner
 *  decisions. No refund can be issued from here. */
export function summarizeB121Refund(input: B121Input) {
  const steps = [
    { id: 'ledgerReadable', done: input.payments !== null },
    { id: 'refundsReadable', done: input.refundedPayments !== null },
    { id: 'windowDecided', done: false },
    { id: 'partialRulesDecided', done: false },
  ];
  return { ...checklist(steps), payments: input.payments,
    refundedPayments: input.refundedPayments,
    paidPayments: input.paidPayments };
}

/** 2. Mail-order sales preparation: policy placeholders are the
 *  real signal; registration number and seller disclosure are
 *  owner/legal inputs, never invented here. */
export function summarizeB121MailOrder(input: B121Input) {
  const business = summarizeB120BusinessInfo(input);
  const steps = [
    { id: 'pagesReadable', done: business.unknownPages === 0 },
    { id: 'placeholdersClean', done: business.placeholders === 0
      && business.unknownPages === 0 },
    { id: 'registrationReady', done: false },
    { id: 'disclosureReady', done: false },
  ];
  return { ...checklist(steps), placeholders: business.placeholders,
    unknownPages: business.unknownPages, businessDone: business.done };
}

/** 3. Tax/settlement preparation: paid-payment and subscription
 *  counts are real; tax treatment and settlement cycle are owner
 *  and accountant decisions. Amounts are never summed here. */
export function summarizeB121TaxSettlement(input: B121Input) {
  const steps = [
    { id: 'paidReadable', done: input.paidPayments !== null },
    { id: 'subscriptionsReadable', done: input.subscriptions !== null },
    { id: 'taxDecided', done: false },
    { id: 'settlementCycleDecided', done: false },
  ];
  return { ...checklist(steps), paidPayments: input.paidPayments,
    subscriptions: input.subscriptions, payments: input.payments };
}

/** 4. Support SLA: open/total/answered support counts are real;
 *  response target and support hours are owner decisions, so no
 *  SLA is claimed met from counts alone. */
export function summarizeB121SupportSla(input: B121Input) {
  const steps = [
    { id: 'queueReadable', done: input.supportTotal !== null },
    { id: 'answeredReadable', done: input.supportAnswered !== null },
    { id: 'targetDecided', done: false },
    { id: 'hoursDecided', done: false },
  ];
  return { ...checklist(steps), supportOpen: input.supportOpen,
    supportTotal: input.supportTotal,
    supportAnswered: input.supportAnswered, support30d: input.support30d };
}

/** 5. Dispute handling: pending reports and active sanctions are
 *  real counts; appeal window and escalation path are decisions.
 *  Reasons and member ids are never shown. */
export function summarizeB121Dispute(input: B121Input, now = new Date()) {
  const pending = pendingReports(input);
  const active = activeSanctions(input, now);
  const steps = [
    { id: 'reportsReadable', done: pending !== null },
    { id: 'sanctionsReadable', done: active !== null },
    { id: 'appealDecided', done: false },
    { id: 'escalationDecided', done: false },
  ];
  return { ...checklist(steps), pendingReports: pending,
    activeSanctions: active, blocks: input.blocks };
}

/** 6. Youth protection: member/onboarding counts are real; the
 *  minimum-age rule and guardian-consent flow are owner/legal
 *  decisions. Ages are never read or guessed here. */
export function summarizeB121Youth(input: B121Input) {
  const steps = [
    { id: 'membersReadable', done: input.membersTotal !== null },
    { id: 'onboardingReadable', done: input.onboardingCompleted !== null },
    { id: 'ageRuleDecided', done: false },
    { id: 'guardianFlowDecided', done: false },
  ];
  return { ...checklist(steps), membersTotal: input.membersTotal,
    onboardingCompleted: input.onboardingCompleted,
    onboardingSkipped: input.onboardingSkipped };
}

/** 7. Adult verification preparation: nothing is verified today;
 *  member count is real, provider and trigger rules are decisions.
 *  This panel never claims anyone is age-verified. */
export function summarizeB121AdultVerification(input: B121Input) {
  const steps = [
    { id: 'membersReadable', done: input.membersTotal !== null },
    { id: 'providerDecided', done: false },
    { id: 'triggerDecided', done: false },
    { id: 'retentionDecided', done: false },
  ];
  return { ...checklist(steps), membersTotal: input.membersTotal,
    meetupsUpcoming: input.meetupsUpcoming };
}

/** 8. Location policy: upcoming-meetup count is real (places are
 *  text the host wrote); precise-location collection and retention
 *  are decisions. No coordinates are read here. */
export function summarizeB121Location(input: B121Input) {
  const steps = [
    { id: 'meetupsReadable', done: input.meetupsUpcoming !== null },
    { id: 'collectionDecided', done: false },
    { id: 'retentionDecided', done: false },
    { id: 'noticeDecided', done: false },
  ];
  return { ...checklist(steps), meetupsUpcoming: input.meetupsUpcoming,
    meetups30d: input.meetups30d };
}

/** 9. Marketing consent: notification-preference rows are real;
 *  they are notification settings, not marketing consent. Opt-in
 *  wording and send rules are owner decisions. */
export function summarizeB121Marketing(input: B121Input) {
  const steps = [
    { id: 'prefsReadable', done: input.notificationPrefs !== null },
    { id: 'pushReadable', done: input.pushCount !== null },
    { id: 'optInDecided', done: false },
    { id: 'sendRulesDecided', done: false },
  ];
  return { ...checklist(steps),
    notificationPrefs: input.notificationPrefs,
    pushCount: input.pushCount, membersTotal: input.membersTotal };
}

/** 10. Cookie policy: policy-page placeholders are the real
 *  signal; cookie inventory and consent banner are decisions.
 *  No cookie values are read here. */
export function summarizeB121Cookie(input: B121Input) {
  const placeholders = summarizeB115PlaceholderLocations(input.policyDocs);
  const steps = [
    { id: 'pagesReadable', done: placeholders.unknown === 0 },
    { id: 'placeholdersClean', done: placeholders.clean },
    { id: 'inventoryDecided', done: false },
    { id: 'bannerDecided', done: false },
  ];
  return { ...checklist(steps), placeholders: placeholders.total,
    unknownPages: placeholders.unknown };
}

/** 11. Open-source licenses: policy pages are the only real
 *  signal available in-app; the dependency license list and its
 *  publication page are owner work, not generated here. */
export function summarizeB121Licenses(input: B121Input) {
  const placeholders = summarizeB115PlaceholderLocations(input.policyDocs);
  const steps = [
    { id: 'pagesReadable', done: placeholders.unknown === 0 },
    { id: 'listReady', done: false },
    { id: 'pageReady', done: false },
  ];
  return { ...checklist(steps), placeholders: placeholders.total,
    unknownPages: placeholders.unknown };
}

/** 12. Legal review preparation: placeholders and remaining gates
 *  are derived from real state; reviewer, scope and sign-off are
 *  owner/legal steps. This is not legal advice. */
export function summarizeB121LegalReview(input: B121Input) {
  const placeholders = summarizeB115PlaceholderLocations(input.policyDocs);
  const gates = summarizeB114GateProgress();
  const steps = [
    { id: 'pagesReadable', done: placeholders.unknown === 0 },
    { id: 'placeholdersClean', done: placeholders.clean },
    { id: 'reviewerDecided', done: false },
    { id: 'signOffReady', done: false },
  ];
  return { ...checklist(steps), placeholders: placeholders.total,
    unknownPages: placeholders.unknown,
    gatesRemaining: gates.pending + gates.owner };
}

export type Batch121AdminMetrics = {
  b121Payments: number | null;
  b121RefundedPayments: number | null;
  b121RefundDone: number | null;
  b121Placeholders: number | null;
  b121MailOrderDone: number | null;
  b121PaidPayments: number | null;
  b121TaxDone: number | null;
  b121SupportAnswered: number | null;
  b121SupportSlaDone: number | null;
  b121PendingReports: number | null;
  b121DisputeDone: number | null;
  b121MembersTotal: number | null;
  b121YouthDone: number | null;
  b121AdultDone: number | null;
  b121LocationDone: number | null;
  b121NotificationPrefs: number | null;
  b121MarketingDone: number | null;
  b121CookieDone: number | null;
  b121LicenseDone: number | null;
  b121LegalDone: number | null;
};

/** Count-only admin metrics; unreadable sources stay null. */
export function summarizeBatch121AdminMetrics(
  input: B121Input, now = new Date(),
): Batch121AdminMetrics {
  const refund = summarizeB121Refund(input);
  const mailOrder = summarizeB121MailOrder(input);
  const tax = summarizeB121TaxSettlement(input);
  const sla = summarizeB121SupportSla(input);
  const dispute = summarizeB121Dispute(input, now);
  const youth = summarizeB121Youth(input);
  const adult = summarizeB121AdultVerification(input);
  const location = summarizeB121Location(input);
  const marketing = summarizeB121Marketing(input);
  const cookie = summarizeB121Cookie(input);
  const licenses = summarizeB121Licenses(input);
  const legal = summarizeB121LegalReview(input);
  return {
    b121Payments: refund.payments,
    b121RefundedPayments: refund.refundedPayments,
    b121RefundDone: refund.done,
    b121Placeholders: mailOrder.placeholders,
    b121MailOrderDone: mailOrder.done,
    b121PaidPayments: tax.paidPayments,
    b121TaxDone: tax.done,
    b121SupportAnswered: sla.supportAnswered,
    b121SupportSlaDone: sla.done,
    b121PendingReports: dispute.pendingReports,
    b121DisputeDone: dispute.done,
    b121MembersTotal: youth.membersTotal,
    b121YouthDone: youth.done,
    b121AdultDone: adult.done,
    b121LocationDone: location.done,
    b121NotificationPrefs: marketing.notificationPrefs,
    b121MarketingDone: marketing.done,
    b121CookieDone: cookie.done,
    b121LicenseDone: licenses.done,
    b121LegalDone: legal.done,
  };
}
