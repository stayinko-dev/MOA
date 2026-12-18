import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB125Archive, summarizeB125Audit, summarizeB125Backup,
  summarizeB125Deletion, summarizeB125Errors, summarizeB125Logs,
  summarizeB125Media, summarizeB125Messages, summarizeB125Reports,
  summarizeB125Restore, summarizeB125Retention, summarizeB125Sanctions,
  summarizeBatch125AdminMetrics, type B125Input,
} from './batch125Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B125Input = {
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
};

describe('batch125Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch125Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch125Tools).sort());
  });
  it('retention sums old rows, null stays null', () => {
    expect(summarizeB125Retention(input).oldRows).toBe(620);
    expect(summarizeB125Retention(
      { ...input, postsOld90: null }).oldRows).toBeNull();
    expect(summarizeB125Retention(input).done).toBe(1);
  });
  it('deletion and archive read real counts', () => {
    expect(summarizeB125Deletion(
      { ...input, dataExports: 2 }).done).toBe(2);
    expect(summarizeB125Archive(input).oldShare).toBe(10);
  });
  it('backup and restore claim no backup or drill', () => {
    expect(summarizeB125Backup(input).readableTables).toBe(4);
    expect(summarizeB125Backup(input).done).toBe(1);
    expect(summarizeB125Restore(input).probeTotal).toBe(6);
    expect(summarizeB125Restore(input).done).toBe(1);
  });
  it('per-table retention shares old rows', () => {
    expect(summarizeB125Audit(input).oldShare).toBe(20);
    expect(summarizeB125Errors(input).oldShare).toBe(25);
    expect(summarizeB125Reports(input).oldShare).toBe(20);
    expect(summarizeB125Sanctions(input).sanctionsOld90).toBe(2);
    expect(summarizeB125Messages(input).oldShare).toBe(20);
    expect(summarizeB125Media(input).oldShare).toBe(25);
  });
  it('logs sum audit and errors, metrics keep null', () => {
    expect(summarizeB125Logs(input).oldLogs).toBe(30);
    expect(summarizeB125Logs(input).logsTotal).toBe(130);
    const metrics = summarizeBatch125AdminMetrics(
      { ...input, auditOld90: null });
    expect(metrics.b125AuditValue).toBeNull();
    expect(metrics.b125LogsValue).toBeNull();
    expect(metrics.b125MediaValue).toBe(50);
  });
});
