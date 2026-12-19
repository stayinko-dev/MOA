import { describe, expect, it } from 'vitest';
import { enBatchFinal } from '../../i18n/enBatchFinal';
import { koBatchFinal } from '../../i18n/koBatchFinal';
import {
  summarizeB165DocsRun,
  summarizeB165GrowthRun,
  summarizeB165InviteGrowthRun,
  summarizeB165RevisitRun,
  summarizeB165FirstActivityRun,
  summarizeB165FirstMeetupRun,
  summarizeB165HostGrowthRun,
  summarizeB165GroupGrowthRun,
  summarizeB165ChallengeGrowthRun,
  summarizeB165PostGrowthRun,
  summarizeB165CommentGrowthRun,
  summarizeB165RecommendationRun,
  summarizeBatch165AdminMetrics, type B165Input,
} from './batch165Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B165Input = {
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
  dataExports: 5,
  dataExports30d: 2,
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
  auditTotal: 50, auditOld90: 10, errorsTotal: 80, errorsOld90: 20,
  reportsOld90: 3, sanctionsTotal: 6, sanctionsOld90: 2,
  messagesOld90: 100, mediaTotal: 200, mediaOld90: 50,
  archivedGroups: 1,
  media30d: 25, mediaImages: 160,
  errors24h: 1,
  errors7d: 3,
  draftPosts: 2, scheduledPosts: 1,
  attendanceTotal: 30, attendanceNoShow: 2,
  challengeAnnouncements: 3, groupPinnedPosts: 2,
  messageReplies: 40, profilesPrimaryInterest: 60,
  postFeedback: 5, pinnedPosts: 4, checkinComments: 8,
  groupCategorizedPosts: 20, groupPhotoPosts: 15,
  postHashtags: 90, postMentions: 12,
};

describe('batch165Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchFinal.batch165Tools).sort())
      .toEqual(Object.keys(koBatchFinal.batch165Tools).sort());
  });
  it('shows growth execution readiness with real counts', () => {
    expect(summarizeB165DocsRun(input).membersTotal).toBe(input.membersTotal);
    expect(summarizeB165GrowthRun(input).members30d).toBe(input.members30d);
    expect(summarizeB165InviteGrowthRun(input).referrals30d).toBe(input.referrals30d);
    expect(summarizeB165RevisitRun(input).posts7d).toBe(input.posts7d);
    expect(summarizeB165FirstActivityRun(input).onboardingCompleted).toBe(input.onboardingCompleted);
    expect(summarizeB165FirstMeetupRun(input).meetupsUpcoming).toBe(input.meetupsUpcoming);
    expect(summarizeB165HostGrowthRun(input).meetups30d).toBe(input.meetups30d);
    expect(summarizeB165GroupGrowthRun(input).groupsTotal).toBe(input.groupsTotal);
    expect(summarizeB165ChallengeGrowthRun(input).challenges30d).toBe(input.challenges30d);
    expect(summarizeB165PostGrowthRun(input).posts30d).toBe(input.posts30d);
    expect(summarizeB165CommentGrowthRun(input).comments30d).toBe(input.comments30d);
    expect(summarizeB165RecommendationRun(input).topicsTotal).toBe(input.topicsTotal);
  });
  it('keeps growth execution blocked until actually run', () => {
    expect(summarizeB165DocsRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB165GrowthRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB165InviteGrowthRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB165RevisitRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB165FirstActivityRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB165FirstMeetupRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB165HostGrowthRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB165GroupGrowthRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB165ChallengeGrowthRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB165PostGrowthRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB165CommentGrowthRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB165RecommendationRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB165DocsRun(input).steps.find((s) => s.id === 'sqlApplied')?.done).toBe(true);
  });
  it('keeps unreadable counts null, never fake zero', () => {
    const unreadable = { ...input, membersTotal: null, members30d: null, referrals30d: null };
    expect(summarizeB165DocsRun(unreadable).membersTotal).toBeNull();
    expect(summarizeB165GrowthRun(unreadable).members30d).toBeNull();
    expect(summarizeB165InviteGrowthRun(unreadable).referrals30d).toBeNull();
  });
  it('exposes 24 admin metrics', () => {
    const metrics = summarizeBatch165AdminMetrics(input);
    expect(Object.keys(metrics)).toHaveLength(24);
    expect(metrics.b165DocsRunValue).toBe(input.membersTotal);
  });
});
