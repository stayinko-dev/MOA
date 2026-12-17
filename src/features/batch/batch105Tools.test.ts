import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB105AuditWeekdays, summarizeB105BlockedMembers,
  summarizeB105ErrorHours, summarizeB105ReportWeekdays,
  summarizeB105SanctionWeekdays, summarizeB105YearlyOps,
  summarizeBatch105AdminMetrics,
} from './batch105Tools';
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import type { B101BlockRow } from './batch101Tools';

// 2026-12-17 is a Thursday (UTC).
const NOW = new Date('2026-12-17T12:00:00Z');
const ago = (days: number) => new Date(
  NOW.getTime() - days * 86_400_000).toISOString();

const errors: B99ErrorRow[] = [
  { id: 'e1', kind: 'client', message: 'a', appVersion: '1.2.0',
    route: '/feed', createdAt: '2026-12-17T03:00:00Z' },
  { id: 'e2', kind: 'server', message: 'b', appVersion: '1.2.0',
    route: '/feed', createdAt: '2026-12-17T03:30:00Z' },
  { id: 'e3', kind: 'client', message: 'c', appVersion: '1.1.0',
    route: '/meetups', createdAt: '2026-12-16T15:00:00Z' },
  { id: 'e4', kind: 'client', message: 'd', appVersion: '1.1.0',
    route: '/feed', createdAt: 'broken' },
];

const blocks: B101BlockRow[] = [
  { blockerId: 'u1', blockedId: 'member-alpha-long-id', createdAt: ago(1) },
  { blockerId: 'u2', blockedId: 'member-alpha-long-id', createdAt: ago(2) },
  { blockerId: 'u3', blockedId: 'member-alpha-long-id', createdAt: ago(20) },
  { blockerId: 'member-alpha-long-id', blockedId: 'u1', createdAt: ago(3) },
  { blockerId: 'u4', blockedId: 'member-beta-long-id', createdAt: ago(400) },
];

const reports: B99ReportRow[] = [
  // 2026-12-13 Sunday, 2026-12-14 Monday, 2026-12-17 Thursday.
  { id: 'r1', targetType: 'post', targetId: 'p1', reason: 'spam',
    status: 'open', createdAt: '2026-12-13T10:00:00Z' },
  { id: 'r2', targetType: 'post', targetId: 'p2', reason: 'spam',
    status: 'resolved', createdAt: '2026-12-14T10:00:00Z' },
  { id: 'r3', targetType: 'profile', targetId: 'm1', reason: 'abuse',
    status: 'reviewing', createdAt: '2026-12-17T10:00:00Z' },
];

const sanctions: B99SanctionRow[] = [
  { id: 's1', userId: 'm1', reason: 'spam',
    createdAt: '2026-12-12T10:00:00Z', // Saturday
    suspendedUntil: ago(-20), revokedAt: null },
  { id: 's2', userId: 'm2', reason: 'abuse',
    createdAt: '2026-12-15T10:00:00Z', // Tuesday
    suspendedUntil: null, revokedAt: ago(1) },
];

const audit: B99AuditRow[] = [
  { id: 'a1', adminId: 'admin-1', action: 'report.status',
    targetType: 'report', targetId: 'r1',
    createdAt: '2026-12-13T10:00:00Z' }, // Sunday
  { id: 'a2', adminId: 'admin-2', action: 'member.suspend',
    targetType: 'profile', targetId: 'u1',
    createdAt: '2026-12-16T10:00:00Z' }, // Wednesday
  { id: 'a3', adminId: 'admin-1', action: 'report.status',
    targetType: 'report', targetId: 'r2', createdAt: ago(400) },
];

describe('batch105 tools', () => {
  it('keeps EN/KO batch105 keys in parity', () => {
    expect(Object.keys(enBatchLate.batch105Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch105Tools).sort());
  });

  it('buckets error hours in UTC and counts broken timestamps', () => {
    const result = summarizeB105ErrorHours(errors, NOW)!;
    expect(result.total).toBe(4);
    expect(result.valid).toBe(3);
    expect(result.invalid).toBe(1);
    expect(result.night).toBe(2);
    expect(result.afternoon).toBe(1);
    expect(result.peakHour).toBe(3);
    expect(result.peakShare).toBe(67);
    expect(result.server).toBe(1);
    expect(summarizeB105ErrorHours(null, NOW)).toBeNull();
  });

  it('summarizes blocked members with masked ids', () => {
    const result = summarizeB105BlockedMembers(blocks, NOW)!;
    expect(result.total).toBe(5);
    expect(result.blockedMembers).toBe(3);
    expect(result.repeat3).toBe(1);
    expect(result.maxBlocks).toBe(3);
    expect(result.topShare).toBe(60);
    expect(result.mutual).toBe(1);
    expect(result.ranked[0].member).not.toContain('alpha-long');
    expect(summarizeB105BlockedMembers(null, NOW)).toBeNull();
  });

  it('spreads reports over UTC weekdays with weekend open', () => {
    const result = summarizeB105ReportWeekdays(reports, NOW)!;
    expect(result.days[0]).toBe(1);
    expect(result.days[1]).toBe(1);
    expect(result.days[4]).toBe(1);
    expect(result.weekend).toBe(1);
    expect(result.weekendShare).toBe(33);
    expect(result.open).toBe(2);
    expect(result.weekendOpen).toBe(1);
    expect(summarizeB105ReportWeekdays(null, NOW)).toBeNull();
  });

  it('spreads sanctions over UTC weekdays', () => {
    const result = summarizeB105SanctionWeekdays(sanctions, NOW)!;
    expect(result.days[6]).toBe(1);
    expect(result.days[2]).toBe(1);
    expect(result.weekendShare).toBe(50);
    expect(result.active).toBe(1);
    expect(result.permanent).toBe(1);
    expect(result.revoked).toBe(1);
  });

  it('spreads audit rows over UTC weekdays', () => {
    const result = summarizeB105AuditWeekdays(audit, NOW)!;
    expect(result.days[0]).toBe(1);
    expect(result.days[3]).toBe(2); // includes the 400-day-old row
    expect(result.admins).toBe(2);
    expect(result.weekendAdmins).toBe(1);
    expect(result.actions).toBe(2);
  });

  it('summarizes yearly ops and keeps unreadable sources null', () => {
    const result = summarizeB105YearlyOps({
      errors, reports, sanctions, audit, blocks,
    }, NOW);
    expect(result.blocks).toEqual({ thisYear: 4, priorYear: 1 });
    expect(result.audit).toEqual({ thisYear: 2, priorYear: 1 });
    expect(result.openReports).toBe(2);
    expect(result.readableSources).toBe(5);
    const empty = summarizeB105YearlyOps({
      errors: null, reports: null, sanctions: null,
      audit: null, blocks: null,
    }, NOW);
    expect(empty.errors).toBeNull();
    expect(empty.readableSources).toBe(0);
  });

  it('keeps admin metrics null when sources are unreadable', () => {
    const metrics = summarizeBatch105AdminMetrics({
      errors: null, reports: null, sanctions: null,
      audit: null, blocks: null,
    }, NOW);
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
    const real = summarizeBatch105AdminMetrics({
      errors, reports, sanctions, audit, blocks,
    }, NOW);
    expect(real.b105ErrHourPeakHour).toBe(3);
    expect(real.b105BlockedRepeat3).toBe(1);
    expect(real.b105YearReports).toBe(3);
  });
});
