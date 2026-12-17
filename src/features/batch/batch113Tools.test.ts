import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB113AuditActionBalanceTrend,
  summarizeB113AuditBalance,
  summarizeB113BlockBalance,
  summarizeB113BlockMemberBalanceTrend,
  summarizeB113ErrorBalance,
  summarizeB113ErrorRouteBalanceTrend,
  summarizeB113OpsBalance,
  summarizeB113OverallBalance,
  summarizeB113ReportBalance,
  summarizeB113ReportReasonBalanceTrend,
  summarizeB113SanctionBalance,
  summarizeB113SanctionMemberBalanceTrend,
  summarizeBatch113AdminMetrics,
} from './batch113Tools';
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
  { id: 'e3', kind: 'client', message: 'c', appVersion: '1', route: '/home', createdAt: ago(3) },
  { id: 'e4', kind: 'client', message: 'd', appVersion: '1', route: '/home', createdAt: ago(20) },
  { id: 'e5', kind: 'client', message: 'e', appVersion: '1', route: '/home', createdAt: ago(21) },
  { id: 'e6', kind: 'client', message: 'f', appVersion: '1', route: '/feed', createdAt: ago(22) },
];
const blocks: B101BlockRow[] = [
  { blockerId: 'member-alpha-long', blockedId: 'member-beta-long', createdAt: ago(2) },
  { blockerId: 'member-beta-long', blockedId: 'member-alpha-long', createdAt: ago(3) },
  { blockerId: 'member-gamma-long', blockedId: 'member-alpha-long', createdAt: ago(4) },
  { blockerId: 'member-delta-long', blockedId: 'member-alpha-long', createdAt: ago(20) },
];
const reports: B99ReportRow[] = [
  { id: 'r1', targetType: 'post', targetId: 'post-alpha-long', reason: 'spam', status: 'resolved', createdAt: ago(1) },
  { id: 'r2', targetType: 'post', targetId: 'post-alpha-long', reason: 'spam', status: 'resolved', createdAt: ago(20) },
  { id: 'r3', targetType: 'comment', targetId: 'comment-beta-long', reason: 'abuse', status: 'dismissed', createdAt: ago(1) },
  { id: 'r4', targetType: 'post', targetId: 'post-gamma-long', reason: 'spam', status: 'pending', createdAt: ago(2) },
];
const sanctions: B99SanctionRow[] = [
  { id: 's1', userId: 'member-alpha-long', reason: 'secret reason', createdAt: ago(10), suspendedUntil: null, revokedAt: null },
  { id: 's2', userId: 'member-alpha-long', reason: 'secret reason', createdAt: ago(3), suspendedUntil: ahead(4), revokedAt: null },
  { id: 's3', userId: 'member-beta-long', reason: 'x', createdAt: ago(20), suspendedUntil: ago(1), revokedAt: null },
  { id: 's4', userId: 'member-gamma-long', reason: 'x', createdAt: ago(5), suspendedUntil: ahead(60), revokedAt: ago(1) },
];
const audit: B99AuditRow[] = [
  { id: 'a1', adminId: 'admin-one-long', action: 'report.status', targetType: 'report', targetId: 'r1', createdAt: ago(1) },
  { id: 'a2', adminId: 'admin-one-long', action: 'report.status', targetType: 'report', targetId: 'r2', createdAt: ago(2) },
  { id: 'a3', adminId: 'admin-two-long', action: 'system.check', targetType: '', targetId: null, createdAt: ago(20) },
  { id: 'a4', adminId: 'admin-two-long', action: 'member.suspend', targetType: 'member', targetId: 'm1', createdAt: ago(3) },
];
const input = { errors, reports, sanctions, audit, blocks };

