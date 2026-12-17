import { describe, expect, it } from 'vitest';
import { enBatchLate } from '../../i18n/enBatchLate';
import { koBatchLate } from '../../i18n/koBatchLate';
import {
  summarizeB112AuditAdminDiversity,
  summarizeB112AuditDispersion,
  summarizeB112BlockDispersion,
  summarizeB112BlockMemberDiversity,
  summarizeB112ErrorDispersion,
  summarizeB112ErrorRouteDiversity,
  summarizeB112OpsDispersion,
  summarizeB112OverallDiversity,
  summarizeB112ReportDispersion,
  summarizeB112ReportTargetDiversity,
  summarizeB112SanctionDispersion,
  summarizeB112SanctionMemberDiversity,
  summarizeBatch112AdminMetrics,
} from './batch112Tools';
import type {
  B99AuditRow, B99ErrorRow, B99ReportRow, B99SanctionRow,
} from './batch99Tools';
import type { B101BlockRow } from './batch101Tools';

const NOW = new Date('2026-12-17T12:00:00Z');
const ago = (days: number) => new Date(
  NOW.getTime() - days * 86_400_000).toISOString();
const ahead = (days: number) => new Date(
  NOW.getTime() + days * 86_400_000).toISOString();

const errors: B99ErrorRow[] = [
  { id: 'e1', kind: 'server', message: 'a', appVersion: '1', route: '/feed?x=1', createdAt: ago(1) },
  { id: 'e2', kind: 'server', message: 'b', appVersion: '1', route: '/feed', createdAt: ago(2) },
  { id: 'e3', kind: 'client', message: 'c', appVersion: '1', route: '/feed', createdAt: ago(3) },
  { id: 'e4', kind: 'client', message: 'd', appVersion: '1', route: '/home', createdAt: ago(20) },
];
const blocks: B101BlockRow[] = [
  { blockerId: 'member-alpha-long', blockedId: 'member-beta-long', createdAt: ago(2) },
  { blockerId: 'member-beta-long', blockedId: 'member-alpha-long', createdAt: ago(3) },
  { blockerId: 'member-gamma-long', blockedId: 'member-alpha-long', createdAt: ago(4) },
  { blockerId: 'member-delta-long', blockedId: 'member-alpha-long', createdAt: ago(5) },
];
const reports: B99ReportRow[] = [
  { id: 'r1', targetType: 'post', targetId: 'post-alpha-long', reason: 'spam', status: 'resolved', createdAt: ago(1) },
  { id: 'r2', targetType: 'post', targetId: 'post-alpha-long', reason: 'spam', status: 'resolved', createdAt: ago(20) },
  { id: 'r3', targetType: 'comment', targetId: 'comment-beta-long', reason: 'abuse', status: 'dismissed', createdAt: ago(1) },
  { id: 'r4', targetType: 'post', targetId: 'post-gamma-long', reason: 'spam', status: 'pending', createdAt: ago(2) },
];
const sanctions: B99SanctionRow[] = [
  { id: 's1', userId: 'member-alpha-long', reason: 'secret reason', createdAt: ago(10), suspendedUntil: null, revokedAt: null },
  { id: 's2', userId: 'member-alpha-long', reason: 'secret reason', createdAt: ago(3), suspendedUntil: ahead(4), revokedAt: null },
  { id: 's3', userId: 'member-beta-long', reason: 'x', createdAt: ago(30), suspendedUntil: ago(1), revokedAt: null },
  { id: 's4', userId: 'member-gamma-long', reason: 'x', createdAt: ago(5), suspendedUntil: ahead(60), revokedAt: ago(1) },
];
const audit: B99AuditRow[] = [
  { id: 'a1', adminId: 'admin-one-long', action: 'report.status', targetType: 'report', targetId: 'r1', createdAt: ago(1) },
  { id: 'a2', adminId: 'admin-one-long', action: 'report.status', targetType: 'report', targetId: 'r2', createdAt: ago(2) },
  { id: 'a3', adminId: 'admin-two-long', action: 'system.check', targetType: '', targetId: null, createdAt: ago(20) },
];
const input = { errors, reports, sanctions, audit, blocks };

