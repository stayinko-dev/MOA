import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB126Bandwidth, summarizeB126Bundle, summarizeB126Cache,
  summarizeB126Capacity, summarizeB126Cdn, summarizeB126Cost,
  summarizeB126ImageOpt, summarizeB126Limits, summarizeB126Plan,
  summarizeB126Quota, summarizeB126RateLimit, summarizeB126Storage,
  summarizeBatch126AdminMetrics, type B126Input,
} from './batch126Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B126Input = {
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
};

describe('batch126Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch126Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch126Tools).sort());
  });
  it('capacity sums rows, null stays null', () => {
    expect(summarizeB126Capacity(input).rowsTotal).toBe(1850);
    expect(summarizeB126Capacity(
      { ...input, postsTotal: null }).rowsTotal).toBeNull();
    expect(summarizeB126Capacity(input).done).toBe(1);
  });
  it('storage and bandwidth read media counts only', () => {
    expect(summarizeB126Storage(input).mediaTotal).toBe(200);
    expect(summarizeB126Bandwidth(input).media30d).toBe(25);
    expect(summarizeB126Bandwidth(
      { ...input, media30d: null }).done).toBe(0);
  });
  it('cost and plan claim no bill or upgrade', () => {
    expect(summarizeB126Cost(input).readableTables).toBe(4);
    expect(summarizeB126Cost(input).done).toBe(1);
    expect(summarizeB126Plan(input).membersTotal).toBe(100);
    expect(summarizeB126Plan(input).done).toBe(1);
  });
  it('limits and quota read recent counts', () => {
    expect(summarizeB126Limits(input).posts30d).toBe(28);
    expect(summarizeB126Quota(input).pushCount).toBe(2);
  });
  it('rate limit, cache, cdn, image and bundle steps', () => {
    expect(summarizeB126RateLimit(input).done).toBe(2);
    expect(summarizeB126Cache(input).done).toBe(2);
    expect(summarizeB126Cdn(input).mediaImages).toBe(160);
    expect(summarizeB126Cdn(input).done).toBe(1);
    expect(summarizeB126ImageOpt(input).done).toBe(2);
    expect(summarizeB126Bundle(input).probeTotal).toBe(6);
    expect(summarizeB126Bundle(input).done).toBe(2);
  });
  it('admin metrics keep null', () => {
    const metrics = summarizeBatch126AdminMetrics(
      { ...input, media30d: null });
    expect(metrics.b126BandwidthValue).toBeNull();
    expect(metrics.b126StorageValue).toBe(200);
    expect(metrics.b126CapacityValue).toBe(1850);
  });
});
