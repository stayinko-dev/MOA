import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  maskId, maskRoute, summarizeB102AuditByAdmin,
  summarizeB102ErrorRoutes, summarizeB102ReasonTrend,
  summarizeB102RepeatReported, summarizeB102Revocations,
  summarizeB102WeeklyOps, summarizeBatch102AdminMetrics,
} from './batch102Tools';
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import type { B101BlockRow } from './batch101Tools';

const NOW = new Date('2026-12-17T12:00:00Z');
const ago = (days: number) => new Date(
  NOW.getTime() - days * 86_400_000).toISOString();

const errors: B99ErrorRow[] = [
  { id: 'e1', kind: 'client', message: 'a', appVersion: '1',
    route: '/feed/123e4567-e89b-12d3-a456-426614174000?token=x',
    createdAt: ago(1) },
  { id: 'e2', kind: 'server', message: 'b', appVersion: '1',
    route: '/feed/987', createdAt: ago(2) },
  { id: 'e3', kind: 'client', message: 'c', appVersion: '1',
    route: '/feed/123e4567-e89b-12d3-a456-426614174000',
    createdAt: ago(10) },
  { id: 'e4', kind: 'client', message: 'd', appVersion: '1',
    route: '/meetups', createdAt: ago(3) },
];

const reports: B99ReportRow[] = [
  { id: 'r1', targetType: 'profile', targetId: 'member-aaaa-1111',
    reason: 'spam', status: 'open', createdAt: ago(1) },
  { id: 'r2', targetType: 'profile', targetId: 'member-aaaa-1111',
    reason: 'abuse', status: 'reviewing', createdAt: ago(5) },
  { id: 'r3', targetType: 'profile', targetId: 'member-aaaa-1111',
    reason: 'spam', status: 'resolved', createdAt: ago(20) },
  { id: 'r4', targetType: 'profile', targetId: 'member-bbbb-2222',
    reason: 'spam', status: 'open', createdAt: ago(2) },
  { id: 'r5', targetType: 'post', targetId: 'p1',
    reason: 'spam', status: 'open', createdAt: ago(1) },
  { id: 'r6', targetType: 'post', targetId: 'p2',
    reason: 'abuse', status: 'resolved', createdAt: ago(20) },
];

const sanctions: B99SanctionRow[] = [
  { id: 's1', userId: 'u1', reason: 'spam', createdAt: ago(10),
    suspendedUntil: ago(-5), revokedAt: ago(2) },
  { id: 's2', userId: 'u1', reason: 'spam', createdAt: ago(40),
    suspendedUntil: null, revokedAt: ago(30) },
  { id: 's3', userId: 'u2', reason: 'abuse', createdAt: ago(3),
    suspendedUntil: ago(-7), revokedAt: null },
  { id: 's4', userId: 'u3', reason: 'abuse', createdAt: ago(20),
    suspendedUntil: ago(5), revokedAt: null },
  { id: 's5', userId: 'u4', reason: 'spam', createdAt: ago(20),
    suspendedUntil: null, revokedAt: null },
];

const audit: B99AuditRow[] = [
  { id: 'a1', adminId: 'admin-aaaa-1111', action: 'report.status',
    targetType: 'report', targetId: 'r1', createdAt: ago(1) },
  { id: 'a2', adminId: 'admin-aaaa-1111', action: 'report.status',
    targetType: 'report', targetId: 'r2', createdAt: ago(2) },
  { id: 'a3', adminId: 'admin-aaaa-1111', action: 'member.suspend',
    targetType: 'profile', targetId: 'u1', createdAt: ago(20) },
  { id: 'a4', adminId: 'admin-bbbb-2222', action: 'content.delete',
    targetType: 'post', targetId: 'p1', createdAt: ago(3) },
];

const blocks: B101BlockRow[] = [
  { blockerId: 'x', blockedId: 'y', createdAt: ago(1) },
  { blockerId: 'y', blockedId: 'x', createdAt: ago(10) },
];

