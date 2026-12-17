import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB114AccountChecks, summarizeB114Beta,
  summarizeB114DeleteFlow, summarizeB114ErrorAccumulation,
  summarizeB114GateProgress, summarizeB114MasterSql,
  summarizeB114Placeholders, summarizeB114Push,
  summarizeB114RealData, summarizeB114Scheduled,
  summarizeB114SignupFlow, summarizeB114TwoAccount,
  summarizeBatch114AdminMetrics, type B114Input,
} from './batch114Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B114Input = {
  probes: [
    { id: 'profiles', table: 'profiles', readable: true },
    { id: 'client_errors', table: 'client_errors', readable: true },
    { id: 'admin_audit_log', table: 'admin_audit_log', readable: false },
    { id: 'member_sanctions', table: 'member_sanctions', readable: null },
    { id: 'push_subscriptions', table: 'push_subscriptions', readable: true },
    { id: 'notification_preferences', table: 'notification_preferences', readable: true },
    { id: 'reports', table: 'reports', readable: true },
    { id: 'blocks', table: 'blocks', readable: true },
    { id: 'notifications', table: 'notifications', readable: false },
  ],
  errors: [
    { id: 'e1', kind: 'server', message: 'x', route: '/a', appVersion: '1', createdAt: iso(0) },
    { id: 'e2', kind: 'client', message: 'y', route: '/b', appVersion: '1', createdAt: iso(3) },
    { id: 'e3', kind: 'client', message: 'z', route: '/b', appVersion: '1', createdAt: iso(20) },
  ],
  reports: [],
  sanctions: null,
  audit: [],
  blocks: 4,
  pushCount: 2,
  scheduled: [
    { scheduledAt: iso(1), status: 'scheduled' },
    { scheduledAt: iso(-2), status: 'scheduled' },
    { scheduledAt: null, status: 'published' },
  ],
  vapidConfigured: false,
};

describe('batch114Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch114Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch114Tools).sort());
  });

  it('summarizes master SQL readiness honestly', () => {
    const master = summarizeB114MasterSql(input.probes);
    expect(master.masterReady).toBe(3);
    expect(master.masterBlocked).toBe(1);
    expect(master.masterUnknown).toBe(1);
    expect(master.allMasterReady).toBe(false);
  });

  it('detects error accumulation and null stays null', () => {
    const errors = summarizeB114ErrorAccumulation(input.errors, NOW);
    expect(errors?.total).toBe(3);
    expect(errors?.last7d).toBe(2);
    expect(errors?.accumulating).toBe(true);
    expect(summarizeB114ErrorAccumulation(null, NOW)).toBeNull();
  });

  it('counts account checks and beta records from device data', () => {
    const checks = summarizeB114AccountChecks(
      { signupMail: true, loginLogout: true });
    expect(checks.done).toBe(2);
    expect(checks.total).toBe(10);
    const beta = summarizeB114Beta([
      { at: iso(1), pass: true }, { at: iso(0), pass: false },
      { at: 'bad', pass: true },
    ]);
    expect(beta.total).toBe(2);
    expect(beta.passPercent).toBe(50);
  });

  it('counts policy placeholders, unknown page stays null', () => {
    const result = summarizeB114Placeholders([
      { id: 'terms', text: '[출시 전 입력] [출시 전 입력]' },
      { id: 'privacy', text: 'clean' },
      { id: 'communityPolicy', text: null },
    ]);
    expect(result.total).toBe(2);
    expect(result.unknown).toBe(1);
    expect(result.clean).toBe(false);
  });

  it('keeps launch gates honest', () => {
    const gates = summarizeB114GateProgress();
    expect(gates.done).toBeLessThan(gates.total);
    expect(gates.remainingIds.length).toBe(gates.pending + gates.owner);
  });

  it('guides two-account, signup and deletion checks', () => {
    expect(summarizeB114TwoAccount(input.probes).readyTables).toBe(2);
    const signup = summarizeB114SignupFlow(input.probes);
    expect(signup.profilesReadable).toBe(true);
    expect(signup.notificationsReadable).toBe(false);
    const deletion = summarizeB114DeleteFlow(input);
    expect(deletion.auditReadable).toBe(true);
    expect(deletion.auditRows).toBe(0);
  });

  it('summarizes real data, push and scheduled readiness', () => {
    const real = summarizeB114RealData(input);
    expect(real.known).toBe(4);
    expect(real.unknown).toBe(1);
    const push = summarizeB114Push(input);
    expect(push.done).toBe(2);
    expect(push.subscriptions).toBe(2);
    const scheduled = summarizeB114Scheduled(input.scheduled, NOW);
    expect(scheduled?.due).toBe(1);
    expect(scheduled?.upcoming).toBe(1);
    expect(summarizeB114Scheduled(null, NOW)).toBeNull();
  });

  it('admin metrics keep unreadable sources null', () => {
    const metrics = summarizeBatch114AdminMetrics(
      { ...input, errors: null, scheduled: null, pushCount: null }, NOW);
    expect(metrics.b114ErrTotal).toBeNull();
    expect(metrics.b114SchedDue).toBeNull();
    expect(metrics.b114PushSubs).toBeNull();
    expect(metrics.b114MasterReady).toBe(3);
  });
});
