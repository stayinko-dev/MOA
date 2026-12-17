import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB109AuditNoTarget, summarizeB109BlockAgeSpread,
  summarizeB109NewErrorRoutes, summarizeB109OldOpenQueue,
  summarizeB109OpsSignalTrend, summarizeB109SanctionExpiryTrend,
  summarizeBatch109AdminMetrics,
} from './batch109Tools';
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import type { B101BlockRow } from './batch101Tools';

const NOW = new Date('2026-12-17T12:00:00Z');
const ago = (days: number) => new Date(
  NOW.getTime() - days * 86_400_000).toISOString();

const errors: B99ErrorRow[] = [
  { id: 'e1', kind: 'server', message: 'a', appVersion: '1', route: '/new?x=1', createdAt: ago(1) },
  { id: 'e2', kind: 'client', message: 'b', appVersion: '1', route: '/new', createdAt: ago(3) },
  { id: 'e3', kind: 'client', message: 'c', appVersion: '1', route: '/feed', createdAt: ago(2) },
  { id: 'e4', kind: 'client', message: 'd', appVersion: '1', route: '/feed', createdAt: ago(40) },
];
const blocks: B101BlockRow[] = [
  { blockerId: 'member-alpha-long', blockedId: 'member-beta-long', createdAt: ago(2) },
  { blockerId: 'member-beta-long', blockedId: 'member-alpha-long', createdAt: ago(20) },
  { blockerId: 'member-gamma-long', blockedId: 'member-alpha-long', createdAt: ago(100) },
  { blockerId: 'member-delta-long', blockedId: 'member-alpha-long', createdAt: ago(400) },
];
const reports: B99ReportRow[] = [
  { id: 'r1', targetType: 'post', targetId: 'post-alpha-long', reason: 'spam', status: 'open', createdAt: ago(40) },
  { id: 'r2', targetType: 'post', targetId: 'post-beta-long', reason: 'abuse', status: 'reviewing', createdAt: ago(10) },
  { id: 'r3', targetType: 'post', targetId: 'post-gamma-long', reason: 'spam', status: 'open', createdAt: ago(1) },
  { id: 'r4', targetType: 'post', targetId: 'post-delta-long', reason: 'spam', status: 'resolved', createdAt: ago(50) },
];
const sanctions: B99SanctionRow[] = [
  { id: 's1', userId: 'member-alpha-long', reason: 'x', createdAt: ago(1), suspendedUntil: ago(-3), revokedAt: null },
  { id: 's2', userId: 'member-beta-long', reason: 'x', createdAt: ago(2), suspendedUntil: ago(-20), revokedAt: null },
  { id: 's3', userId: 'member-gamma-long', reason: 'x', createdAt: ago(3), suspendedUntil: ago(2), revokedAt: null },
  { id: 's4', userId: 'member-delta-long', reason: 'x', createdAt: ago(4), suspendedUntil: null, revokedAt: null },
];
const audit: B99AuditRow[] = [
  { id: 'a1', adminId: 'admin-one', action: 'report.status', targetType: 'report', targetId: 'r1', createdAt: ago(1) },
  { id: 'a2', adminId: 'admin-one', action: 'system.note', targetType: '', targetId: null, createdAt: ago(2) },
  { id: 'a3', adminId: 'admin-two', action: 'system.check', targetType: '', targetId: null, createdAt: ago(20) },
];

describe('batch109Tools', () => {
  it('EN/KO keys match', () => {
    expect(Object.keys(enBatchLate.batch109Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch109Tools).sort());
  });
  it('new error routes are first seen within 14d of loaded rows', () => {
    const s = summarizeB109NewErrorRoutes(errors, NOW)!;
    expect(s.freshRoutes).toBe(1);
    expect(s.freshErrors).toBe(2);
    expect(s.freshServer).toBe(1);
    expect(s.ranked[0].route).toBe('/new');
    expect(summarizeB109NewErrorRoutes(null, NOW)).toBeNull();
  });
  it('block age spread buckets readable rows', () => {
    const s = summarizeB109BlockAgeSpread(blocks, NOW)!;
    expect(s.total).toBe(4);
    expect(s.week).toBe(1);
    expect(s.month).toBe(1);
    expect(s.older).toBe(1);
    expect(s.oldestDays).toBe(400);
    expect(summarizeB109BlockAgeSpread(null, NOW)).toBeNull();
  });
  it('old open queue is oldest first with masked targets', () => {
    const s = summarizeB109OldOpenQueue(reports, NOW)!;
    expect(s.open).toBe(3);
    expect(s.old).toBe(2);
    expect(s.bucket30).toBe(1);
    expect(s.oldestDays).toBe(40);
    expect(s.ranked[0].days).toBe(40);
    expect(s.ranked[0].id).not.toContain('post-alpha-long');
    expect(summarizeB109OldOpenQueue(null, NOW)).toBeNull();
  });
  it('sanction expiry trend splits upcoming and expired', () => {
    const s = summarizeB109SanctionExpiryTrend(sanctions, NOW)!;
    expect(s.active).toBe(3);
    expect(s.permanent).toBe(1);
    expect(s.next7d).toBe(1);
    expect(s.next30d).toBe(2);
    expect(s.expired7d).toBe(1);
    expect(summarizeB109SanctionExpiryTrend(null, NOW)).toBeNull();
  });
  it('audit rows without a target are counted by group', () => {
    const s = summarizeB109AuditNoTarget(audit, NOW)!;
    expect(s.noTarget).toBe(2);
    expect(s.recent).toBe(1);
    expect(s.prior).toBe(1);
    expect(s.ranked[0]).toEqual({ group: 'system', count: 2 });
    expect(summarizeB109AuditNoTarget(null, NOW)).toBeNull();
  });
  it('ops signal trend keeps unreadable signals null', () => {
    const s = summarizeB109OpsSignalTrend({
      errors, reports, sanctions, audit, blocks: null,
    }, NOW);
    expect(s.known).toBe(4);
    expect(s.unknown).toBe(1);
    expect(s.signals.find((x) => x.key === 'blocks')?.recent).toBeNull();
  });
  it('admin metrics stay null when nothing can be read', () => {
    const empty = summarizeBatch109AdminMetrics({
      errors: null, reports: null, sanctions: null, audit: null, blocks: null,
    }, NOW);
    expect(Object.values(empty).every((v) => v === null)).toBe(true);
    const live = summarizeBatch109AdminMetrics({
      errors, reports, sanctions, audit, blocks,
    }, NOW);
    expect(live.b109ErrFreshRoutes).toBe(1);
    expect(live.b109RepOldQueue).toBe(2);
    expect(live.b109OpsKnown).toBe(5);
  });
});
