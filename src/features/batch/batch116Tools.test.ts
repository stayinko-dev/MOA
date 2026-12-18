import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB116Admin2fa, summarizeB116Backup, summarizeB116BetaInvite,
  summarizeB116Captcha, summarizeB116Domain, summarizeB116LaunchDay,
  summarizeB116Native, summarizeB116ReportSla,
  summarizeB116SanctionPolicy, summarizeB116Seed, summarizeB116Store,
  summarizeB116Support, summarizeBatch116AdminMetrics, type B116Input,
} from './batch116Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B116Input = {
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
    { id: 'r1', targetType: 'post', targetId: 'p1', reason: 'spam', status: 'pending', createdAt: iso(5) },
    { id: 'r2', targetType: 'post', targetId: 'p2', reason: 'spam', status: 'reviewing', createdAt: iso(1) },
    { id: 'r3', targetType: 'post', targetId: 'p3', reason: 'spam', status: 'resolved', createdAt: iso(9) },
  ],
  sanctions: [
    { id: 's1', userId: 'u1', reason: 'x', createdAt: iso(2), suspendedUntil: null, revokedAt: null },
    { id: 's2', userId: 'u1', reason: 'x', createdAt: iso(20), suspendedUntil: iso(10), revokedAt: null },
    { id: 's3', userId: 'u2', reason: 'x', createdAt: iso(3), suspendedUntil: null, revokedAt: iso(1) },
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
  supportOpen: 1,
  supportTotal: 4,
};

describe('batch116Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch116Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch116Tools).sort());
  });

  it('beta invite uses real referrals, owner steps stay open', () => {
    const invite = summarizeB116BetaInvite(input);
    expect(invite.referrals).toBe(3);
    expect(invite.done).toBe(2);
    expect(summarizeB116BetaInvite({ ...input, referrals: null }).done).toBe(0);
  });

  it('seed total stays null when a source is unreadable', () => {
    const seed = summarizeB116Seed(input);
    expect(seed.seedGroups).toBe(2);
    expect(seed.seedTotal).toBeNull();
  });

  it('support counts are real, decisions stay open', () => {
    const support = summarizeB116Support(input);
    expect(support.open).toBe(1);
    expect(support.done).toBe(1);
  });

  it('report SLA counts breached pending only', () => {
    const sla = summarizeB116ReportSla(input.reports, NOW);
    expect(sla?.pending).toBe(2);
    expect(sla?.breached).toBe(1);
    expect(sla?.oldestDays).toBe(5);
    expect(summarizeB116ReportSla(null, NOW)).toBeNull();
  });

  it('sanction policy counts active and repeat, null stays null', () => {
    const sanction = summarizeB116SanctionPolicy(input.sanctions, NOW);
    expect(sanction.active).toBe(1);
    expect(sanction.repeat).toBe(1);
    expect(summarizeB116SanctionPolicy(null, NOW).active).toBeNull();
  });

  it('backup, 2FA, captcha, domain, native, store stay honest', () => {
    expect(summarizeB116Backup(input).readable).toBe(4);
    expect(summarizeB116Backup(input).done).toBe(1);
    expect(summarizeB116Admin2fa().done).toBe(0);
    expect(summarizeB116Captcha().done).toBe(0);
    expect(summarizeB116Domain().done).toBe(1);
    expect(summarizeB116Native().done).toBe(1);
    expect(summarizeB116Store().done).toBe(0);
  });

  it('launch day derives from gates, master and placeholders', () => {
    const launch = summarizeB116LaunchDay(input);
    expect(launch.masterReady).toBe(3);
    expect(launch.placeholders).toBe(1);
    expect(launch.done).toBe(0);
  });

  it('admin metrics keep unreadable sources null', () => {
    const metrics = summarizeBatch116AdminMetrics(input, NOW);
    expect(metrics.b116Referrals).toBe(3);
    expect(metrics.b116SeedTotal).toBeNull();
    expect(metrics.b116SlaBreached).toBe(1);
    const empty = summarizeBatch116AdminMetrics(
      { ...input, reports: null, sanctions: null, referrals: null }, NOW);
    expect(empty.b116SlaPending).toBeNull();
    expect(empty.b116SanctionActive).toBeNull();
    expect(empty.b116Referrals).toBeNull();
  });
});
