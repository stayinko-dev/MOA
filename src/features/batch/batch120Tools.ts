/**
 * Batch unit 120 (12 units in one PR): launch-gate closing, round 7.
 * Units 1-2 refresh the launch checklist docs and admin launch panel
 * to PR #203. Units 3-12: beta schedule, beta success/failure
 * criteria, official-launch transition, monetization readiness
 * (state only, no payment implementation), premium benefits, paid
 * meetup policy, brand challenges, ad policy, business info.
 * No migration: reuses batch 119 rows plus monetization ledger
 * counts. Payment stays deferred: no provider is claimed connected,
 * prices/benefits/policies/business details stay owner decisions,
 * unreadable sources stay null, never a fake zero.
 */
import { summarizeB114GateProgress, summarizeB114MasterSql } from './batch114Tools';
import { summarizeB115ErrorAlert, summarizeB115PlaceholderLocations } from './batch115Tools';
import { summarizeB116BetaInvite, summarizeB116LaunchDay, summarizeB116Seed } from './batch116Tools';
import { summarizeB117Daily, summarizeB117FirstMeetup, summarizeB117Weekly } from './batch117Tools';
import { summarizeB119FinalVerdict, type B119Input } from './batch119Tools';

export type B120Input = B119Input & {
  premiumPlans: number | null;
  subscriptions: number | null;
  payments: number | null;
  paidMeetups: number | null;
  sponsoredPosts: number | null;
  brandChallenges: number | null;
};

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});

/** 3. Beta schedule: invite rows, seed supply and daily signals are
 *  real; start/end dates and the invite waves are owner decisions. */
export function summarizeB120BetaSchedule(input: B120Input, now = new Date()) {
  const invite = summarizeB116BetaInvite(input);
  const seed = summarizeB116Seed(input);
  const daily = summarizeB117Daily(input, now);
  const steps = [
    { id: 'inviteRows', done: input.referrals !== null },
    { id: 'seedSupply', done: (seed.seedTotal ?? 0) > 0 },
    { id: 'dailyWatch', done: daily.errors24h !== null },
    { id: 'datesDecided', done: false },
    { id: 'wavesDecided', done: false },
  ];
  return { ...checklist(steps), referrals: input.referrals,
    seedTotal: seed.seedTotal, inviteDone: invite.done };
}

/** 4. Beta success criteria: weekly activity, first-meetup and
 *  onboarding signals are real; numeric targets are owner decisions,
 *  so success is never declared from counts alone. */
export function summarizeB120BetaSuccess(input: B120Input) {
  const weekly = summarizeB117Weekly(input);
  const first = summarizeB117FirstMeetup(input);
  const steps = [
    { id: 'weeklyReadable', done: weekly.activity7d !== null },
    { id: 'firstMeetupReadable', done: first.meetupsUpcoming !== null },
    { id: 'onboardingReadable', done: input.onboardingCompleted !== null },
    { id: 'targetsDecided', done: false },
  ];
  return { ...checklist(steps), activity7d: weekly.activity7d,
    meetupsUpcoming: first.meetupsUpcoming, rsvpsGoing: first.rsvpsGoing,
    onboardingCompleted: input.onboardingCompleted };
}

/** 5. Beta failure criteria: error level, pending reports and open
 *  support are real stop signals; thresholds and the stop/rollback
 *  call stay owner decisions. */
export function summarizeB120BetaFailure(input: B120Input, now = new Date()) {
  const alert = summarizeB115ErrorAlert(input.errors, now);
  const pending = input.reports === null ? null
    : input.reports.filter((r) => r.status === 'pending').length;
  const steps = [
    { id: 'errorWatch', done: alert !== null },
    { id: 'reportsReadable', done: pending !== null },
    { id: 'supportReadable', done: input.supportOpen !== null },
    { id: 'thresholdsDecided', done: false },
    { id: 'stopRuleDecided', done: false },
  ];
  return { ...checklist(steps), level: alert?.level ?? null,
    errors24h: alert?.last24h ?? null, pendingReports: pending,
    supportOpen: input.supportOpen,
    stopSignal: alert === null ? null : alert.level === 'alert' };
}

/** 6. Official-launch transition: gates, master SQL, placeholders
 *  and the final verdict are derived from real state; the launch
 *  date and announcement stay owner decisions. */
export function summarizeB120LaunchTransition(input: B120Input, now = new Date()) {
  const gates = summarizeB114GateProgress();
  const master = summarizeB114MasterSql(input.probes);
  const placeholders = summarizeB115PlaceholderLocations(input.policyDocs);
  const verdict = summarizeB119FinalVerdict(input, now);
  const steps = [
    { id: 'gatesClosed', done: gates.pending + gates.owner === 0 },
    { id: 'masterReady', done: master.allMasterReady },
    { id: 'placeholdersClean', done: placeholders.clean },
    { id: 'verdictReady', done: verdict.ready },
    { id: 'dateDecided', done: false },
  ];
  return { ...checklist(steps), gatesRemaining: gates.pending + gates.owner,
    masterReady: master.masterReady, placeholders: placeholders.total,
    verdictDone: verdict.done, verdictTotal: verdict.total };
}

/** 7. Monetization readiness, state only: ledger tables readability
 *  is real; provider contract, pricing and refund policy are owner
 *  decisions. No payment is implemented or claimed connected. */
export function summarizeB120Monetization(input: B120Input) {
  const ledgers = [input.premiumPlans, input.subscriptions, input.payments];
  const steps = [
    { id: 'plansReadable', done: input.premiumPlans !== null },
    { id: 'ledgerReadable', done: input.payments !== null },
    { id: 'providerDecided', done: false },
    { id: 'refundPolicyDecided', done: false },
  ];
  return { ...checklist(steps), premiumPlans: input.premiumPlans,
    subscriptions: input.subscriptions, payments: input.payments,
    knownLedgers: ledgers.filter((v) => v !== null).length };
}

