import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB106AuditHours, summarizeB106ErrorWeekdays,
  summarizeB106MutualBlocks, summarizeB106OverallOps,
  summarizeB106ReportHours, summarizeB106SanctionHours,
  summarizeBatch106AdminMetrics,
} from './batch106Tools';
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import type { B101BlockRow } from './batch101Tools';

// 2026-12-17 is a Thursday (UTC).
const NOW = new Date('2026-12-17T12:00:00Z');
const ago = (days: number) => new Date(
  NOW.getTime() - days * 86_400_000).toISOString();

const errors: B99ErrorRow[] = [
  { id: 'e1', kind: 'server', message: 'a', appVersion: '1.2.0',
    route: '/feed', createdAt: '2026-12-13T03:00:00Z' }, // Sunday
  { id: 'e2', kind: 'client', message: 'b', appVersion: '1.2.0',
    route: '/feed', createdAt: '2026-12-17T03:30:00Z' }, // Thursday
  { id: 'e3', kind: 'client', message: 'c', appVersion: '1.1.0',
    route: '/meetups', createdAt: '2026-12-17T15:00:00Z' },
  { id: 'e4', kind: 'client', message: 'd', appVersion: '1.1.0',
    route: '/feed', createdAt: 'broken' },
];

const blocks: B101BlockRow[] = [
  { blockerId: 'member-alpha-long-id', blockedId: 'member-beta-long-id', createdAt: ago(1) },
  { blockerId: 'member-beta-long-id', blockedId: 'member-alpha-long-id', createdAt: ago(2) },
  { blockerId: 'member-alpha-long-id', blockedId: 'member-gamma-long-id', createdAt: ago(3) },
  { blockerId: 'member-delta-long-id', blockedId: 'member-alpha-long-id', createdAt: ago(30) },
];

const reports: B99ReportRow[] = [
  { id: 'r1', targetType: 'post', targetId: 'p1', reason: 'spam',
    status: 'open', createdAt: '2026-12-17T03:00:00Z' },
  { id: 'r2', targetType: 'post', targetId: 'p2', reason: 'spam',
    status: 'resolved', createdAt: '2026-12-17T03:30:00Z' },
  { id: 'r3', targetType: 'profile', targetId: 'm1', reason: 'abuse',
    status: 'reviewing', createdAt: '2026-12-16T15:00:00Z' },
];

const sanctions: B99SanctionRow[] = [
  { id: 's1', userId: 'm1', reason: 'spam',
    createdAt: '2026-12-17T03:00:00Z',
    suspendedUntil: ago(-20), revokedAt: null },
  { id: 's2', userId: 'm2', reason: 'abuse',
    createdAt: '2026-12-15T10:00:00Z',
    suspendedUntil: null, revokedAt: ago(1) },
];

const audit: B99AuditRow[] = [
  { id: 'a1', adminId: 'admin-1', action: 'report.status',
    targetType: 'report', targetId: 'r1', createdAt: '2026-12-17T03:00:00Z' },
  { id: 'a2', adminId: 'admin-2', action: 'member.suspend',
    targetType: 'member', targetId: 'm1', createdAt: '2026-12-17T03:30:00Z' },
  { id: 'a3', adminId: 'admin-1', action: 'report.status',
    targetType: 'report', targetId: 'r2', createdAt: 'broken' },
];

describe('batch106Tools', () => {
  it('keeps EN/KO keys in sync', () => {
    expect(Object.keys(enBatchLate.batch106Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch106Tools).sort());
  });

  it('summarizes error weekdays in UTC', () => {
    const s = summarizeB106ErrorWeekdays(errors, NOW)!;
    expect(s.total).toBe(4);
    expect(s.invalid).toBe(1);
    expect(s.days[0]).toBe(1); // Sunday
    expect(s.days[4]).toBe(2); // Thursday
    expect(s.weekendShare).toBe(33);
    expect(s.peakDay).toBe(4);
    expect(s.server).toBe(1);
    expect(s.weekendServer).toBe(1);
    expect(summarizeB106ErrorWeekdays(null, NOW)).toBeNull();
  });

  it('summarizes mutual blocks with masked ids', () => {
    const s = summarizeB106MutualBlocks(blocks, NOW)!;
    expect(s.total).toBe(4);
    expect(s.pairs).toBe(1);
    expect(s.members).toBe(2);
    expect(s.mutualRows).toBe(2);
    expect(s.mutualShare).toBe(50);
    expect(s.recentPairs).toBe(1);
    expect(JSON.stringify(s.ranked)).not.toContain('member-alpha-long-id');
    expect(summarizeB106MutualBlocks(null, NOW)).toBeNull();
  });

  it('summarizes report hours in UTC', () => {
    const s = summarizeB106ReportHours(reports, NOW)!;
    expect(s.night).toBe(2);
    expect(s.afternoon).toBe(1);
    expect(s.peakHour).toBe(3);
    expect(s.open).toBe(2);
    expect(summarizeB106ReportHours(null, NOW)).toBeNull();
  });

  it('summarizes sanction hours in UTC', () => {
    const s = summarizeB106SanctionHours(sanctions, NOW)!;
    expect(s.night).toBe(1);
    expect(s.morning).toBe(1);
    expect(s.active).toBe(1);
    expect(s.permanent).toBe(1);
    expect(s.revoked).toBe(1);
    expect(summarizeB106SanctionHours(null, NOW)).toBeNull();
  });

  it('summarizes audit hours in UTC', () => {
    const s = summarizeB106AuditHours(audit, NOW)!;
    expect(s.night).toBe(2);
    expect(s.invalid).toBe(1);
    expect(s.admins).toBe(2);
    expect(s.actions).toBe(2);
    expect(summarizeB106AuditHours(null, NOW)).toBeNull();
  });

  it('keeps unreadable overall sources null', () => {
    const s = summarizeB106OverallOps({
      errors, reports, sanctions, audit, blocks: null,
    }, NOW);
    expect(s.errors).toBe(4);
    expect(s.blocks).toBeNull();
    expect(s.openReports).toBe(2);
    expect(s.activeSanctions).toBe(1);
    expect(s.readableSources).toBe(4);
    const none = summarizeB106OverallOps({
      errors: null, reports: null, sanctions: null, audit: null, blocks: null,
    }, NOW);
    expect(none.readableSources).toBe(0);
    expect(none.errors).toBeNull();
  });

  it('builds admin metrics with nulls for unreadable tables', () => {
    const m = summarizeBatch106AdminMetrics({
      errors, reports, sanctions, audit, blocks,
    }, NOW);
    expect(m.b106ErrWeekdayTotal).toBe(4);
    expect(m.b106MutualPairs).toBe(1);
    expect(m.b106ReportPeakHour).toBe(3);
    expect(m.b106OverallErrors).toBe(4);
    const empty = summarizeBatch106AdminMetrics({
      errors: null, reports: null, sanctions: null, audit: null, blocks: null,
    }, NOW);
    expect(Object.values(empty).every((v) => v === null)).toBe(true);
  });
});
