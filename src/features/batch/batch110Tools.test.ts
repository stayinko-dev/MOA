import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB110AuditAdminRankingTrend, summarizeB110BlockMedianTrend,
  summarizeB110DismissedReports, summarizeB110GoneErrorRoutes,
  summarizeB110NewBlocks, summarizeB110OpsSignalChange,
  summarizeB110OpsSignalRanking, summarizeB110RecurringErrorRoutes,
  summarizeB110ReviewingReports, summarizeB110SanctionRevocationTrend,
  summarizeBatch110AdminMetrics,
} from './batch110Tools';
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import type { B101BlockRow } from './batch101Tools';

const NOW = new Date('2026-12-17T12:00:00Z');
const ago = (days: number) => new Date(
  NOW.getTime() - days * 86_400_000).toISOString();

const errors: B99ErrorRow[] = [
  { id: 'e1', kind: 'server', message: 'a', appVersion: '1', route: '/gone?x=1', createdAt: ago(20) },
  { id: 'e2', kind: 'client', message: 'b', appVersion: '1', route: '/gone', createdAt: ago(21) },
  { id: 'e3', kind: 'server', message: 'c', appVersion: '1', route: '/feed', createdAt: ago(2) },
  { id: 'e4', kind: 'client', message: 'd', appVersion: '1', route: '/feed', createdAt: ago(20) },
  { id: 'e5', kind: 'client', message: 'e', appVersion: '1', route: '/new', createdAt: ago(1) },
];
const blocks: B101BlockRow[] = [
  { blockerId: 'member-alpha-long', blockedId: 'member-beta-long', createdAt: ago(2) },
  { blockerId: 'member-beta-long', blockedId: 'member-alpha-long', createdAt: ago(3) },
  { blockerId: 'member-gamma-long', blockedId: 'member-alpha-long', createdAt: ago(100) },
  { blockerId: 'member-delta-long', blockedId: 'member-alpha-long', createdAt: ago(400) },
];
const reports: B99ReportRow[] = [
  { id: 'r1', targetType: 'post', targetId: 'post-alpha-long', reason: 'spam', status: 'reviewing', createdAt: ago(40) },
  { id: 'r2', targetType: 'post', targetId: 'post-beta-long', reason: 'abuse', status: 'reviewing', createdAt: ago(2) },
  { id: 'r3', targetType: 'post', targetId: 'post-gamma-long', reason: 'spam', status: 'dismissed', createdAt: ago(1) },
  { id: 'r4', targetType: 'post', targetId: 'post-delta-long', reason: 'spam', status: 'resolved', createdAt: ago(50) },
  { id: 'r5', targetType: 'post', targetId: 'post-epsilon-long', reason: 'abuse', status: 'dismissed', createdAt: ago(20) },
];
const sanctions: B99SanctionRow[] = [
  { id: 's1', userId: 'member-alpha-long', reason: 'secret reason', createdAt: ago(10), suspendedUntil: null, revokedAt: ago(2) },
  { id: 's2', userId: 'member-beta-long', reason: 'secret reason', createdAt: ago(30), suspendedUntil: null, revokedAt: ago(20) },
  { id: 's3', userId: 'member-gamma-long', reason: 'x', createdAt: ago(3), suspendedUntil: null, revokedAt: null },
];
const audit: B99AuditRow[] = [
  { id: 'a1', adminId: 'admin-one-long', action: 'report.status', targetType: 'report', targetId: 'r1', createdAt: ago(1) },
  { id: 'a2', adminId: 'admin-one-long', action: 'report.status', targetType: 'report', targetId: 'r2', createdAt: ago(2) },
  { id: 'a3', adminId: 'admin-two-long', action: 'system.check', targetType: '', targetId: null, createdAt: ago(20) },
];

