import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB118BetaFeedback, summarizeB118CategoryFocus,
  summarizeB118CommunityRules, summarizeB118Handbook,
  summarizeB118HostRecruit, summarizeB118IncidentNotice,
  summarizeB118LaunchComms, summarizeB118RegionFocus,
  summarizeB118SafetyGuide, summarizeB118SeedQuality,
  summarizeBatch118AdminMetrics, type B118Input,
} from './batch118Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B118Input = {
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
  groupsTotal: 10,
  meetups30d: 8,
  challengesTotal: 20,
  challenges30d: 5,
  support30d: 2,
};

describe('batch118Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch118Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch118Tools).sort());
  });

  it('handbook signals readable, owner writing stays open', () => {
    const handbook = summarizeB118Handbook(input, NOW);
    expect(handbook.done).toBe(2);
    expect(handbook.calm).toBe(true);
    expect(summarizeB118Handbook({ ...input, errors: null }, NOW).done)
      .toBe(1);
  });

  it('incident notice needed only above calm, null stays null', () => {
    expect(summarizeB118IncidentNotice(input, NOW).needsNotice).toBe(false);
    expect(summarizeB118IncidentNotice(
      { ...input, errors: null }, NOW).needsNotice).toBeNull();
  });

  it('beta feedback open share from real counts', () => {
    const feedback = summarizeB118BetaFeedback(
      { ...input, supportOpen: 1 });
    expect(feedback.openSharePercent).toBe(25);
    expect(feedback.support30d).toBe(2);
    expect(summarizeB118BetaFeedback(
      { ...input, supportTotal: null }).openSharePercent).toBeNull();
  });

  it('seed quality share caps and null stays null', () => {
    const seed = summarizeB118SeedQuality({ ...input, seedMeetups: 3 });
    expect(seed.seedTotal).toBe(5);
    expect(seed.seedSharePercent).toBe(20);
    expect(summarizeB118SeedQuality(input).seedTotal).toBeNull();
  });

  it('region and category focus use supply counts only', () => {
    expect(summarizeB118RegionFocus(input).groupsTotal).toBe(10);
    expect(summarizeB118RegionFocus(input).done).toBe(2);
    expect(summarizeB118CategoryFocus(input).recentSharePercent).toBe(25);
    expect(summarizeB118CategoryFocus(
      { ...input, challengesTotal: 0 }).recentSharePercent).toBeNull();
  });

  it('host recruiting demand signals, owner steps open', () => {
    const host = summarizeB118HostRecruit(input);
    expect(host.meetups30d).toBe(8);
    expect(host.done).toBe(2);
  });

  it('community rules placeholders from published pages', () => {
    const rules = summarizeB118CommunityRules(input);
    expect(rules.placeholders).toBe(1);
    expect(rules.unknownPages).toBe(1);
    expect(rules.done).toBe(0);
  });

  it('safety guide and launch comms stay honest', () => {
    const safety = summarizeB118SafetyGuide(input, NOW);
    expect(safety.blocks).toBe(4);
    expect(safety.done).toBe(3);
    const comms = summarizeB118LaunchComms(input);
    expect(comms.gatesRemaining).toBeGreaterThan(0);
    expect(comms.done).toBe(1);
  });

  it('admin metrics keep unreadable sources null', () => {
    const metrics = summarizeBatch118AdminMetrics(input, NOW);
    expect(metrics.b118GroupsTotal).toBe(10);
    expect(metrics.b118SeedTotal).toBeNull();
    expect(metrics.b118NeedsNotice).toBe(0);
    const empty = summarizeBatch118AdminMetrics(
      { ...input, errors: null, groupsTotal: null }, NOW);
    expect(empty.b118NeedsNotice).toBeNull();
    expect(empty.b118GroupsTotal).toBeNull();
  });
});
