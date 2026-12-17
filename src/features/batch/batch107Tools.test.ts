import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB107AuditRepeat, summarizeB107BlockCheck,
  summarizeB107ErrorServerTrend, summarizeB107ReportRepeat,
  summarizeB107SanctionRepeat, summarizeBatch107AdminMetrics,
} from './batch107Tools';
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import type { B101BlockRow } from './batch101Tools';

const NOW = new Date('2026-12-17T12:00:00Z');
const ago = (days: number) => new Date(
  NOW.getTime() - days * 86_400_000).toISOString();

const errors: B99ErrorRow[] = [
  { id: 'e1', kind: 'server', message: 'a', appVersion: '1', route: '/a', createdAt: ago(1) },
  { id: 'e2', kind: 'client', message: 'b', appVersion: '1', route: '/a', createdAt: ago(2) },
  { id: 'e3', kind: 'client', message: 'c', appVersion: '1', route: '/b', createdAt: ago(20) },
  { id: 'e4', kind: 'client', message: 'd', appVersion: '1', route: '/b', createdAt: ago(21) },
];
const blocks: B101BlockRow[] = [
  { blockerId: 'member-alpha-long', blockedId: 'member-beta-long', createdAt: ago(1) },
  { blockerId: 'member-beta-long', blockedId: 'member-alpha-long', createdAt: ago(2) },
  { blockerId: 'member-gamma-long', blockedId: 'member-alpha-long', createdAt: ago(100) },
  { blockerId: 'member-self-long', blockedId: 'member-self-long', createdAt: ago(3) },
];
const reports: B99ReportRow[] = [
  { id: 'r1', targetType: 'post', targetId: 'post-alpha-long', reason: 'spam', status: 'open', createdAt: ago(1) },
  { id: 'r2', targetType: 'post', targetId: 'post-alpha-long', reason: 'spam', status: 'open', createdAt: ago(20) },
  { id: 'r3', targetType: 'post', targetId: 'post-beta-long', reason: 'abuse', status: 'resolved', createdAt: ago(2) },
];
const sanctions: B99SanctionRow[] = [
  { id: 's1', userId: 'member-alpha-long', reason: 'x', createdAt: ago(1), suspendedUntil: null, revokedAt: null },
  { id: 's2', userId: 'member-alpha-long', reason: 'y', createdAt: ago(20), suspendedUntil: ago(-5), revokedAt: ago(10) },
  { id: 's3', userId: 'member-beta-long', reason: 'z', createdAt: ago(2), suspendedUntil: ago(-3), revokedAt: null },
];
const audit: B99AuditRow[] = [
  { id: 'a1', adminId: 'admin-one', action: 'report.status', targetType: 'report', targetId: 'report-alpha-long', createdAt: ago(1) },
  { id: 'a2', adminId: 'admin-one', action: 'report.status', targetType: 'report', targetId: 'report-alpha-long', createdAt: ago(20) },
  { id: 'a3', adminId: 'admin-two', action: 'member.suspend', targetType: 'member', targetId: null, createdAt: ago(2) },
];

describe('batch107Tools', () => {
  it('EN/KO keys match', () => {
    expect(Object.keys(enBatchLate.batch107Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch107Tools).sort());
  });
  it('error server-share trend', () => {
    const s = summarizeB107ErrorServerTrend(errors, NOW)!;
    expect(s.recent).toEqual({ total: 2, server: 1, serverShare: 50 });
    expect(s.prior.serverShare).toBe(0);
    expect(s.delta).toBe(50);
    expect(summarizeB107ErrorServerTrend(null, NOW)).toBeNull();
  });
  it('block check masks ids and counts stale/invalid', () => {
    const s = summarizeB107BlockCheck(blocks, NOW)!;
    expect(s.mutualPairs).toBe(1);
    expect(s.invalid).toBe(1);
    expect(s.stale90d).toBe(1);
    expect(JSON.stringify(s.ranked)).not.toContain('member-alpha-long');
  });
  it('repeat report targets', () => {
    const s = summarizeB107ReportRepeat(reports, NOW)!;
    expect(s.repeat).toBe(1);
    expect(s.recentRepeat).toBe(1);
    expect(s.priorRepeat).toBe(1);
    expect(s.open).toBe(2);
    expect(JSON.stringify(s.ranked)).not.toContain('post-alpha-long');
  });
  it('repeat sanctioned members', () => {
    const s = summarizeB107SanctionRepeat(sanctions, NOW)!;
    expect(s.repeat).toBe(1);
    expect(s.repeatActive).toBe(1);
    expect(s.permanent).toBe(1);
  });
  it('repeat audit targets', () => {
    const s = summarizeB107AuditRepeat(audit, NOW)!;
    expect(s.repeat).toBe(1);
    expect(s.noTarget).toBe(1);
    expect(s.admins).toBe(2);
  });
  it('admin metrics keep null when unreadable', () => {
    const m = summarizeBatch107AdminMetrics({
      errors: null, reports: null, sanctions: null, audit: null, blocks: null,
    }, NOW);
    expect(Object.values(m).every((v) => v === null)).toBe(true);
    const real = summarizeBatch107AdminMetrics({
      errors, reports, sanctions, audit, blocks,
    }, NOW);
    expect(real.b107ErrServerShare14).toBe(50);
    expect(real.b107BlockMutualPairs).toBe(1);
    expect(real.b107RepRepeatTargets).toBe(1);
  });
});
