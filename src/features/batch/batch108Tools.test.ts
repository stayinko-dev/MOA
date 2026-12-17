import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB108AuditGroupTrend, summarizeB108ErrorRouteTrend,
  summarizeB108OpsAttention, summarizeB108ReportReasonHandling,
  summarizeB108SanctionReasonKinds, summarizeB108StaleBlocks,
  summarizeBatch108AdminMetrics,
} from './batch108Tools';
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import type { B101BlockRow } from './batch101Tools';

const NOW = new Date('2026-12-17T12:00:00Z');
const ago = (days: number) => new Date(
  NOW.getTime() - days * 86_400_000).toISOString();

const errors: B99ErrorRow[] = [
  { id: 'e1', kind: 'server', message: 'a', appVersion: '1', route: '/feed?x=1', createdAt: ago(1) },
  { id: 'e2', kind: 'client', message: 'b', appVersion: '1', route: '/feed', createdAt: ago(2) },
  { id: 'e3', kind: 'client', message: 'c', appVersion: '1', route: '/meetup/123', createdAt: ago(20) },
  { id: 'e4', kind: 'client', message: 'd', appVersion: '1', route: '/new', createdAt: ago(3) },
];
const blocks: B101BlockRow[] = [
  { blockerId: 'member-alpha-long', blockedId: 'member-beta-long', createdAt: ago(400) },
  { blockerId: 'member-beta-long', blockedId: 'member-alpha-long', createdAt: ago(200) },
  { blockerId: 'member-gamma-long', blockedId: 'member-alpha-long', createdAt: ago(100) },
  { blockerId: 'member-delta-long', blockedId: 'member-alpha-long', createdAt: ago(10) },
];
const reports: B99ReportRow[] = [
  { id: 'r1', targetType: 'post', targetId: 'post-a', reason: 'spam', status: 'open', createdAt: ago(10) },
  { id: 'r2', targetType: 'post', targetId: 'post-b', reason: 'spam', status: 'resolved', createdAt: ago(2) },
  { id: 'r3', targetType: 'post', targetId: 'post-c', reason: 'abuse', status: 'reviewing', createdAt: ago(1) },
];
const sanctions: B99SanctionRow[] = [
  { id: 's1', userId: 'member-alpha-long', reason: '스팸 광고 반복', createdAt: ago(1), suspendedUntil: null, revokedAt: null },
  { id: 's2', userId: 'member-beta-long', reason: '욕설', createdAt: ago(2), suspendedUntil: ago(-3), revokedAt: null },
  { id: 's3', userId: 'member-gamma-long', reason: '', createdAt: ago(3), suspendedUntil: ago(-3), revokedAt: ago(1) },
  { id: 's4', userId: 'member-delta-long', reason: '기타 사유 본문', createdAt: ago(4), suspendedUntil: null, revokedAt: null },
];
const audit: B99AuditRow[] = [
  { id: 'a1', adminId: 'admin-one', action: 'report.status', targetType: 'report', targetId: 'r1', createdAt: ago(1) },
  { id: 'a2', adminId: 'admin-one', action: 'report.note', targetType: 'report', targetId: 'r2', createdAt: ago(20) },
  { id: 'a3', adminId: 'admin-two', action: 'member.suspend', targetType: 'member', targetId: null, createdAt: ago(2) },
];

describe('batch108Tools', () => {
  it('EN/KO keys match', () => {
    expect(Object.keys(enBatchLate.batch108Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch108Tools).sort());
  });
  it('error route trend masks routes and counts rising/fresh', () => {
    const s = summarizeB108ErrorRouteTrend(errors, NOW)!;
    expect(s.recent).toBe(3);
    expect(s.prior).toBe(1);
    expect(s.fresh).toBe(2);
    expect(s.ranked[0].route).toBe('/feed');
    expect(summarizeB108ErrorRouteTrend(null, NOW)).toBeNull();
  });
  it('stale blocks buckets and masked ranking', () => {
    const s = summarizeB108StaleBlocks(blocks, NOW)!;
    expect(s.stale90).toBe(3);
    expect(s.bucket365).toBe(1);
    expect(s.bucket180).toBe(1);
    expect(s.bucket90).toBe(1);
    expect(s.staleMutualPairs).toBe(1);
    expect(s.ranked[0].id).not.toContain('alpha-long');
    expect(summarizeB108StaleBlocks(null, NOW)).toBeNull();
  });
  it('report handling by reason', () => {
    const s = summarizeB108ReportReasonHandling(reports, NOW)!;
    expect(s.open).toBe(2);
    expect(s.handled).toBe(1);
    expect(s.handledShare).toBe(33);
    expect(s.oldOpen).toBe(1);
    expect(s.ranked[0]).toMatchObject({ reason: 'spam', total: 2, handled: 1 });
  });
  it('sanction reason kinds never expose the body', () => {
    const s = summarizeB108SanctionReasonKinds(sanctions, NOW)!;
    expect(s.noReason).toBe(1);
    expect(s.other).toBe(1);
    expect(JSON.stringify(s)).not.toContain('기타 사유 본문');
    expect(s.ranked.map((r) => r.kind)).toContain('spam');
  });
  it('audit action-group trend', () => {
    const s = summarizeB108AuditGroupTrend(audit, NOW)!;
    expect(s.groups).toBe(2);
    expect(s.recent).toBe(2);
    expect(s.prior).toBe(1);
    expect(s.ranked[0].group).toBe('report');
  });
  it('ops attention keeps unknown separate from zero', () => {
    const s = summarizeB108OpsAttention(
      { errors, reports, sanctions, audit, blocks }, NOW);
    expect(s.unknown).toBe(0);
    expect(s.attention).toBeGreaterThan(0);
    const partial = summarizeB108OpsAttention(
      { errors: null, reports, sanctions: null, audit: null, blocks: null },
      NOW);
    expect(partial.unknown).toBe(5);
    expect(partial.signals[0].value).toBeNull();
  });
  it('admin metrics null when unreadable', () => {
    const m = summarizeBatch108AdminMetrics(
      { errors: null, reports: null, sanctions: null, audit: null, blocks: null },
      NOW);
    expect(Object.values(m).every((v) => v === null)).toBe(true);
    const live = summarizeBatch108AdminMetrics(
      { errors, reports, sanctions, audit, blocks }, NOW);
    expect(live.b108ErrRouteRecent).toBe(3);
    expect(live.b108OpsKnown).toBe(7);
  });
});
