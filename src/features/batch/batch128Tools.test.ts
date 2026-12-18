import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB128AccessLog, summarizeB128AccountLock,
  summarizeB128AnomalyLogin, summarizeB128PasswordPolicy,
  summarizeB128PermAudit, summarizeB128SecAudit,
  summarizeB128SecIncident, summarizeB128SecretKey,
  summarizeB128Session, summarizeB128Token,
  summarizeBatch128AdminMetrics, type B128Input,
} from './batch128Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B128Input = {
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
  auditTotal: 50, auditOld90: 10, errorsTotal: 80, errorsOld90: 20,
  reportsOld90: 3, sanctionsTotal: 6, sanctionsOld90: 2,
  messagesOld90: 100, mediaTotal: 200, mediaOld90: 50,
  archivedGroups: 1,
  media30d: 25, mediaImages: 160,
  errors24h: 1,
  errors7d: 3,
};

describe('batch128Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch128Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch128Tools).sort());
  });
  it('summarizes security audit and permission counts', () => {
    expect(summarizeB128SecAudit(input).auditTotal).toBe(50);
    expect(summarizeB128PermAudit(input).reportsTotal).toBe(15);
    expect(summarizeB128SecretKey(input).readableTables).toBe(4);
  });
  it('keeps unreadable counts null, never fake zero', () => {
    const blind = { ...input, auditTotal: null, audit30d: null, errors24h: null };
    expect(summarizeB128SecAudit(blind).auditTotal).toBeNull();
    expect(summarizeB128AccessLog(blind).audit30d).toBeNull();
    expect(summarizeBatch128AdminMetrics(blind).b128AnomalyLoginValue).toBeNull();
  });
  it('does not claim owner decisions are done', () => {
    for (const panel of [
      summarizeB128Token(input), summarizeB128Session(input),
      summarizeB128PasswordPolicy(input), summarizeB128AccountLock(input),
      summarizeB128AnomalyLogin(input), summarizeB128SecIncident(input),
    ]) {
      expect(panel.done).toBeLessThan(panel.total);
    }
  });
  it('reports count-only admin metrics without secrets', () => {
    const metrics = summarizeBatch128AdminMetrics(input);
    expect(metrics.b128SecAuditValue).toBe(50);
    expect(Object.keys(metrics)).toHaveLength(20);
    expect(JSON.stringify(metrics)).not.toContain('password');
  });
});
