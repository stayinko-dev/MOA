import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB120AdPolicy, summarizeB120BetaFailure,
  summarizeB120BetaSchedule, summarizeB120BetaSuccess,
  summarizeB120BrandChallenge, summarizeB120BusinessInfo,
  summarizeB120LaunchTransition, summarizeB120Monetization,
  summarizeB120PaidMeetup, summarizeB120Premium,
  summarizeBatch120AdminMetrics, type B120Input,
} from './batch120Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B120Input = {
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
  sanctions: [],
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
};

describe('batch120Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch120Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch120Tools).sort());
  });

  it('beta schedule uses real invite/seed counts, dates stay open', () => {
    const s = summarizeB120BetaSchedule(input, NOW);
    expect(s.referrals).toBe(3);
    expect(s.seedTotal).toBe(3);
    expect(s.steps.find((x) => x.id === 'datesDecided')?.done).toBe(false);
  });

  it('beta success never declares success without targets', () => {
    const s = summarizeB120BetaSuccess(input);
    expect(s.activity7d).toBe(12);
    expect(s.steps.find((x) => x.id === 'targetsDecided')?.done).toBe(false);
    expect(s.done).toBeLessThan(s.total);
  });

  it('beta failure counts pending reports only', () => {
    const f = summarizeB120BetaFailure(input, NOW);
    expect(f.pendingReports).toBe(1);
    expect(f.supportOpen).toBe(1);
    expect(f.stopSignal).toBe(false);
  });

  it('launch transition stays not-ready while gates/placeholders open', () => {
    const t = summarizeB120LaunchTransition(input, NOW);
    expect(t.gatesRemaining).toBeGreaterThan(0);
    expect(t.placeholders).toBe(1);
    expect(t.done).toBeLessThan(t.total);
  });

  it('monetization is state only and null stays null', () => {
    const m = summarizeB120Monetization(input);
    expect(m.premiumPlans).toBe(0);
    expect(m.payments).toBeNull();
    expect(m.knownLedgers).toBe(1);
    expect(m.steps.find((x) => x.id === 'providerDecided')?.done).toBe(false);
  });

  it('premium/paid/brand/ad/business keep decisions open', () => {
    expect(summarizeB120Premium(input).steps
      .find((x) => x.id === 'planExists')?.done).toBe(false);
    expect(summarizeB120PaidMeetup(input).paidMeetups).toBe(2);
    expect(summarizeB120BrandChallenge(input).brandChallenges).toBeNull();
    expect(summarizeB120AdPolicy(input).sponsoredPosts).toBe(1);
    const b = summarizeB120BusinessInfo(input);
    expect(b.placeholders).toBe(1);
    expect(b.unknownPages).toBe(1);
  });

  it('admin metrics are count-only with null preserved', () => {
    const m = summarizeBatch120AdminMetrics(input, NOW);
    expect(m.b120Referrals).toBe(3);
    expect(m.b120Payments).toBeNull();
    expect(m.b120BrandChallenges).toBeNull();
    expect(m.b120PendingReports).toBe(1);
  });
});
