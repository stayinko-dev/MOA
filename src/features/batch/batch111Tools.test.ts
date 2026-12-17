import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB111ActiveSanctionMembers,
  summarizeB111AuditActionConcentration,
  summarizeB111AuditTargetConcentration,
  summarizeB111BlockedMemberConcentration,
  summarizeB111ErrorKindConcentration,
  summarizeB111ErrorRouteConcentration,
  summarizeB111MutualBlockConcentration,
  summarizeB111OpsSignalConcentration,
  summarizeB111OverallConcentration,
  summarizeB111ReportReasonConcentration,
  summarizeB111ResolvedReports,
  summarizeB111SanctionDurationConcentration,
  summarizeBatch111AdminMetrics,
} from './batch111Tools';
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import type { B101BlockRow } from './batch101Tools';

const NOW = new Date('2026-12-17T12:00:00Z');
const ago = (days: number) => new Date(
  NOW.getTime() - days * 86_400_000).toISOString();
const ahead = (days: number) => new Date(
  NOW.getTime() + days * 86_400_000).toISOString();

const errors: B99ErrorRow[] = [
  { id: 'e1', kind: 'server', message: 'a', appVersion: '1', route: '/feed?x=1', createdAt: ago(1) },
  { id: 'e2', kind: 'server', message: 'b', appVersion: '1', route: '/feed', createdAt: ago(2) },
  { id: 'e3', kind: 'client', message: 'c', appVersion: '1', route: '/feed', createdAt: ago(3) },
  { id: 'e4', kind: 'client', message: 'd', appVersion: '1', route: '/home', createdAt: ago(20) },
];
const blocks: B101BlockRow[] = [
  { blockerId: 'member-alpha-long', blockedId: 'member-beta-long', createdAt: ago(2) },
  { blockerId: 'member-beta-long', blockedId: 'member-alpha-long', createdAt: ago(3) },
  { blockerId: 'member-gamma-long', blockedId: 'member-alpha-long', createdAt: ago(4) },
  { blockerId: 'member-delta-long', blockedId: 'member-alpha-long', createdAt: ago(5) },
];
const reports: B99ReportRow[] = [
  { id: 'r1', targetType: 'post', targetId: 'post-alpha-long', reason: 'spam', status: 'resolved', createdAt: ago(1) },
  { id: 'r2', targetType: 'post', targetId: 'post-beta-long', reason: 'spam', status: 'resolved', createdAt: ago(20) },
  { id: 'r3', targetType: 'post', targetId: 'post-gamma-long', reason: 'abuse', status: 'dismissed', createdAt: ago(1) },
  { id: 'r4', targetType: 'post', targetId: 'post-delta-long', reason: 'spam', status: 'pending', createdAt: ago(2) },
];
const sanctions: B99SanctionRow[] = [
  { id: 's1', userId: 'member-alpha-long', reason: 'secret reason', createdAt: ago(10), suspendedUntil: null, revokedAt: null },
  { id: 's2', userId: 'member-alpha-long', reason: 'secret reason', createdAt: ago(3), suspendedUntil: ahead(4), revokedAt: null },
  { id: 's3', userId: 'member-beta-long', reason: 'x', createdAt: ago(30), suspendedUntil: ago(1), revokedAt: null },
  { id: 's4', userId: 'member-gamma-long', reason: 'x', createdAt: ago(5), suspendedUntil: ahead(60), revokedAt: ago(1) },
];
const audit: B99AuditRow[] = [
  { id: 'a1', adminId: 'admin-one-long', action: 'report.status', targetType: 'report', targetId: 'r1', createdAt: ago(1) },
  { id: 'a2', adminId: 'admin-one-long', action: 'report.status', targetType: 'report', targetId: 'r2', createdAt: ago(2) },
  { id: 'a3', adminId: 'admin-two-long', action: 'system.check', targetType: '', targetId: null, createdAt: ago(20) },
];