describe('batch110Tools', () => {
  it('EN/KO keys match', () => {
    expect(Object.keys(enBatchLate.batch110Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch110Tools).sort());
  });
  it('gone routes are prior-only, recurring routes are in both windows', () => {
    const gone = summarizeB110GoneErrorRoutes(errors, NOW)!;
    expect(gone.goneRoutes).toBe(1);
    expect(gone.gonePrior).toBe(2);
    expect(gone.ranked[0].route).toBe('/gone');
    const recurring = summarizeB110RecurringErrorRoutes(errors, NOW)!;
    expect(recurring.recurringRoutes).toBe(1);
    expect(recurring.recurringRecent).toBe(1);
    expect(recurring.recurringServer).toBe(1);
    expect(summarizeB110GoneErrorRoutes(null, NOW)).toBeNull();
  });
  it('block median trend and new blocks mask ids', () => {
    const med = summarizeB110BlockMedianTrend(blocks, NOW)!;
    expect(med.total).toBe(4);
    expect(med.recent).toBe(2);
    expect(med.older).toBe(2);
    const fresh = summarizeB110NewBlocks(blocks, NOW)!;
    expect(fresh.new7).toBe(2);
    expect(fresh.mutualNew).toBe(2);
    expect(JSON.stringify(fresh)).not.toContain('member-beta-long');
    expect(summarizeB110NewBlocks(null, NOW)).toBeNull();
  });
  it('reviewing and dismissed reports', () => {
    const reviewing = summarizeB110ReviewingReports(reports, NOW)!;
    expect(reviewing.reviewing).toBe(2);
    expect(reviewing.old7).toBe(1);
    expect(reviewing.oldestDays).toBe(40);
    const dismissed = summarizeB110DismissedReports(reports, NOW)!;
    expect(dismissed.dismissed).toBe(2);
    expect(dismissed.closed).toBe(3);
    expect(dismissed.dismissedShare).toBe(67);
    expect(dismissed.recent).toBe(1);
    expect(summarizeB110DismissedReports(null, NOW)).toBeNull();
  });
  it('sanction revocation trend never shows reason bodies', () => {
    const revoked = summarizeB110SanctionRevocationTrend(sanctions, NOW)!;
    expect(revoked.revoked).toBe(2);
    expect(revoked.recent).toBe(1);
    expect(revoked.prior).toBe(1);
    expect(JSON.stringify(revoked)).not.toContain('secret reason');
    expect(summarizeB110SanctionRevocationTrend(null, NOW)).toBeNull();
  });
  it('audit admin ranking masks admin ids', () => {
    const ranked = summarizeB110AuditAdminRankingTrend(audit, NOW)!;
    expect(ranked.admins).toBe(2);
    expect(ranked.activeAdmins).toBe(1);
    expect(ranked.risingAdmins).toBe(1);
    expect(ranked.ranked[0].recent).toBe(2);
    expect(JSON.stringify(ranked)).not.toContain('admin-one-long');
    expect(summarizeB110AuditAdminRankingTrend(null, NOW)).toBeNull();
  });
  it('ops ranking and change keep unknown signals null', () => {
    const input = {
      errors, reports, sanctions, audit, blocks: null,
    };
    const ranking = summarizeB110OpsSignalRanking(input, NOW);
    expect(ranking.known).toBe(4);
    expect(ranking.unknown).toBe(1);
    expect(ranking.signals.find((s) => s.key === 'blocks')?.recent)
      .toBeNull();
    const change = summarizeB110OpsSignalChange(input, NOW);
    expect(change.known).toBe(4);
    expect(change.unknown).toBe(1);
    expect(change.rising + change.falling + change.flat).toBe(4);
  });
  it('admin metrics stay null for unreadable tables', () => {
    const metrics = summarizeBatch110AdminMetrics({
      errors: null, reports: null, sanctions: null,
      audit: null, blocks: null,
    }, NOW);
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
    const known = summarizeBatch110AdminMetrics({
      errors, reports, sanctions, audit, blocks,
    }, NOW);
    expect(known.b110ErrGoneRoutes).toBe(1);
    expect(known.b110RepDismissed).toBe(2);
    expect(known.b110OpsNetDelta).not.toBeNull();
  });
});
