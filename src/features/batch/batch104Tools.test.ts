import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB104AuditTargets, summarizeB104ErrorKinds,
  summarizeB104HandlingStatus, summarizeB104QuarterlyOps,
  summarizeB104Reporters, summarizeB104SanctionMembers,
  summarizeBatch104AdminMetrics, type B104ReporterRow,
} from './batch104Tools';
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import type { B101BlockRow } from './batch101Tools';

const NOW = new Date('2026-12-17T12:00:00Z');
const ago = (days: number) => new Date(
  NOW.getTime() - days * 86_400_000).toISOString();

const errors: B99ErrorRow[] = [
  { id: 'e1', kind: 'client', message: 'a', appVersion: '1.2.0',
    route: '/feed', createdAt: ago(1) },
  { id: 'e2', kind: 'client', message: 'b', appVersion: '1.2.0',
    route: '/meetups', createdAt: ago(2) },
  { id: 'e3', kind: 'server', message: 'c', appVersion: '1.1.0',
    route: '/feed', createdAt: ago(10) },
  { id: 'e4', kind: '', message: 'd', appVersion: '1.1.0',
    route: '/feed', createdAt: ago(3) },
];

const reporterRows: B104ReporterRow[] = [
  { id: 'r1', reporterId: 'reporter-alpha-secret', targetType: 'post',
    status: 'open', createdAt: ago(1) },
  { id: 'r2', reporterId: 'reporter-alpha-secret', targetType: 'post',
    status: 'reviewing', createdAt: ago(2) },
  { id: 'r3', reporterId: 'reporter-alpha-secret', targetType: 'profile',
    status: 'resolved', createdAt: ago(20) },
  { id: 'r4', reporterId: 'reporter-beta-secret', targetType: 'comment',
    status: 'open', createdAt: ago(1) },
];

const reports: B99ReportRow[] = [
  { id: 'r1', targetType: 'profile', targetId: 'm1',
    reason: 'spam', status: 'open', createdAt: ago(10) },
  { id: 'r2', targetType: 'profile', targetId: 'm1',
    reason: 'abuse', status: 'reviewing', createdAt: ago(2) },
  { id: 'r3', targetType: 'post', targetId: 'p1',
    reason: 'spam', status: 'resolved', createdAt: ago(5) },
  { id: 'r4', targetType: 'post', targetId: 'p2',
    reason: 'abuse', status: 'dismissed', createdAt: ago(20) },
  { id: 'r5', targetType: 'post', targetId: 'p3',
    reason: 'spam', status: 'weird', createdAt: ago(1) },
];

const sanctions: B99SanctionRow[] = [
  { id: 's1', userId: 'member-alpha-long-id', reason: 'spam',
    createdAt: ago(10), suspendedUntil: ago(-20), revokedAt: null },
  { id: 's2', userId: 'member-alpha-long-id', reason: 'spam',
    createdAt: ago(40), suspendedUntil: null, revokedAt: ago(5) },
  { id: 's3', userId: 'member-beta-long-id', reason: 'abuse',
    createdAt: ago(3), suspendedUntil: null, revokedAt: null },
];

const audit: B99AuditRow[] = [
  { id: 'a1', adminId: 'admin-1', action: 'report.status',
    targetType: 'report', targetId: 'r1', createdAt: ago(1) },
  { id: 'a2', adminId: 'admin-2', action: 'report.status',
    targetType: 'report', targetId: 'r2', createdAt: ago(2) },
  { id: 'a3', adminId: 'admin-1', action: 'member.suspend',
    targetType: 'profile', targetId: 'u1', createdAt: ago(20) },
  { id: 'a4', adminId: 'admin-1', action: 'misc',
    targetType: '', targetId: null, createdAt: ago(1) },
];

const blocks: B101BlockRow[] = [
  { blockerId: 'u1', blockedId: 'u2', createdAt: ago(5) },
  { blockerId: 'u3', blockedId: 'u4', createdAt: ago(100) },
];

describe('batch104 tools', () => {
  it('keeps EN/KO batch104 keys in parity', () => {
    expect(Object.keys(enBatchLate.batch104Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch104Tools).sort());
  });

  it('ranks error kinds with trend and unknown folded out', () => {
    const result = summarizeB104ErrorKinds(errors, NOW)!;
    expect(result.total).toBe(4);
    expect(result.kinds).toBe(2);
    expect(result.unknown).toBe(1);
    expect(result.ranked[0]).toMatchObject({
      kind: 'client', total: 2, share: 50, last7d: 2, prior7d: 0,
      direction: 'new', routes: 2, versions: 1,
    });
    expect(summarizeB104ErrorKinds(null, NOW)).toBeNull();
  });

  it('counts reporters without exposing reporter ids', () => {
    const result = summarizeB104Reporters(reporterRows, NOW)!;
    expect(result.reporters).toBe(2);
    expect(result.repeat3).toBe(1);
    expect(result.maxReports).toBe(3);
    expect(result.topShare).toBe(75);
    expect(result.open).toBe(3);
    expect(JSON.stringify(result)).not.toContain('reporter-alpha');
    expect(summarizeB104Reporters(null, NOW)).toBeNull();
  });

  it('summarizes handling status and open aging', () => {
    const result = summarizeB104HandlingStatus(reports, NOW)!;
    expect(result).toMatchObject({
      total: 5, open: 1, reviewing: 1, resolved: 1, dismissed: 1,
      other: 1, handledShare: 40, open1to3d: 1, openOver7d: 1,
      oldestOpenDays: 10,
    });
    expect(summarizeB104HandlingStatus(null, NOW)).toBeNull();
  });

  it('ranks sanctioned members with shortened ids', () => {
    const result = summarizeB104SanctionMembers(sanctions, NOW)!;
    expect(result.members).toBe(2);
    expect(result.repeat).toBe(1);
    expect(result.activeMembers).toBe(2);
    expect(result.permanentMembers).toBe(2);
    expect(result.ranked[0].member).toBe('member-a…');
    expect(JSON.stringify(result)).not.toContain('member-alpha-long-id');
    expect(summarizeB104SanctionMembers(null, NOW)).toBeNull();
  });

  it('summarizes audit target types', () => {
    const result = summarizeB104AuditTargets(audit, NOW)!;
    expect(result.kinds).toBe(2);
    expect(result.unknown).toBe(1);
    expect(result.ranked[0]).toMatchObject({
      targetType: 'report', total: 2, share: 50, admins: 2, targets: 2,
    });
    expect(summarizeB104AuditTargets(null, NOW)).toBeNull();
  });

  it('keeps unreadable quarterly sources null', () => {
    const result = summarizeB104QuarterlyOps({
      errors, reports, sanctions, audit, blocks: null,
    }, NOW);
    expect(result.errors).toEqual({ thisQuarter: 4, priorQuarter: 0 });
    expect(result.blocks).toBeNull();
    expect(result.openReports).toBe(2);
    expect(result.readableSources).toBe(4);
  });

  it('admin metrics stay null when nothing is readable', () => {
    const metrics = summarizeBatch104AdminMetrics({
      errors: null, reports: null, reporterRows: null,
      sanctions: null, audit: null, blocks: null,
    }, NOW);
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
    const real = summarizeBatch104AdminMetrics({
      errors, reports, reporterRows, sanctions, audit, blocks,
    }, NOW);
    expect(real.b104ErrKindTotal).toBe(4);
    expect(real.b104ReporterReporters).toBe(2);
    expect(real.b104HandlingOpen).toBe(2);
    expect(real.b104SanctionMembers).toBe(2);
    expect(real.b104QuarterErrors).toBe(4);
  });
});
