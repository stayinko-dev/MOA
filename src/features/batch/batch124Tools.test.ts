import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB124DormantGroups, summarizeB124Duplicates,
  summarizeB124EndedChallenges, summarizeB124ExpiredMeetups,
  summarizeB124Inactive, summarizeB124OldComments,
  summarizeB124OldNotifications, summarizeB124OldPosts,
  summarizeB124OldSupport, summarizeB124Quality,
  summarizeBatch124AdminMetrics, type B124Input,
} from './batch124Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B124Input = {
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
  profilesOld90: 30, groupsOld90: 4, meetupsPast: 12,
  challengesEnded: 5, postsOld90: 100, commentsOld90: 120,
  notificationsOld90: 400, supportOld90: 2, supportOpenOld90: 1,
};

describe('batch124Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch124Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch124Tools).sort());
  });
  it('quality derives missing fields, null stays null', () => {
    expect(summarizeB124Quality(input).missingAvatar).toBe(60);
    expect(summarizeB124Quality(
      { ...input, profilesWithAvatar: null }).missingAvatar).toBeNull();
  });
  it('duplicates and inactive claim no ids or last login', () => {
    expect(summarizeB124Duplicates(input).done).toBe(2);
    expect(summarizeB124Inactive(input).oldShare).toBe(30);
  });
  it('dormant, expired and ended read real counts', () => {
    expect(summarizeB124DormantGroups(input).oldShare).toBe(40);
    expect(summarizeB124ExpiredMeetups(input).meetupsPast).toBe(12);
    expect(summarizeB124EndedChallenges(input).endedShare).toBe(25);
  });
  it('old posts, comments and notifications share old rows', () => {
    expect(summarizeB124OldPosts(input).oldShare).toBe(40);
    expect(summarizeB124OldComments(input).oldShare).toBe(40);
    expect(summarizeB124OldNotifications(input).oldShare).toBe(50);
    expect(summarizeB124OldPosts(
      { ...input, postsOld90: null }).oldShare).toBeNull();
  });
  it('old support and admin metrics keep null', () => {
    expect(summarizeB124OldSupport(input).supportOpenOld90).toBe(1);
    const metrics = summarizeBatch124AdminMetrics(
      { ...input, supportOpenOld90: null });
    expect(metrics.b124SupportOpenOld90).toBeNull();
    expect(metrics.b124PostsOld90).toBe(100);
  });
});
