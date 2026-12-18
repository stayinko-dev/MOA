import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB123Admin, summarizeB123Blocks, summarizeB123Community,
  summarizeB123Explore, summarizeB123Home, summarizeB123Invite,
  summarizeB123Onboarding, summarizeB123Profile, summarizeB123Reports,
  summarizeB123Search, summarizeB123Shorts, summarizeB123Support,
  summarizeBatch123AdminMetrics, type B123Input,
} from './batch123Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B123Input = {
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
  topicsTotal: 60,
  shortsTotal: 9,
  shorts30d: 3,
  profilesWithAvatar: 40,
  profilesWithBio: 55,
  profilesWithCity: 70,
  reportsTotal: 15,
  reports30d: 4,
  blocks30d: 1,
  audit30d: null,
};

describe('batch123Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch123Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch123Tools).sort());
  });

  it('search shows supply only, search-log policy stays open', () => {
    const search = summarizeB123Search(input);
    expect(search.topicsTotal).toBe(60);
    expect(search.done).toBe(2);
    expect(summarizeB123Search({ ...input, topicsTotal: null })
      .topicsTotal).toBeNull();
  });

  it('explore, home and community read real supply', () => {
    expect(summarizeB123Explore(input).meetupsUpcoming).toBe(4);
    expect(summarizeB123Home(input).done).toBe(4);
    expect(summarizeB123Community(input).comments30d).toBe(40);
  });

  it('shorts count video rows, samples stay separated', () => {
    const shorts = summarizeB123Shorts(input);
    expect(shorts.shortsTotal).toBe(9);
    expect(shorts.recentShare).toBe(33);
    expect(summarizeB123Shorts({ ...input, shortsTotal: null })
      .recentShare).toBeNull();
  });

  it('profile completeness shares field counts only', () => {
    const profile = summarizeB123Profile(input);
    expect(profile.avatarShare).toBe(40);
    expect(profile.done).toBe(3);
  });

  it('onboarding and invite conversion use decided joins', () => {
    expect(summarizeB123Onboarding(input).completionShare).toBe(80);
    expect(summarizeB123Invite(input).inviteShare30d).toBe(30);
    expect(summarizeB123Onboarding(
      { ...input, onboardingSkipped: null }).completionShare)
      .toBeNull();
  });

  it('reports, blocks and support stay counts only', () => {
    expect(summarizeB123Reports(input).reports30d).toBe(4);
    expect(summarizeB123Blocks(input).blocks30d).toBe(1);
    expect(summarizeB123Support(input).supportOpen).toBe(1);
    expect(JSON.stringify(summarizeB123Reports(input)))
      .not.toContain('spam');
  });

  it('admin activity keeps unreadable audit null', () => {
    const admin = summarizeB123Admin(input);
    expect(admin.audit30d).toBeNull();
    expect(admin.errorRows).toBe(1);
    const metrics = summarizeBatch123AdminMetrics(input);
    expect(metrics.b123Audit30d).toBeNull();
    expect(metrics.b123ShortsTotal).toBe(9);
    expect(metrics.b123AdminDone).toBe(admin.done);
  });
});
