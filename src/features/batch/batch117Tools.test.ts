import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB117Daily, summarizeB117DataExport,
  summarizeB117FirstMeetup, summarizeB117FirstWeek,
  summarizeB117Incident, summarizeB117InviteConversion,
  summarizeB117Moderation, summarizeB117Onboarding,
  summarizeB117PrivacyRequests, summarizeB117Return,
  summarizeB117Spam, summarizeB117Weekly,
  summarizeBatch117AdminMetrics, type B117Input,
} from './batch117Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B117Input = {
  probes: [
    { id: 'profiles', table: 'profiles', readable: true },
    { id: 'client_errors', table: 'client_errors', readable: true },
    { id: 'admin_audit_log', table: 'admin_audit_log', readable: false },
    { id: 'member_sanctions', table: 'member_sanctions', readable: null },
    { id: 'push_subscriptions', table: 'push_subscriptions', readable: true },
    { id: 'notification_preferences', table: 'notification_preferences', readable: true },
  ],
  errors: [],
  reports: [
    { id: 'r1', targetType: 'post', targetId: 'p1', reason: 'spam', status: 'pending', createdAt: iso(1) },
    { id: 'r2', targetType: 'post', targetId: 'p2', reason: 'spam', status: 'resolved', createdAt: iso(9) },
  ],
  sanctions: [
    { id: 's1', userId: 'u1', reason: 'x', createdAt: iso(2), suspendedUntil: null, revokedAt: null },
    { id: 's2', userId: 'u1', reason: 'x', createdAt: iso(20), suspendedUntil: iso(10), revokedAt: null },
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
  seedMeetups: null,
  supportOpen: 0,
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
};

describe('batch117Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch117Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch117Tools).sort());
  });

  it('daily check is calm only with no alert, breach or open support', () => {
    const daily = summarizeB117Daily(input, NOW);
    expect(daily.errors24h).toBe(0);
    expect(daily.pendingReports).toBe(1);
    expect(daily.calm).toBe(true);
    expect(summarizeB117Daily({ ...input, supportOpen: 2 }, NOW).calm)
      .toBe(false);
    expect(summarizeB117Daily({ ...input, errors: null }, NOW).level)
      .toBeNull();
  });

  it('weekly activity sums real counts, null stays null', () => {
    expect(summarizeB117Weekly(input).activity7d).toBe(12);
    expect(summarizeB117Weekly({ ...input, posts7d: null }).activity7d)
      .toBeNull();
  });

  it('incident guide shows alert level, owner steps stay open', () => {
    const incident = summarizeB117Incident(input, NOW);
    expect(incident.level).toBe('calm');
    expect(incident.done).toBe(1);
  });

  it('data export stays null before the master SQL', () => {
    const exportsPanel = summarizeB117DataExport(input);
    expect(exportsPanel.exports).toBeNull();
    expect(exportsPanel.done).toBe(0);
    expect(summarizeB117DataExport({ ...input, dataExports: 2 }).done)
      .toBe(2);
  });

  it('privacy, moderation and spam use real counts only', () => {
    expect(summarizeB117PrivacyRequests(input).open).toBe(0);
    expect(summarizeB117PrivacyRequests(input).done).toBe(1);
    const moderation = summarizeB117Moderation(input, NOW);
    expect(moderation.pending).toBe(1);
    expect(moderation.handled).toBe(1);
    const spam = summarizeB117Spam(input, NOW);
    expect(spam.blocks).toBe(4);
    expect(spam.repeatSanctioned).toBe(1);
    expect(spam.done).toBe(3);
  });

  it('onboarding completion compares completed with skipped', () => {
    const onboarding = summarizeB117Onboarding(input);
    expect(onboarding.decided).toBe(15);
    expect(onboarding.completionPercent).toBe(80);
    expect(summarizeB117Onboarding(
      { ...input, onboardingCompleted: null }).completionPercent).toBeNull();
  });

  it('first meetup, return and invite signals stay honest', () => {
    expect(summarizeB117FirstMeetup(input).goingPerMeetup).toBe(2.5);
    expect(summarizeB117FirstMeetup(
      { ...input, meetupsUpcoming: 0 }).goingPerMeetup).toBeNull();
    expect(summarizeB117Return(input).postWeekShare).toBe(25);
    expect(summarizeB117InviteConversion(input).inviteSharePercent).toBe(30);
    expect(summarizeB117InviteConversion(
      { ...input, referrals30d: 50 }).inviteSharePercent).toBe(100);
  });

  it('first week derives from launch state and daily signals', () => {
    const firstWeek = summarizeB117FirstWeek(input, NOW);
    expect(firstWeek.errors24h).toBe(0);
    expect(firstWeek.done).toBe(1);
  });

  it('admin metrics keep unreadable sources null', () => {
    const metrics = summarizeBatch117AdminMetrics(input, NOW);
    expect(metrics.b117Members7d).toBe(5);
    expect(metrics.b117Exports).toBeNull();
    expect(metrics.b117OnboardPercent).toBe(80);
    const empty = summarizeBatch117AdminMetrics(
      { ...input, errors: null, reports: null, members7d: null }, NOW);
    expect(empty.b117Errors24h).toBeNull();
    expect(empty.b117PendingReports).toBeNull();
    expect(empty.b117Members7d).toBeNull();
  });
});
