import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  B115_BETA_SCENARIOS, B115_MASTER_CHECKS,
  summarizeB115BetaScenarios, summarizeB115ErrorAlert,
  summarizeB115MasterVerification, summarizeB115PlaceholderLocations,
  summarizeB115PushChecklist, summarizeB115RealAccountSummary,
  summarizeB115Record, summarizeB115ScheduledChecklist,
  summarizeBatch115AdminMetrics, type B115Input,
} from './batch115Tools';

const NOW = new Date('2026-12-18T00:00:00.000Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

const input: B115Input = {
  probes: [
    { id: 'profiles', table: 'profiles', readable: true },
    { id: 'client_errors', table: 'client_errors', readable: true },
    { id: 'admin_audit_log', table: 'admin_audit_log', readable: false },
    { id: 'member_sanctions', table: 'member_sanctions', readable: null },
    { id: 'push_subscriptions', table: 'push_subscriptions', readable: true },
    { id: 'notification_preferences', table: 'notification_preferences', readable: true },
  ],
  errors: [
    { id: 'e1', kind: 'server', message: 'x', route: '/a', appVersion: '1', createdAt: iso(0) },
    { id: 'e2', kind: 'client', message: 'y', route: '/b', appVersion: '1', createdAt: iso(3) },
  ],
  reports: [],
  sanctions: null,
  audit: [],
  blocks: 4,
  pushCount: 2,
  scheduled: [
    { scheduledAt: iso(1), status: 'scheduled' },
    { scheduledAt: iso(-2), status: 'scheduled' },
  ],
  vapidConfigured: false,
  policyDocs: [
    { id: 'terms', text: 'line1\n[출시 전 입력] 사업자\nline3\n[출시 전 입력] 이메일' },
    { id: 'privacy', text: 'clean' },
    { id: 'communityPolicy', text: null },
  ],
};

describe('batch115Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch115Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch115Tools).sort());
  });

  it('locates placeholders by page and line, unknown stays null', () => {
    const places = summarizeB115PlaceholderLocations(input.policyDocs);
    expect(places.rows[0].lines).toEqual([2, 4]);
    expect(places.rows[1].lines).toEqual([]);
    expect(places.rows[2].lines).toBeNull();
    expect(places.total).toBe(2);
    expect(places.clean).toBe(false);
  });

  it('summarizes beta scenarios and real-account records', () => {
    const beta = [{ at: iso(1), pass: true }, { at: iso(0), pass: false }];
    const scenarios = summarizeB115BetaScenarios(beta);
    expect(scenarios.scenarios).toBe(B115_BETA_SCENARIOS.length);
    expect(scenarios.passPercent).toBe(50);
    const summary = summarizeB115RealAccountSummary({
      checks: { signupMail: true }, beta,
      permission: { makeTwo: 'pass', postAsA: 'fail' },
      signup: { signup: 'pass' }, deletion: {},
    });
    expect(summary.accountDone).toBe(1);
    expect(summary.recordPassed).toBe(2);
    expect(summary.recordFailed).toBe(1);
    expect(summary.recordPending).toBeGreaterThan(0);
    expect(summary.allRecorded).toBe(false);
  });

  it('guides master verification with 32 expected checks', () => {
    const master = summarizeB115MasterVerification(input);
    expect(master.expectedChecks).toBe(B115_MASTER_CHECKS);
    expect(master.masterReady).toBe(3);
    expect(master.nextStep).toBe('runMaster');
    expect(master.placeholderTotal).toBe(2);
  });

  it('applies error alert criteria and keeps null honest', () => {
    const calm = summarizeB115ErrorAlert(input.errors, NOW);
    expect(calm?.level).toBe('calm');
    const many = Array.from({ length: 10 }, (_, i) => ({
      id: `e${i}`, kind: 'client', message: 'x', route: '/a',
      appVersion: '1', createdAt: iso(0),
    }));
    expect(summarizeB115ErrorAlert(many, NOW)?.level).toBe('alert');
    expect(summarizeB115ErrorAlert(null, NOW)).toBeNull();
  });

  it('records pass, fail and pending per step', () => {
    const record = summarizeB115Record(
      { a: 'pass', b: 'fail' }, ['a', 'b', 'c']);
    expect(record).toEqual({
      total: 3, passed: 1, failed: 1, pending: 1, percent: 33,
    });
  });

  it('builds push and scheduled checklists without fake done', () => {
    const push = summarizeB115PushChecklist(input);
    expect(push.total).toBe(6);
    expect(push.done).toBe(2);
    const scheduled = summarizeB115ScheduledChecklist(input.scheduled, NOW);
    expect(scheduled?.due).toBe(1);
    expect(scheduled?.done).toBe(1);
    expect(summarizeB115ScheduledChecklist(null, NOW)).toBeNull();
  });

  it('keeps admin metrics count-only with null for unreadable', () => {
    const metrics = summarizeBatch115AdminMetrics(input, NOW);
    expect(metrics.b115MasterReady).toBe(3);
    expect(metrics.b115ErrAlert).toBe(0);
    expect(metrics.b115PushDone).toBe(2);
    expect(metrics.b115SchedDue).toBe(1);
    const unreadable = summarizeBatch115AdminMetrics(
      { ...input, errors: null, scheduled: null, pushCount: null }, NOW);
    expect(unreadable.b115ErrLast24h).toBeNull();
    expect(unreadable.b115SchedDue).toBeNull();
    expect(unreadable.b115PushSubs).toBeNull();
  });
});