describe('batch111Tools', () => {
  it('EN/KO keys match', () => {
    expect(Object.keys(enBatchLate.batch111Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch111Tools).sort());
  });
  it('route and kind concentration use masked routes', () => {
    const route = summarizeB111ErrorRouteConcentration(errors, NOW)!;
    expect(route.topKey).toBe('/feed');
    expect(route.topShare).toBe(75);
    expect(route.top3Share).toBe(100);
    const kind = summarizeB111ErrorKindConcentration(errors)!;
    expect(kind.groups).toBe(2);
    expect(kind.topShare).toBe(50);
  });
  it('blocked and mutual concentration mask member ids', () => {
    const blocked = summarizeB111BlockedMemberConcentration(blocks, NOW)!;
    expect(blocked.groups).toBe(2);
    expect(blocked.topShare).toBe(75);
    expect(JSON.stringify(blocked)).not.toContain('member-alpha-long');
    const mutual = summarizeB111MutualBlockConcentration(blocks, NOW)!;
    expect(mutual.mutualRows).toBe(2);
    expect(mutual.mutualShare).toBe(50);
    expect(JSON.stringify(mutual)).not.toContain('member-beta-long');
  });
  it('resolved reports and reason concentration', () => {
    const resolved = summarizeB111ResolvedReports(reports, NOW)!;
    expect(resolved.resolved).toBe(2);
    expect(resolved.resolvedShare).toBe(67);
    expect(resolved.recent).toBe(1);
    const reason = summarizeB111ReportReasonConcentration(reports)!;
    expect(reason.topKey).toBe('spam');
    expect(reason.topShare).toBe(75);
    expect(reason.open).toBe(1);
  });
  it('active sanction members exclude expired and revoked, hide reasons', () => {
    const active = summarizeB111ActiveSanctionMembers(sanctions, NOW)!;
    expect(active.active).toBe(2);
    expect(active.members).toBe(1);
    expect(active.permanent).toBe(1);
    expect(active.expiring7).toBe(1);
    expect(JSON.stringify(active)).not.toContain('secret reason');
    expect(JSON.stringify(active)).not.toContain('member-alpha-long');
  });
  it('duration buckets and audit concentration', () => {
    const duration = summarizeB111SanctionDurationConcentration(sanctions)!;
    expect(duration.permanent).toBe(1);
    expect(duration.buckets.find((b) => b.key === '2-7d')?.count).toBe(1);
    expect(JSON.stringify(duration)).not.toContain('secret reason');
    const action = summarizeB111AuditActionConcentration(audit)!;
    expect(action.topKey).toBe('report.status');
    expect(action.topShare).toBe(67);
    const target = summarizeB111AuditTargetConcentration(audit)!;
    expect(target.noTarget).toBe(1);
    expect(JSON.stringify(target)).not.toContain('post-');
  });
  it('ops and overall concentration keep unknown as null', () => {
    const input = {
      errors, reports, sanctions, audit, blocks,
    };
    const ops = summarizeB111OpsSignalConcentration(input, NOW);
    expect(ops.known).toBe(5);
    expect(ops.topShare).not.toBeNull();
    const overall = summarizeB111OverallConcentration(input, NOW);
    expect(overall.known).toBe(5);
    expect(overall.highestShare).toBe(75);
    const empty = summarizeB111OverallConcentration({
      errors: null, reports: null, sanctions: null, audit: null, blocks: null,
    }, NOW);
    expect(empty.known).toBe(0);
    expect(empty.averageTopShare).toBeNull();
  });
  it('admin metrics are counts only and null when unreadable', () => {
    const metrics = summarizeBatch111AdminMetrics({
      errors, reports, sanctions, audit, blocks,
    }, NOW);
    expect(metrics.b111ErrRouteTopShare).toBe(75);
    expect(metrics.b111SanActive).toBe(2);
    const none = summarizeBatch111AdminMetrics({
      errors: null, reports: null, sanctions: null, audit: null, blocks: null,
    }, NOW);
    expect(Object.values(none).every((v) => v === null)).toBe(true);
  });
});
