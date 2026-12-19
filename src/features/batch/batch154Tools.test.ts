import { describe, expect, it } from 'vitest';
import { enBatchFinal } from '../../i18n/enBatchFinal';
import { koBatchFinal } from '../../i18n/koBatchFinal';
import {
  summarizeB154MonitoringRun,
  summarizeB154AlertThresholdRun,
  summarizeB154StatusRun,
  summarizeB154UptimeRun,
  summarizeB154LatencyRun,
  summarizeB154ErrorRateRun,
  summarizeB154TrafficRun,
  summarizeB154ConcurrencyRun,
  summarizeB154LoadRun,
  summarizeB154ScaleRun,
  summarizeB154RecoveryTimeRun,
  summarizeB154IncidentRun,
  summarizeBatch154AdminMetrics, type B154Input,
} from './batch154Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B154Input = {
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



describe('batch154Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchFinal.batch154Tools).sort())
      .toEqual(Object.keys(koBatchFinal.batch154Tools).sort());
  });
  it('shows monitoring execution readiness with real counts', () => {
    expect(summarizeB154MonitoringRun(input).errorsTotal).toBe(input.errorsTotal);
    expect(summarizeB154AlertThresholdRun(input).errors24h).toBe(input.errors24h);
    expect(summarizeB154StatusRun(input).supportOpen).toBe(input.supportOpen);
    expect(summarizeB154UptimeRun(input).membersTotal).toBe(input.membersTotal);
    expect(summarizeB154LatencyRun(input).messages30d).toBe(input.messages30d);
    expect(summarizeB154ErrorRateRun(input).errors7d).toBe(input.errors7d);
    expect(summarizeB154TrafficRun(input).posts30d).toBe(input.posts30d);
    expect(summarizeB154ConcurrencyRun(input).members7d).toBe(input.members7d);
    expect(summarizeB154LoadRun(input).messagesTotal).toBe(input.messagesTotal);
    expect(summarizeB154ScaleRun(input).membersTotal).toBe(input.membersTotal);
    expect(summarizeB154RecoveryTimeRun(input).supportOpen).toBe(input.supportOpen);
    expect(summarizeB154IncidentRun(input).reports30d).toBe(input.reports30d);
  });
  it('keeps monitoring execution blocked until actually done', () => {
    expect(summarizeB154MonitoringRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB154AlertThresholdRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB154StatusRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB154UptimeRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB154LatencyRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB154ErrorRateRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB154TrafficRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB154ConcurrencyRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB154LoadRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB154ScaleRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB154RecoveryTimeRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB154IncidentRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
  });
  it('keeps unreadable counts null, never fake zero', () => {
    const empty = { ...input, errorsTotal: null, membersTotal: null };
    expect(summarizeB154MonitoringRun(empty).errorsTotal).toBeNull();
    expect(summarizeB154UptimeRun(empty).membersTotal).toBeNull();
    expect(summarizeBatch154AdminMetrics(empty).b154MonitoringRunValue).toBeNull();
  });
  it('exposes 24 admin metrics', () => {
    expect(Object.keys(summarizeBatch154AdminMetrics(input))).toHaveLength(24);
  });
});