describe('batch102Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch102Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch102Tools).sort());
  });

  it('masks ids and routes', () => {
    expect(maskId('member-aaaa-1111')).toBe('member-a…');
    expect(maskId('short')).toBe('short');
    expect(maskRoute('/feed/123e4567-e89b-12d3-a456-426614174000?x=1'))
      .toBe('/feed/:id');
    expect(maskRoute('/meetups/42')).toBe('/meetups/:id');
  });

  it('ranks error routes with folded ids', () => {
    const summary = summarizeB102ErrorRoutes(errors, NOW)!;
    expect(summary.total).toBe(4);
    expect(summary.routes).toBe(2);
    expect(summary.ranked[0].route).toBe('/feed/:id');
    expect(summary.ranked[0].total).toBe(3);
    expect(summary.ranked[0].last7d).toBe(2);
    expect(summary.ranked[0].prior7d).toBe(1);
    expect(summary.ranked[0].server).toBe(1);
    expect(summarizeB102ErrorRoutes(null, NOW)).toBeNull();
  });

  it('counts repeat-reported members from profile reports only', () => {
    const summary = summarizeB102RepeatReported(reports, NOW)!;
    expect(summary.profileReports).toBe(4);
    expect(summary.members).toBe(2);
    expect(summary.repeat3).toBe(1);
    expect(summary.maxReports).toBe(3);
    expect(summary.openOnRepeat).toBe(2);
    expect(summary.ranked[0].member).toBe('member-a…');
    expect(summary.ranked[0].reasons).toBe(2);
  });

  it('trends report reasons 14d vs prior', () => {
    const summary = summarizeB102ReasonTrend(reports, NOW)!;
    expect(summary.last14).toBe(4);
    expect(summary.prior14).toBe(2);
    expect(summary.direction).toBe('up');
    const spam = summary.rows.find((r) => r.reason === 'spam')!;
    expect(spam.last14).toBe(3);
    expect(spam.open).toBe(3);
  });

  it('summarizes revocations and expired-not-revoked', () => {
    const summary = summarizeB102Revocations(sanctions, NOW)!;
    expect(summary.revoked).toBe(2);
    expect(summary.revoked7d).toBe(1);
    expect(summary.active).toBe(2);
    expect(summary.activePermanent).toBe(1);
    expect(summary.expiredNotRevoked).toBe(1);
    expect(summary.repeatRevokedMembers).toBe(1);
    expect(summary.medianDaysToRevoke).toBe(10);
  });

  it('ranks audit activity per admin with masked ids', () => {
    const summary = summarizeB102AuditByAdmin(audit, NOW)!;
    expect(summary.admins).toBe(2);
    expect(summary.active14d).toBe(2);
    expect(summary.ranked[0].admin).toBe('admin-aa…');
    expect(summary.ranked[0].last14).toBe(2);
    expect(summary.ranked[0].topPrefix).toBe('report 2');
  });

  it('weekly ops keeps unreadable sources null', () => {
    const weekly = summarizeB102WeeklyOps({
      errors, reports, sanctions, audit, blocks,
    }, NOW);
    expect(weekly.errors).toEqual({ thisWeek: 3, priorWeek: 1 });
    expect(weekly.openReports).toBe(4);
    expect(weekly.revokedThisWeek).toBe(1);
    const empty = summarizeB102WeeklyOps({
      errors: null, reports: null, sanctions: null,
      audit: null, blocks: null,
    }, NOW);
    expect(empty.readableSources).toBe(0);
    expect(empty.errors).toBeNull();
  });

  it('admin metrics stay null when tables are unreadable', () => {
    const metrics = summarizeBatch102AdminMetrics({
      errors: null, reports: null, sanctions: null,
      audit: null, blocks: null,
    }, NOW);
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
    const real = summarizeBatch102AdminMetrics({
      errors, reports, sanctions, audit, blocks,
    }, NOW);
    expect(real.b102ErrorRoutesTotal).toBe(4);
    expect(real.b102Repeat3).toBe(1);
    expect(real.b102WeeklyAttention).toBeGreaterThan(0);
  });
});
