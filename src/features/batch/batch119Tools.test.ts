import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB119Accessibility, summarizeB119AnalyticsDict,
  summarizeB119Experiments, summarizeB119FeatureFlags,
  summarizeB119FinalVerdict, summarizeB119Handover,
  summarizeB119Performance, summarizeB119PrivacyImpact,
  summarizeB119ReleaseNotes, summarizeB119Rollback,
  summarizeB119Security, summarizeB119VersionMgmt,
  summarizeBatch119AdminMetrics, type B119Input,
} from './batch119Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B119Input = {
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
    { id: 'e2', kind: 'client', message: 'y', route: '/', appVersion: 'v1', createdAt: iso(5) },
    { id: 'e3', kind: 'client', message: 'z', route: '/', appVersion: 'v2', createdAt: iso(6) },
  ],
  reports: [
    { id: 'r1', targetType: 'post', targetId: 'p1', reason: 'spam', status: 'pending', createdAt: iso(1) },
  ],
  sanctions: [
    { id: 's1', userId: 'u1', reason: 'x', createdAt: iso(2), suspendedUntil: null, revokedAt: null },
  ],
  audit: [
    { id: 'a1', adminId: 'adm1', action: 'report.status', targetType: 'report', targetId: 'r1', createdAt: iso(1) },
  ],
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
  membersTotal: 100,
  postsTotal: 250,
  comments30d: 40,
  likes30d: 90,
};

describe('batch119Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch119Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch119Tools).sort());
  });

  it('handover signals readable, owner steps stay open', () => {
    const handover = summarizeB119Handover(input, NOW);
    expect(handover.done).toBe(2);
    expect(handover.auditRows).toBe(1);
    expect(summarizeB119Handover({ ...input, audit: null }, NOW).done)
      .toBe(1);
  });

  it('release notes versions from real rows, null stays null', () => {
    const notes = summarizeB119ReleaseNotes(input);
    expect(notes.versions).toBe(2);
    expect(notes.latestVersion).toBe('v2');
    expect(summarizeB119ReleaseNotes({ ...input, errors: null }).versions)
      .toBeNull();
    expect(summarizeB119ReleaseNotes({ ...input, errors: [] }).versions)
      .toBe(0);
  });

  it('version management flags multiple versions', () => {
    expect(summarizeB119VersionMgmt(input).done).toBe(1);
    const single = summarizeB119VersionMgmt(
      { ...input, errors: input.errors?.slice(0, 1) ?? null });
    expect(single.done).toBe(2);
  });

  it('rollback and flags stay honest about owner work', () => {
    const rollback = summarizeB119Rollback(input, NOW);
    expect(rollback.masterReady).toBe(3);
    expect(rollback.done).toBe(1);
    const flags = summarizeB119FeatureFlags(input);
    expect(flags.done).toBe(1);
    expect(flags.readable).toBeGreaterThan(0);
  });

  it('experiments volume and analytics dictionary counts', () => {
    expect(summarizeB119Experiments(input).volume30d).toBe(48);
    expect(summarizeB119Experiments(
      { ...input, members30d: null }).volume30d).toBeNull();
    const dict = summarizeB119AnalyticsDict(input);
    expect(dict.done).toBe(2);
    expect(dict.knownCounts).toBe(4);
    expect(summarizeB119AnalyticsDict(
      { ...input, likes30d: null }).knownCounts).toBe(3);
  });

  it('privacy impact placeholders and export null', () => {
    const privacy = summarizeB119PrivacyImpact(input);
    expect(privacy.placeholders).toBe(1);
    expect(privacy.unknownPages).toBe(1);
    expect(privacy.exports).toBeNull();
    expect(privacy.done).toBe(0);
  });

  it('accessibility and performance built steps only', () => {
    expect(summarizeB119Accessibility(input).done).toBe(2);
    expect(summarizeB119Performance(input).done).toBe(2);
    expect(summarizeB119Performance(input).postsTotal).toBe(250);
  });

  it('security counts readable, two-account walk open', () => {
    const security = summarizeB119Security(input);
    expect(security.done).toBe(3);
    expect(security.sanctions).toBe(1);
    expect(summarizeB119Security(
      { ...input, sanctions: null }).sanctions).toBeNull();
  });

  it('final verdict never ready while gates are open', () => {
    const verdict = summarizeB119FinalVerdict(input, NOW);
    expect(verdict.ready).toBe(false);
    expect(verdict.gatesRemaining).toBeGreaterThan(0);
    expect(verdict.done).toBeLessThan(verdict.total);
  });

  it('admin metrics keep unreadable sources null', () => {
    const metrics = summarizeBatch119AdminMetrics(input, NOW);
    expect(metrics.b119MembersTotal).toBe(100);
    expect(metrics.b119Versions).toBe(2);
    expect(metrics.b119VerdictDone).toBeLessThan(5);
    const empty = summarizeBatch119AdminMetrics(
      { ...input, errors: null, membersTotal: null, audit: null }, NOW);
    expect(empty.b119Versions).toBeNull();
    expect(empty.b119MembersTotal).toBeNull();
    expect(empty.b119AuditRows).toBeNull();
  });
});
