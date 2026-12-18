import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB122Active, summarizeB122ChallengeSupply,
  summarizeB122Comments, summarizeB122ContentSupply,
  summarizeB122Follows, summarizeB122GroupSupply,
  summarizeB122Growth, summarizeB122Likes,
  summarizeB122MeetupSupply, summarizeB122Messages,
  summarizeB122Notifications, summarizeB122Saves,
  summarizeBatch122AdminMetrics, type B122Input,
} from './batch122Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B122Input = {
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
  commentsTotal: 300,
  likesTotal: 900,
  savesTotal: 12,
  saves30d: 4,
  followsTotal: 150,
  follows30d: 30,
  messagesTotal: 500,
  messages30d: null,
  notificationsTotal: 800,
  notifications30d: 120,
  notificationsUnread30d: 45,
};

describe('batch122Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch122Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch122Tools).sort());
  });

  it('growth uses real joins, target stays open', () => {
    const g = summarizeB122Growth(input);
    expect(g.membersTotal).toBe(100);
    expect(g.members30d).toBe(20);
    expect(g.newShare30d).toBe(20);
    expect(g.steps.find((x) => x.id === 'targetDecided')?.done).toBe(false);
  });

  it('active sums volume, never claims distinct members', () => {
    const a = summarizeB122Active(input);
    expect(a.activity30d).toBe(28 + 40 + 90);
    expect(summarizeB122Active({ ...input, likes30d: null }).activity30d)
      .toBeNull();
  });

  it('supply panels separate seed and keep targets open', () => {
    expect(summarizeB122MeetupSupply(input).seedMeetups).toBe(1);
    expect(summarizeB122GroupSupply(input).seedShare).toBe(20);
    expect(summarizeB122ChallengeSupply(input).recentShare).toBe(25);
    const c = summarizeB122ContentSupply(input);
    expect(c.postsTotal).toBe(250);
    expect(c.scheduled).toBe(0);
  });

  it('comment/like activity uses real totals', () => {
    expect(summarizeB122Comments(input).commentsTotal).toBe(300);
    expect(summarizeB122Likes(input).recentShare).toBe(10);
  });

  it('saves note readable scope, follows hide pairs', () => {
    const s = summarizeB122Saves(input);
    expect(s.saves30d).toBe(4);
    expect(s.steps.find((x) => x.id === 'scopeNoted')?.done).toBe(true);
    const f = summarizeB122Follows(input);
    expect(f.followsTotal).toBe(150);
    expect(JSON.stringify(f)).not.toContain('u1');
  });

  it('messages keep null, notifications count unread', () => {
    const m = summarizeB122Messages(input);
    expect(m.messagesTotal).toBe(500);
    expect(m.messages30d).toBeNull();
    const n = summarizeB122Notifications(input);
    expect(n.notificationsUnread30d).toBe(45);
    expect(n.steps.find((x) => x.id === 'pushReady')?.done).toBe(false);
  });

  it('admin metrics are count-only with null preserved', () => {
    const m = summarizeBatch122AdminMetrics(input);
    expect(m.b122MembersTotal).toBe(100);
    expect(m.b122Activity30d).toBe(158);
    expect(m.b122Messages30d).toBeNull();
    expect(m.b122Notifications30d).toBe(120);
  });
});
