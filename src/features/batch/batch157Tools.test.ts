import { describe, expect, it } from 'vitest';
import { enBatchFinal } from '../../i18n/enBatchFinal';
import { koBatchFinal } from '../../i18n/koBatchFinal';
import {
  summarizeB157VerifyOrderRun,
  summarizeB157Essential13Run,
  summarizeB157SignupRun,
  summarizeB157MailRun,
  summarizeB157OnboardingRun,
  summarizeB157PostRun,
  summarizeB157MeetupRun,
  summarizeB157MessageRun,
  summarizeB157ReportRun,
  summarizeB157BlockRun,
  summarizeB157LogoutRun,
  summarizeB157DeleteRun,
  summarizeBatch157AdminMetrics, type B157Input,
} from './batch157Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B157Input = {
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





describe('batch157Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchFinal.batch157Tools).sort())
      .toEqual(Object.keys(koBatchFinal.batch157Tools).sort());
  });
  it('shows verification execution readiness with real counts', () => {
    expect(summarizeB157VerifyOrderRun(input).membersTotal).toBe(input.membersTotal);
    expect(summarizeB157Essential13Run(input).membersTotal).toBe(input.membersTotal);
    expect(summarizeB157SignupRun(input).members30d).toBe(input.members30d);
    expect(summarizeB157MailRun(input).onboardingCompleted).toBe(input.onboardingCompleted);
    expect(summarizeB157OnboardingRun(input).onboardingCompleted).toBe(input.onboardingCompleted);
    expect(summarizeB157PostRun(input).postsTotal).toBe(input.postsTotal);
    expect(summarizeB157MeetupRun(input).meetupsUpcoming).toBe(input.meetupsUpcoming);
    expect(summarizeB157MessageRun(input).messagesTotal).toBe(input.messagesTotal);
    expect(summarizeB157ReportRun(input).reportsTotal).toBe(input.reportsTotal);
    expect(summarizeB157BlockRun(input).blocks).toBe(input.blocks);
    expect(summarizeB157LogoutRun(input).members7d).toBe(input.members7d);
    expect(summarizeB157DeleteRun(input).dataExports).toBe(input.dataExports);
  });
  it('keeps verification blocked until actually run', () => {
    expect(summarizeB157VerifyOrderRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB157Essential13Run(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB157SignupRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB157MailRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB157OnboardingRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB157PostRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB157MeetupRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB157MessageRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB157ReportRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB157BlockRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB157LogoutRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
    expect(summarizeB157DeleteRun(input).steps.find((s) => s.id === 'decisionPending')?.done).toBe(false);
  });
  it('keeps unreadable counts null, never fake zero', () => {
    const empty = { ...input, membersTotal: null, members30d: null };
    expect(summarizeB157VerifyOrderRun(empty).membersTotal).toBeNull();
    expect(summarizeB157SignupRun(empty).members30d).toBeNull();
    expect(summarizeBatch157AdminMetrics(empty).b157VerifyOrderRunValue).toBeNull();
  });
  it('exposes 24 admin metrics', () => {
    expect(Object.keys(summarizeBatch157AdminMetrics(input))).toHaveLength(24);
  });
});