describe('batch112Tools', () => {
  it('keeps EN/KO batch112 keys in sync', () => {
    expect(Object.keys(enBatchLate.batch112Tools).sort())
      .toEqual(Object.keys(koBatchLate.batch112Tools).sort());
  });

  it('measures error and block dispersion with masking', () => {
    const err = summarizeB112ErrorDispersion(errors, NOW);
    expect(err?.total).toBe(4);
    expect(err?.groups).toBe(2);
    expect(err?.singletonShare).toBe(50);
    // 3/1 split: exp(entropy) is about 1.75 groups.
    expect(err?.effectiveX10).toBe(18);
    expect(err?.ranked[0]).toEqual({ key: '/feed', count: 3 });
    const block = summarizeB112BlockDispersion(blocks, NOW);
    expect(block?.groups).toBe(2);
    expect(block?.blockers).toBe(4);
    expect(JSON.stringify(block)).not.toContain('member-alpha-long');
    expect(summarizeB112ErrorDispersion(null, NOW)).toBeNull();
    expect(summarizeB112BlockDispersion(null, NOW)).toBeNull();
  });

  it('measures report, sanction and audit dispersion', () => {
    const rep = summarizeB112ReportDispersion(reports);
    expect(rep?.groups).toBe(2);
    expect(rep?.open).toBe(1);
    const san = summarizeB112SanctionDispersion(sanctions, NOW);
    expect(san?.groups).toBe(3);
    expect(san?.active).toBe(2);
    expect(JSON.stringify(san)).not.toContain('secret reason');
    const aud = summarizeB112AuditDispersion(audit);
    expect(aud?.groups).toBe(2);
    expect(aud?.admins).toBe(2);
    expect(summarizeB112SanctionDispersion(null, NOW)).toBeNull();
  });

  it('keeps unknown ops signals null in dispersion', () => {
    const ops = summarizeB112OpsDispersion(
      { ...input, errors: null, audit: null }, NOW);
    expect(ops.known).toBe(3);
    expect(ops.unknown).toBe(2);
    expect(ops.effectiveX10).not.toBeNull();
    const none = summarizeB112OpsDispersion(
      { errors: null, reports: null, sanctions: null, audit: null, blocks: null },
      NOW);
    expect(none.known).toBe(0);
    expect(none.effectiveX10).toBeNull();
  });

  it('measures route and member diversity', () => {
    const route = summarizeB112ErrorRouteDiversity(errors);
    expect(route?.distinct).toBe(2);
    expect(route?.diversityShare).toBe(50);
    expect(route?.repeat3Keys).toBe(1);
    const member = summarizeB112BlockMemberDiversity(blocks, NOW);
    expect(member?.blocks).toBe(4);
    expect(member?.distinct).toBe(4);
    expect(member?.total).toBe(8);
    expect(JSON.stringify(member)).not.toContain('member-beta-long');
  });

  it('counts report targets without showing target ids', () => {
    const target = summarizeB112ReportTargetDiversity(reports);
    expect(target?.distinct).toBe(3);
    expect(target?.diversityShare).toBe(75);
    expect(target?.repeatKeys).toBe(1);
    expect(target?.targetTypes).toBe(2);
    expect(JSON.stringify(target)).not.toContain('post-alpha-long');
    expect(JSON.stringify(target)).not.toContain('comment-beta-long');
  });

  it('measures sanction member and audit admin diversity', () => {
    const san = summarizeB112SanctionMemberDiversity(sanctions);
    expect(san?.distinct).toBe(3);
    expect(san?.repeatKeys).toBe(1);
    expect(JSON.stringify(san)).not.toContain('secret reason');
    const admin = summarizeB112AuditAdminDiversity(audit);
    expect(admin?.distinct).toBe(2);
    expect(admin?.diversityShare).toBe(67);
    expect(admin?.actions).toBe(2);
    expect(JSON.stringify(admin)).not.toContain('admin-one-long');
  });

  it('summarizes overall diversity and admin metrics with nulls', () => {
    const overall = summarizeB112OverallDiversity(input, NOW);
    expect(overall.known).toBe(5);
    expect(overall.unknown).toBe(0);
    expect(overall.averageShare).not.toBeNull();
    const metrics = summarizeBatch112AdminMetrics(input, NOW);
    expect(metrics.b112ErrDispGroups).toBe(2);
    expect(metrics.b112RepTargetDistinct).toBe(3);
    expect(metrics.b112OverallUnknown).toBe(0);
    const empty = summarizeBatch112AdminMetrics(
      { errors: null, reports: null, sanctions: null, audit: null, blocks: null },
      NOW);
    expect(Object.values(empty).every((v) => v === null)).toBe(true);
  });
});
