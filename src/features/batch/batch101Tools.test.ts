import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  buildB101ErrorCsv, summarizeB101AuditTrend, summarizeB101Blocks,
  summarizeB101DailyOps, summarizeB101ErrorExport,
  summarizeB101ReportHandling, summarizeB101SanctionTrend,
  summarizeBatch101AdminMetrics, type B101BlockRow,
} from './batch101Tools';
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';

const NOW = new Date('2026-12-17T12:00:00Z');
const ago = (days: number, hours = 0) => new Date(
  NOW.getTime() - days * 86_400_000 - hours * 3_600_000).toISOString();

const errors: B99ErrorRow[] = [
  {
    id: 'e1', kind: 'client', route: '/feed?token=secret',
    appVersion: '1.2.0', createdAt: ago(0, 2),
    message: 'boom for user@example.com id '
      + '123e4567-e89b-12d3-a456-426614174000 call 010-1234-5678',
  },
  {
    id: 'e2', kind: 'server', route: '/feed', appVersion: '1.2.0',
    createdAt: ago(3), message: '=cmd injection attempt',
  },
  {
    id: 'e3', kind: 'client', route: '/meetups', appVersion: '1.1.0',
    createdAt: ago(20), message: 'old failure',
  },
];

const blocks: B101BlockRow[] = [
  { blockerId: 'a', blockedId: 'b', createdAt: ago(1) },
  { blockerId: 'b', blockedId: 'a', createdAt: ago(2) },
  { blockerId: 'c', blockedId: 'b', createdAt: ago(10) },
  { blockerId: 'd', blockedId: 'b', createdAt: ago(40) },
];

const reports: B99ReportRow[] = [
  {
    id: 'r1', targetType: 'post', targetId: 'p1', reason: 'spam',
    status: 'resolved', createdAt: ago(2),
  },
  {
    id: 'r2', targetType: 'profile', targetId: 'u1', reason: 'abuse',
    status: 'dismissed', createdAt: ago(4),
  },
  {
    id: 'r3', targetType: 'post', targetId: 'p2', reason: 'spam',
    status: 'resolved', createdAt: ago(5),
  },
  {
    id: 'r4', targetType: 'comment', targetId: 'c1', reason: 'abuse',
    status: 'open', createdAt: ago(3),
  },
  {
    id: 'r5', targetType: 'post', targetId: 'p3', reason: 'spam',
    status: 'reviewing', createdAt: ago(0, 5),
  },
];

const audit: B99AuditRow[] = [
  {
    id: 'a1', adminId: 'admin1', action: 'report.status',
    targetType: 'report', targetId: 'r1', createdAt: ago(1, 12),
  },
  {
    id: 'a2', adminId: 'admin1', action: 'report.status',
    targetType: 'report', targetId: 'r2', createdAt: ago(1),
  },
  {
    id: 'a3', adminId: 'admin2', action: 'member.suspend',
    targetType: 'profile', targetId: 'u1', createdAt: ago(0, 3),
  },
  {
    id: 'a4', adminId: 'admin2', action: 'content.delete',
    targetType: 'post', targetId: 'p1', createdAt: ago(20),
  },
];

const sanctions: B99SanctionRow[] = [
  {
    id: 's1', userId: 'u1', reason: 'spam', createdAt: ago(2),
    suspendedUntil: ago(-5), revokedAt: null,
  },
  {
    id: 's2', userId: 'u2', reason: 'abuse', createdAt: ago(10),
    suspendedUntil: ago(-20), revokedAt: ago(1),
  },
  {
    id: 's3', userId: 'u1', reason: 'spam again', createdAt: ago(40),
    suspendedUntil: null, revokedAt: null,
  },
];