describe('batch113Tools', () => {
  it('keeps EN/KO batch113 keys in sync', () => {
    expect(Object.keys(enBatchLate.batch113Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch113Tools).sort());
  });

  it('measures error and block balance with masking', () => {
    const err = summarizeB113ErrorBalance(errors, NOW);
    expect(err?.total).toBe(6);
    expect(err?.groups).toBe(2);
    // 3/3 split across two routes is perfectly even.
    expect(err?.score).toBe(100);
    expect(err?.topShare).toBe(50);
    const block = summarizeB113BlockBalance(blocks, NOW);
    expect(block?.groups).toBe(2);
    // 3/1 split: normalized entropy is about 81.
    expect(block?.score).toBe(81);
    expect(block?.blockers).toBe(4);
    expect(JSON.stringify(block)).not.toContain('member-alpha-long');
    expect(summarizeB113ErrorBalance(null, NOW)).toBeNull();
    expect(summarizeB113BlockBalance(null, NOW)).toBeNull();
  });

  it('measures report, sanction and audit balance', () => {
    const rep = summarizeB113ReportBalance(reports);
    expect(rep?.groups).toBe(2);
    expect(rep?.score).toBe(81);
    expect(rep?.open).toBe(1);
    expect(JSON.stringify(rep)).not.toContain('post-alpha-long');
    const san = summarizeB113SanctionBalance(sanctions, NOW);
    expect(san?.groups).toBe(3);
    expect(san?.score).toBe(95);
    expect(san?.active).toBe(2);
    expect(JSON.stringify(san)).not.toContain('secret reason');
    const aud = summarizeB113AuditBalance(audit);
    expect(aud?.groups).toBe(3);
    expect(aud?.admins).toBe(2);
    expect(summarizeB113SanctionBalance(null, NOW)).toBeNull();
  });

  it('keeps unknown ops signals null in balance', () => {
    const ops = summarizeB113OpsBalance(
      { ...input, errors: null, audit: null }, NOW);
    expect(ops.known).toBe(3);
    expect(ops.unknown).toBe(2);
    expect(ops.score).not.toBeNull();
    const none = summarizeB113OpsBalance(
      { errors: null, reports: null, sanctions: null, audit: null, blocks: null },
      NOW);
    expect(none.known).toBe(0);
    expect(none.score).toBeNull();
  });

  it('measures route and member balance trends', () => {
    const err = summarizeB113ErrorRouteBalanceTrend(errors, NOW);
    // Recent feed 2 / home 1; prior home 2 / feed 1: same balance.
    expect(err?.recent.score).toBe(92);
    expect(err?.prior.score).toBe(92);
    expect(err?.delta).toBe(0);
    expect(err?.direction).toBe('flat');
    const block = summarizeB113BlockMemberBalanceTrend(blocks, NOW);
    expect(block?.recent.total).toBe(3);
    expect(block?.prior.total).toBe(1);
    expect(JSON.stringify(block)).not.toContain('member-beta-long');
    expect(summarizeB113ErrorRouteBalanceTrend(null, NOW)).toBeNull();
  });

  it('measures reason and member balance trends without leaks', () => {
    const rep = summarizeB113ReportReasonBalanceTrend(reports, NOW);
    expect(rep?.recent.total).toBe(3);
    expect(rep?.prior.total).toBe(1);
    expect(JSON.stringify(rep)).not.toContain('post-gamma-long');
    const san = summarizeB113SanctionMemberBalanceTrend(sanctions, NOW);
    expect(san?.recent.total).toBe(3);
    expect(JSON.stringify(san)).not.toContain('secret reason');
    expect(JSON.stringify(san)).not.toContain('member-alpha-long');
  });

  it('measures audit action balance trend', () => {
    const aud = summarizeB113AuditActionBalanceTrend(audit, NOW);
    expect(aud?.recent.total).toBe(3);
    expect(aud?.recent.groups).toBe(2);
    expect(aud?.prior.total).toBe(1);
    expect(JSON.stringify(aud)).not.toContain('admin-one-long');
    expect(summarizeB113AuditActionBalanceTrend(null, NOW)).toBeNull();
  });

  it('summarizes overall balance and admin metrics with nulls', () => {
    const overall = summarizeB113OverallBalance(input, NOW);
    expect(overall.known).toBe(6);
    expect(overall.unknown).toBe(0);
    expect(overall.averageScore).not.toBeNull();
    expect(overall.highestKey).toBe('errorRoutes');
    const metrics = summarizeBatch113AdminMetrics(input, NOW);
    expect(metrics.b113ErrBalanceScore).toBe(100);
    expect(metrics.b113RepBalanceScore).toBe(81);
    expect(metrics.b113OverallUnknown).toBe(0);
    const empty = summarizeBatch113AdminMetrics(
      { errors: null, reports: null, sanctions: null, audit: null, blocks: null },
      NOW);
    expect(Object.values(empty).every((v) => v === null)).toBe(true);
  });
});
