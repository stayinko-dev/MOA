import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  sanitizeVersion, summarizeB103AuditActions, summarizeB103BlockTrend,
  summarizeB103ErrorVersions, summarizeB103MonthlyOps,
  summarizeB103SanctionDurations, summarizeB103TargetTrend,
  summarizeBatch103AdminMetrics,
} from './batch103Tools';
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
  { id: 'e2', kind: 'server', message: 'b', appVersion: '1.2.0',
    route: '/meetups', createdAt: ago(2) },
  { id: 'e3', kind: 'client', message: 'c', appVersion: '1.1.0',
    route: '/feed', createdAt: ago(10) },
  { id: 'e4', kind: 'client', message: 'd', appVersion: 'weird version!',
    route: '/feed', createdAt: ago(3) },
];

const reports: B99ReportRow[] = [
  { id: 'r1', targetType: 'profile', targetId: 'm1',
    reason: 'spam', status: 'open', createdAt: ago(1) },
  { id: 'r2', targetType: 'profile', targetId: 'm1',
    reason: 'abuse', status: 'reviewing', createdAt: ago(5) },
  { id: 'r3', targetType: 'post', targetId: 'p1',
    reason: 'spam', status: 'open', createdAt: ago(2) },
  { id: 'r4', targetType: 'post', targetId: 'p2',
    reason: 'abuse', status: 'resolved', createdAt: ago(20) },
];

const sanctions: B99SanctionRow[] = [
  { id: 's1', userId: 'u1', reason: 'spam', createdAt: ago(10),
    suspendedUntil: ago(3), revokedAt: null },
  { id: 's2', userId: 'u2', reason: 'spam', createdAt: ago(3),
    suspendedUntil: ago(-27), revokedAt: null },
  { id: 's3', userId: 'u3', reason: 'abuse', createdAt: ago(40),
    suspendedUntil: null, revokedAt: ago(5) },
  { id: 's4', userId: 'u4', reason: 'abuse', createdAt: ago(20),
    suspendedUntil: ago(25), revokedAt: null },
];

const audit: B99AuditRow[] = [
  { id: 'a1', adminId: 'admin-1', action: 'report.status',
    targetType: 'report', targetId: 'r1', createdAt: ago(1) },
  { id: 'a2', adminId: 'admin-2', action: 'report.status',
    targetType: 'report', targetId: 'r2', createdAt: ago(2) },
  { id: 'a3', adminId: 'admin-1', action: 'member.suspend',
    targetType: 'profile', targetId: 'u1', createdAt: ago(20) },
];

const blocks: B101BlockRow[] = [
  { blockerId: 'x', blockedId: 'y', createdAt: ago(1) },
  { blockerId: 'y', blockedId: 'x', createdAt: ago(2) },
  { blockerId: 'z', blockedId: 'y', createdAt: ago(20) },
];

describe('batch103Tools', () => {
  it('keeps EN/KO keys in parity', () => {
    expect(Object.keys(enBatchLate.batch103Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch103Tools).sort());
  });

  it('sanitizes version strings', () => {
    expect(sanitizeVersion('1.2.0')).toBe('1.2.0');
    expect(sanitizeVersion('weird version!')).toBe('');
    expect(sanitizeVersion('')).toBe('');
  });

  it('summarizes errors by version with unknown folded', () => {
    const summary = summarizeB103ErrorVersions(errors, NOW)!;
    expect(summary.total).toBe(4);
    expect(summary.versions).toBe(2);
    expect(summary.unknown).toBe(1);
    expect(summary.topShare).toBe(50);
    expect(summary.ranked[0].version).toBe('1.2.0');
    expect(summarizeB103ErrorVersions(null, NOW)).toBeNull();
  });

  it('summarizes block trend and mutual pairs', () => {
    const summary = summarizeB103BlockTrend(blocks, NOW)!;
    expect(summary.last14).toBe(2);
    expect(summary.prior14).toBe(1);
    expect(summary.mutualPairs).toBe(1);
    expect(summary.blocked14d).toBe(2);
    expect(summarizeB103BlockTrend(null, NOW)).toBeNull();
  });

  it('summarizes report target trend', () => {
    const summary = summarizeB103TargetTrend(reports, NOW)!;
    expect(summary.kinds).toBe(2);
    expect(summary.last14).toBe(3);
    expect(summary.rows[0].targetType).toBe('profile');
    expect(summary.rows[0].share14d).toBe(67);
    expect(summarizeB103TargetTrend(null, NOW)).toBeNull();
  });

  it('summarizes sanction duration distribution', () => {
    const summary = summarizeB103SanctionDurations(sanctions, NOW)!;
    expect(summary.total).toBe(4);
    expect(summary.permanent).toBe(1);
    expect(summary.invalid).toBe(1);
    expect(summary.finite).toBe(2);
    expect(summary.rows.find((r) => r.id === 'd7')?.count).toBe(1);
    expect(summary.rows.find((r) => r.id === 'd30')?.count).toBe(1);
    expect(summarizeB103SanctionDurations(null, NOW)).toBeNull();
  });

  it('ranks audit actions', () => {
    const summary = summarizeB103AuditActions(audit, NOW)!;
    expect(summary.actions).toBe(2);
    expect(summary.ranked[0].action).toBe('report.status');
    expect(summary.ranked[0].admins).toBe(2);
    expect(summarizeB103AuditActions(null, NOW)).toBeNull();
  });

  it('keeps unreadable monthly sources null in metrics', () => {
    const monthly = summarizeB103MonthlyOps({
      errors, reports, sanctions, audit, blocks: null,
    }, NOW);
    expect(monthly.blocks).toBeNull();
    expect(monthly.readableSources).toBe(4);
    const metrics = summarizeBatch103AdminMetrics({
      errors: null, reports: null, sanctions: null,
      audit: null, blocks: null,
    }, NOW);
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
    const real = summarizeBatch103AdminMetrics({
      errors, reports, sanctions, audit, blocks,
    }, NOW);
    expect(real.b103ErrVerTotal).toBe(4);
    expect(real.b103MonthlyAttention).toBeGreaterThan(0);
  });
});