describe('batch101Tools', () => {
  it('keeps EN/KO keys in sync', () => {
    expect(Object.keys(koBatchLate.batch101Tools).sort())
      .toEqual(Object.keys(enBatchLate.batch101Tools).sort());
  });

  it('exports masked errors without query strings or formula cells', () => {
    const csv = buildB101ErrorCsv(errors);
    expect(csv).not.toContain('user@example.com');
    expect(csv).not.toContain('123e4567');
    expect(csv).not.toContain('010-1234-5678');
    expect(csv).not.toContain('token=secret');
    expect(csv).toContain('[email]');
    expect(csv).toContain("'=cmd");
    const summary = summarizeB101ErrorExport(errors, NOW)!;
    expect(summary).toMatchObject({
      total: 3, last7d: 2, kinds: 2, routes: 2, versions: 2,
    });
    expect(summarizeB101ErrorExport(null, NOW)).toBeNull();
  });

  it('summarizes readable blocks with mutual pairs', () => {
    expect(summarizeB101Blocks(blocks, NOW)).toMatchObject({
      total: 4, blockers: 4, blocked: 2, mutualPairs: 1,
      last7d: 2, last30d: 3, repeatBlocked: 1, mostBlockedCount: 3,
    });
    expect(summarizeB101Blocks(null, NOW)).toBeNull();
  });

  it('derives handling time from audit rows, bulk stays unmeasured', () => {
    const handling = summarizeB101ReportHandling(reports, audit, NOW)!;
    expect(handling.closed).toBe(3);
    expect(handling.measured).toBe(2);
    expect(handling.unmeasured).toBe(1);
    // r1: 12h, r2: 72h
    expect(handling.medianHours).toBe(72);
    expect(handling.averageHours).toBe(42);
    expect(handling.within24h).toBe(1);
    expect(handling.within24hShare).toBe(50);
    expect(handling.openNow).toBe(2);
    expect(handling.openOver24h).toBe(1);
    expect(handling.oldestOpenHours).toBe(72);
    expect(summarizeB101ReportHandling(reports, null, NOW)).toBeNull();
    expect(summarizeB101ReportHandling(null, audit, NOW)).toBeNull();
  });

  it('trends sanction issuance and duration mix', () => {
    const trend = summarizeB101SanctionTrend(sanctions, NOW)!;
    expect(trend).toMatchObject({
      last28: 2, prior28: 1, direction: 'up', members28: 2,
      revoked28: 1, short7d: 1, medium30d: 1, longOver30d: 0,
      permanent28: 0,
    });
    expect(trend.daily).toHaveLength(14);
    expect(summarizeB101SanctionTrend(null, NOW)).toBeNull();
  });

  it('trends audit actions by group', () => {
    const trend = summarizeB101AuditTrend(audit, NOW)!;
    expect(trend).toMatchObject({
      last14: 3, prior14: 1, direction: 'up', admins14: 2,
      reportActions14: 2, memberActions14: 1, contentActions14: 0,
    });
    expect(trend.byPrefix[0]).toEqual({ key: 'report', count: 2 });
    expect(summarizeB101AuditTrend(null, NOW)).toBeNull();
  });

  it('builds a daily ops summary with null sources kept null', () => {
    const daily = summarizeB101DailyOps({
      errors, reports, sanctions, audit, blocks,
    }, NOW);
    expect(daily.errors).toEqual({ today: 1, yesterday: 0 });
    expect(daily.reports).toEqual({ today: 1, yesterday: 0 });
    expect(daily.openReports).toBe(2);
    expect(daily.activeSanctions).toBe(2);
    expect(daily.attention).toBe(2);
    expect(daily.readableSources).toBe(5);
    const empty = summarizeB101DailyOps({
      errors: null, reports: null, sanctions: null,
      audit: null, blocks: null,
    }, NOW);
    expect(empty.errors).toBeNull();
    expect(empty.readableSources).toBe(0);
  });

  it('admin metrics stay null when tables are unreadable', () => {
    const metrics = summarizeBatch101AdminMetrics({
      errors, reports, sanctions, audit, blocks,
    }, NOW);
    expect(metrics.b101ErrorExportTotal).toBe(3);
    expect(metrics.b101BlocksMutual).toBe(1);
    expect(metrics.b101HandlingMedianHours).toBe(72);
    expect(metrics.b101DailyAttention).toBe(2);
    const none = summarizeBatch101AdminMetrics({
      errors: null, reports: null, sanctions: null,
      audit: null, blocks: null,
    }, NOW);
    expect(Object.values(none).every((value) => value === null)).toBe(true);
  });
});
