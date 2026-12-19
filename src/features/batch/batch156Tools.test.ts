import { describe, expect, it } from 'vitest';
import { enBatchFinal } from '../../i18n/enBatchFinal';
import { koBatchFinal } from '../../i18n/koBatchFinal';
import {
  summarizeB156HostToolRun,
  summarizeB156ChallengeToolRun,
  summarizeB156GroupToolRun,
  summarizeB156MessageToolRun,
  summarizeB156NotificationToolRun,
  summarizeB156ProfileToolRun,
  summarizeB156FeedToolRun,
  summarizeB156ChallengeDetailToolRun,
  summarizeB156GroupDetailToolRun,
  summarizeB156MyToolRun,
  summarizeB156ComposeToolRun,
  summarizeB156TrustSafetyToolRun,
  summarizeBatch156AdminMetrics, type B156Input,
} from './batch156Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B156Input = {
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




describe('batch156Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchFinal.batch156Tools).sort())
      .toEqual(Object.keys(koBatchFinal.batch156Tools).sort());
  });
  it('shows tool execution readiness with real counts', () => {
    expect(summarizeB156HostToolRun(input).meetupsUpcoming).toBe(input.meetupsUpcoming);
    expect(summarizeB156ChallengeToolRun(input).challengesTotal).toBe(input.challengesTotal);
    expect(summarizeB156GroupToolRun(input).groupsTotal).toBe(input.groupsTotal);
    expect(summarizeB156MessageToolRun(input).messagesTotal).toBe(input.messagesTotal);
    expect(summarizeB156NotificationToolRun(input).notificationsTotal).toBe(input.notificationsTotal);
    expect(summarizeB156ProfileToolRun(input).profilesWithAvatar).toBe(input.profilesWithAvatar);
    expect(summarizeB156FeedToolRun(input).postsTotal).toBe(input.postsTotal);
    expect(summarizeB156ChallengeDetailToolRun(input).checkinComments).toBe(input.checkinComments);
    expect(summarizeB156GroupDetailToolRun(input).groupCategorizedPosts).toBe(input.groupCategorizedPosts);
    expect(summarizeB156MyToolRun(input).savesTotal).toBe(input.savesTotal);
    expect(summarizeB156ComposeToolRun(input).draftPosts).toBe(input.draftPosts);
    expect(summarizeB156TrustSafetyToolRun(input).reportsTotal).toBe(input.reportsTotal);
  });
  it('keeps tool execution blocked until actually run', () => {
    expect(summarizeB156HostToolRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB156ChallengeToolRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB156GroupToolRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB156MessageToolRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB156NotificationToolRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB156ProfileToolRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB156FeedToolRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB156ChallengeDetailToolRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB156GroupDetailToolRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB156MyToolRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB156ComposeToolRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB156TrustSafetyToolRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
  });
  it('keeps unreadable counts null, never fake zero', () => {
    const empty = { ...input, meetupsUpcoming: null, challengesTotal: null };
    expect(summarizeB156HostToolRun(empty).meetupsUpcoming).toBeNull();
    expect(summarizeB156ChallengeToolRun(empty).challengesTotal).toBeNull();
    expect(summarizeBatch156AdminMetrics(empty).b156HostToolRunValue).toBeNull();
  });
  it('exposes 24 admin metrics', () => {
    expect(Object.keys(summarizeBatch156AdminMetrics(input))).toHaveLength(24);
  });
});
