import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB121AdultVerification, summarizeB121Cookie,
  summarizeB121Dispute, summarizeB121LegalReview,
  summarizeB121Licenses, summarizeB121Location,
  summarizeB121MailOrder, summarizeB121Marketing,
  summarizeB121Refund, summarizeB121SupportSla,
  summarizeB121TaxSettlement, summarizeB121Youth,
  summarizeBatch121AdminMetrics, type B121Input,
} from './batch121Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B121Input = {
  probes: [
    { id: 'profiles', table: 'profiles', readable: true },
    { id: 'client_errors', table: 'client_errors', readable: true },
    { id: 'admin_audit_log', table: 'admin_audit_log', readable: false },
    { id: 'member_sanctions', table: 'member_sanctions', readable: null },
    { id: 'push_subscriptions', table: 'push_subscriptions', readable: true },
    { id: 'notification_preferences', table: 'notification_preferences', readable: true },
  ],
  errors: [
    { id: 'e1', kind: 'client', message: 'x', route: '/', appVersion: 'v2', createdAt: iso(2) },
  ],
  reports: [
    { id: 'r1', targetType: 'post', targetId: 'p1', reason: 'spam', status: 'pending', createdAt: iso(1) },
    { id: 'r2', targetType: 'post', targetId: 'p2', reason: 'spam', status: 'resolved', createdAt: iso(3) },
  ],
  sanctions: [
    { id: 's1', userId: 'u1', reason: 'x', createdAt: iso(1), suspendedUntil: null, revokedAt: null },
    { id: 's2', userId: 'u2', reason: 'x', createdAt: iso(9), suspendedUntil: iso(1), revokedAt: null },
  ],
  audit: [],
  blocks: 4,
  pushCount: 2,
  scheduled: [],
  vapidConfigured: false,
  policyDocs: [
    { id: 'terms', text: '[출시 전 입력]' },
    { id: 'privacy', text: 'clean' },
    { id: 'communityPolicy', text: null },
  ],
  referrals: 3,
  seedGroups: 2,
  seedMeetups: 1,
  supportOpen: 1,
  supportTotal: 4,
  members7d: 5,
  members30d: 20,
  onboardingCompleted: 12,
  onboardingSkipped: 3,
  posts7d: 7,
  posts30d: 28,
  meetupsUpcoming: 4,
  rsvpsGoing: 10,
  dataExports: null,
  dataExports30d: null,
  referrals7d: 1,
  referrals30d: 6,
  groupsTotal: 10,
  meetups30d: 8,
  challengesTotal: 20,
  challenges30d: 5,
  support30d: 2,
  membersTotal: 100,
  postsTotal: 250,
  comments30d: 40,
  likes30d: 90,
  premiumPlans: 0,
  subscriptions: null,
  payments: null,
  paidMeetups: 2,
  sponsoredPosts: 1,
  brandChallenges: null,
  refundedPayments: 1,
  paidPayments: null,
  notificationPrefs: 7,
  supportAnswered: 3,
};


describe('batch121Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch121Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch121Tools).sort());
  });

  it('refund/tax keep null paid count and decisions open', () => {
    const r = summarizeB121Refund(input);
    expect(r.refundedPayments).toBe(1);
    expect(r.paidPayments).toBeNull();
    expect(r.steps.find((x) => x.id === 'windowDecided')?.done).toBe(false);
    const t = summarizeB121TaxSettlement(input);
    expect(t.paidPayments).toBeNull();
    expect(t.steps.find((x) => x.id === 'taxDecided')?.done).toBe(false);
  });

  it('mail-order/cookie/licenses/legal use real placeholders', () => {
    expect(summarizeB121MailOrder(input).placeholders).toBe(1);
    expect(summarizeB121Cookie(input).unknownPages).toBe(1);
    expect(summarizeB121Licenses(input).steps
      .find((x) => x.id === 'listReady')?.done).toBe(false);
    const legal = summarizeB121LegalReview(input);
    expect(legal.gatesRemaining).toBeGreaterThan(0);
    expect(legal.done).toBeLessThan(legal.total);
  });

  it('support SLA counts answered, target stays open', () => {
    const s = summarizeB121SupportSla(input);
    expect(s.supportAnswered).toBe(3);
    expect(s.supportOpen).toBe(1);
    expect(s.steps.find((x) => x.id === 'targetDecided')?.done).toBe(false);
  });

  it('dispute counts pending and active only, no reasons', () => {
    const d = summarizeB121Dispute(input, NOW);
    expect(d.pendingReports).toBe(1);
    expect(d.activeSanctions).toBe(1);
    expect(JSON.stringify(d)).not.toContain('u1');
  });

  it('youth/adult/location/marketing keep decisions open', () => {
    expect(summarizeB121Youth(input).membersTotal).toBe(100);
    expect(summarizeB121AdultVerification(input).steps
      .find((x) => x.id === 'providerDecided')?.done).toBe(false);
    expect(summarizeB121Location(input).meetupsUpcoming).toBe(4);
    const m = summarizeB121Marketing(input);
    expect(m.notificationPrefs).toBe(7);
    expect(m.steps.find((x) => x.id === 'optInDecided')?.done).toBe(false);
  });

  it('admin metrics are count-only with null preserved', () => {
    const m = summarizeBatch121AdminMetrics(input, NOW);
    expect(m.b121RefundedPayments).toBe(1);
    expect(m.b121PaidPayments).toBeNull();
    expect(m.b121PendingReports).toBe(1);
    expect(m.b121NotificationPrefs).toBe(7);
  });
});