/** 8. Premium benefits preparation: plan/subscription counts are
 *  real; benefit list and price are owner decisions, nothing sold. */
export function summarizeB120Premium(input: B120Input) {
  const steps = [
    { id: 'plansReadable', done: input.premiumPlans !== null },
    { id: 'planExists', done: (input.premiumPlans ?? 0) > 0 },
    { id: 'benefitsDecided', done: false },
    { id: 'priceDecided', done: false },
  ];
  return { ...checklist(steps), premiumPlans: input.premiumPlans,
    subscriptions: input.subscriptions };
}

/** 9. Paid meetup policy preparation: priced-meetup count is real;
 *  commission, settlement and no-show/refund rules are decisions.
 *  A price on a meetup does not mean payment can be taken. */
export function summarizeB120PaidMeetup(input: B120Input) {
  const steps = [
    { id: 'pricedReadable', done: input.paidMeetups !== null },
    { id: 'meetupsReadable', done: input.meetupsUpcoming !== null },
    { id: 'commissionDecided', done: false },
    { id: 'settlementDecided', done: false },
  ];
  return { ...checklist(steps), paidMeetups: input.paidMeetups,
    meetupsUpcoming: input.meetupsUpcoming, rsvpsGoing: input.rsvpsGoing };
}

/** 10. Brand challenge preparation: sponsorship row count is real;
 *  sponsor terms, prize rules and disclosure wording are decisions. */
export function summarizeB120BrandChallenge(input: B120Input) {
  const steps = [
    { id: 'rowsReadable', done: input.brandChallenges !== null },
    { id: 'challengesReadable', done: input.challengesTotal !== null },
    { id: 'sponsorTermsDecided', done: false },
    { id: 'prizeRulesDecided', done: false },
  ];
  return { ...checklist(steps), brandChallenges: input.brandChallenges,
    challengesTotal: input.challengesTotal,
    challenges30d: input.challenges30d };
}

/** 11. Ad policy preparation: sponsored-post count is real and the
 *  label comes from the row; ad ratio, categories and pricing are
 *  owner decisions. Undisclosed ads are never allowed. */
export function summarizeB120AdPolicy(input: B120Input) {
  const steps = [
    { id: 'rowsReadable', done: input.sponsoredPosts !== null },
    { id: 'labelFromRow', done: true },
    { id: 'ratioDecided', done: false },
    { id: 'categoriesDecided', done: false },
  ];
  return { ...checklist(steps), sponsoredPosts: input.sponsoredPosts,
    postsTotal: input.postsTotal };
}

/** 12. Business info preparation: policy placeholders are the real
 *  signal; business registration, support contact and privacy
 *  officer details are owner/legal inputs, never invented here. */
export function summarizeB120BusinessInfo(input: B120Input) {
  const placeholders = summarizeB115PlaceholderLocations(input.policyDocs);
  const launch = summarizeB116LaunchDay(input);
  const steps = [
    { id: 'pagesReadable', done: placeholders.unknown === 0 },
    { id: 'placeholdersClean', done: placeholders.clean },
    { id: 'registrationReady', done: false },
    { id: 'supportContactReady', done: false },
  ];
  return { ...checklist(steps), placeholders: placeholders.total,
    unknownPages: placeholders.unknown,
    launchDone: launch.done, launchTotal: launch.total };
}

export type Batch120AdminMetrics = {
  b120ScheduleDone: number | null;
  b120Referrals: number | null;
  b120Activity7d: number | null;
  b120SuccessDone: number | null;
  b120PendingReports: number | null;
  b120FailureDone: number | null;
  b120GatesRemaining: number | null;
  b120TransitionDone: number | null;
  b120PremiumPlans: number | null;
  b120Payments: number | null;
  b120MonetizationDone: number | null;
  b120PremiumDone: number | null;
  b120PaidMeetups: number | null;
  b120PaidDone: number | null;
  b120BrandChallenges: number | null;
  b120BrandDone: number | null;
  b120SponsoredPosts: number | null;
  b120BusinessDone: number | null;
};

/** Count-only admin metrics; unreadable sources stay null. */
export function summarizeBatch120AdminMetrics(
  input: B120Input, now = new Date(),
): Batch120AdminMetrics {
  const schedule = summarizeB120BetaSchedule(input, now);
  const success = summarizeB120BetaSuccess(input);
  const failure = summarizeB120BetaFailure(input, now);
  const transition = summarizeB120LaunchTransition(input, now);
  const monetization = summarizeB120Monetization(input);
  const premium = summarizeB120Premium(input);
  const paid = summarizeB120PaidMeetup(input);
  const brand = summarizeB120BrandChallenge(input);
  const ad = summarizeB120AdPolicy(input);
  const business = summarizeB120BusinessInfo(input);
  return {
    b120ScheduleDone: schedule.done,
    b120Referrals: schedule.referrals,
    b120Activity7d: success.activity7d,
    b120SuccessDone: success.done,
    b120PendingReports: failure.pendingReports,
    b120FailureDone: failure.done,
    b120GatesRemaining: transition.gatesRemaining,
    b120TransitionDone: transition.done,
    b120PremiumPlans: monetization.premiumPlans,
    b120Payments: monetization.payments,
    b120MonetizationDone: monetization.done,
    b120PremiumDone: premium.done,
    b120PaidMeetups: paid.paidMeetups,
    b120PaidDone: paid.done,
    b120BrandChallenges: brand.brandChallenges,
    b120BrandDone: brand.done,
    b120SponsoredPosts: ad.sponsoredPosts,
    b120BusinessDone: business.done,
  };
}
