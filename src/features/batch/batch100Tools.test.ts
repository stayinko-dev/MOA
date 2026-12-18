import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import { LAUNCH_GATES, summarizeLaunchReadiness } from './batch21Tools';
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import {
  buildB100AuditCsv, dailyBuckets, summarizeB100AuditExport,
  summarizeB100ErrorTrend, summarizeB100ReportTrend,
  summarizeB100SanctionExpiry, summarizeBatch100AdminMetrics,
} from './batch100Tools';

const NOW = new Date('2026-12-17T12:00:00Z');
const ago = (days: number) => new Date(
  NOW.getTime() - days * 86_400_000).toISOString();

const errors: B99ErrorRow[] = [
  { id: '1', kind: 'error', message: 'boom', route: '/feed', appVersion: '1', createdAt: ago(0.5) },
  { id: '2', kind: 'server', message: 'db', route: '/api', appVersion: '1', createdAt: ago(3) },
  { id: '3', kind: 'error', message: 'boom', route: '/feed', appVersion: '1', createdAt: ago(20) },
  { id: '4', kind: 'error', message: 'future', route: '/x', appVersion: '1', createdAt: ago(-1) },
];
const reports: B99ReportRow[] = [
  { id: '1', targetType: 'post', targetId: 'p1', reason: 'spam', status: 'open', createdAt: ago(1) },
  { id: '2', targetType: 'post', targetId: 'p1', reason: 'spam', status: 'reviewing', createdAt: ago(2) },
  { id: '3', targetType: 'profile', targetId: 'u9', reason: 'abuse', status: 'resolved', createdAt: ago(5) },
  { id: '4', targetType: 'post', targetId: 'p2', reason: 'spam', status: 'open', createdAt: ago(21) },
];
const sanctions: B99SanctionRow[] = [
  { id: '1', userId: 'u1', reason: 'spam', createdAt: ago(10), suspendedUntil: ago(-0.5), revokedAt: null },
  { id: '2', userId: 'u2', reason: 'abuse', createdAt: ago(10), suspendedUntil: ago(-5), revokedAt: null },
  { id: '3', userId: 'u3', reason: 'spam', createdAt: ago(40), suspendedUntil: ago(2), revokedAt: null },
  { id: '4', userId: 'u4', reason: 'spam', createdAt: ago(40), suspendedUntil: null, revokedAt: null },
  { id: '5', userId: 'u5', reason: 'spam', createdAt: ago(40), suspendedUntil: ago(-3), revokedAt: ago(1) },
];
const audit: B99AuditRow[] = [
  { id: '1', adminId: 'a1', action: 'member.suspend', targetType: 'profile', targetId: 'u1', createdAt: ago(1) },
  { id: '2', adminId: 'a2', action: '=cmd', targetType: 'post', targetId: 'p"1', createdAt: ago(40) },
];

describe('batch100 launch/admin trend tools', () => {
  it('keeps EN/KO batch100 keys in parity', () => {
    expect(Object.keys(ko.batch100Tools).sort())
      .toEqual(Object.keys(en.batch100Tools).sort());
  });

  it('keeps launch gates honest at PR #207 refresh', () => {
    const byId = new Map(LAUNCH_GATES.map((g) => [g.id, g.state]));
    expect(byId.get('adminDashboard')).toBe('done');
    expect(byId.get('masterSql')).toBe('pending');
    expect(byId.get('realAccountE2e')).toBe('pending');
    expect(byId.get('payment')).toBe('owner');
    expect(byId.get('socialLogin')).toBe('owner');
    expect(en.batch21Tools.body).toContain('PR #207');
    expect(ko.batch21Tools.body).toContain('PR #207');
    expect(summarizeLaunchReadiness().done).toBeLessThan(
      summarizeLaunchReadiness().total);
  });

  it('buckets daily counts oldest first and ignores future rows', () => {
    const daily = dailyBuckets([ago(0.5), ago(0.6), ago(13.5), ago(-1)], 14, NOW);
    expect(daily).toHaveLength(14);
    expect(daily[0]).toEqual({ daysAgo: 13, count: 1 });
    expect(daily[13]).toEqual({ daysAgo: 0, count: 2 });
  });

  it('summarizes error trend vs prior period by kind', () => {
    const summary = summarizeB100ErrorTrend(errors, NOW)!;
    expect(summary.last14).toBe(2);
    expect(summary.prior14).toBe(1);
    expect(summary.direction).toBe('up');
    expect(summary.serverLast14).toBe(1);
    expect(summary.byKind[0]).toEqual({ key: 'error', last14: 1, prior14: 1 });
    expect(summarizeB100ErrorTrend(null, NOW)).toBeNull();
  });

  it('summarizes security report trend with open load and repeats', () => {
    const summary = summarizeB100ReportTrend(reports, NOW)!;
    expect(summary.last14).toBe(3);
    expect(summary.prior14).toBe(1);
    expect(summary.openLast14).toBe(2);
    expect(summary.closedLast14).toBe(1);
    expect(summary.repeatTargets14).toBe(1);
    expect(summary.byReason[0]).toEqual({ key: 'spam', last14: 2, prior14: 1 });
    expect(summarizeB100ReportTrend(null, NOW)).toBeNull();
  });

  it('queues sanction expiries soonest first, revoked excluded', () => {
    const summary = summarizeB100SanctionExpiry(sanctions, NOW)!;
    expect(summary.activeTimed).toBe(2);
    expect(summary.expiring24h).toBe(1);
    expect(summary.expiring7d).toBe(2);
    expect(summary.expiredNotRevoked).toBe(1);
    expect(summary.permanent).toBe(1);
    expect(summary.queue.map((row) => row.id)).toEqual(['1', '2']);
    expect(summary.queue[0].daysLeft).toBe(1);
    expect(summarizeB100SanctionExpiry(null, NOW)).toBeNull();
  });

  it('exports audit CSV with quoting and formula guard', () => {
    const csv = buildB100AuditCsv(audit);
    const lines = csv.split('\n');
    expect(lines[0]).toBe('created_at,admin_id,action,target_type,target_id');
    expect(lines[1]).toContain('"member.suspend"');
    expect(lines[2]).toContain(`"'=cmd"`);
    expect(lines[2]).toContain('"p""1"');
    const summary = summarizeB100AuditExport(audit, NOW)!;
    expect(summary.total).toBe(2);
    expect(summary.last30d).toBe(1);
    expect(summary.admins).toBe(2);
    expect(summarizeB100AuditExport(null, NOW)).toBeNull();
  });

  it('admin metrics stay null when tables are unreadable', () => {
    const metrics = summarizeBatch100AdminMetrics(
      { errors, reports, sanctions, audit }, NOW);
    expect(metrics.b100ErrTrend14d).toBe(2);
    expect(metrics.b100ReportTrendOpen14d).toBe(2);
    expect(metrics.b100Expiry7d).toBe(2);
    expect(metrics.b100AuditExportTotal).toBe(2);
    const empty = summarizeBatch100AdminMetrics(
      { errors: null, reports: null, sanctions: null, audit: null }, NOW);
    expect(Object.values(empty).every((value) => value === null)).toBe(true);
  });
});
