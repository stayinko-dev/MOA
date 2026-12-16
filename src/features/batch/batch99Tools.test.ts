import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  filterB99Audit, maskSensitive, summarizeB99Audit,
  summarizeB99ContentQueue, summarizeB99Errors, summarizeB99Probes,
  summarizeB99Sanctions, summarizeB99Security,
  summarizeBatch99AdminMetrics,
  type B99AuditRow, type B99ErrorRow, type B99ReportRow,
  type B99SanctionRow,
} from './batch99Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const ago = (days: number) => new Date(
  NOW.getTime() - days * 86_400_000).toISOString();

const errors: B99ErrorRow[] = [
  { id: '1', kind: 'error', message: 'boom a@b.com 010-1234-5678', route: '/feed?x=1', appVersion: '1', createdAt: ago(0.5) },
  { id: '2', kind: 'error', message: 'boom a@b.com 010-1234-5678', route: '/feed', appVersion: '1', createdAt: ago(2) },
  { id: '3', kind: 'server', message: 'db down', route: '/api', appVersion: '1', createdAt: ago(9) },
];
const audit: B99AuditRow[] = [
  { id: '1', adminId: 'a1', action: 'member.suspend', targetType: 'profile', targetId: 'u1', createdAt: ago(1) },
  { id: '2', adminId: 'a2', action: 'content.delete', targetType: 'post', targetId: 'p1', createdAt: ago(3) },
  { id: '3', adminId: 'a1', action: 'member.unsuspend', targetType: 'profile', targetId: 'u1', createdAt: ago(20) },
];
const reports: B99ReportRow[] = [
  { id: '1', targetType: 'post', targetId: 'p1', reason: 'spam', status: 'open', createdAt: ago(5) },
  { id: '2', targetType: 'post', targetId: 'p1', reason: 'spam', status: 'reviewing', createdAt: ago(1) },
  { id: '3', targetType: 'profile', targetId: 'u9', reason: 'abuse', status: 'open', createdAt: ago(2) },
  { id: '4', targetType: 'post', targetId: 'p2', reason: 'spam', status: 'resolved', createdAt: ago(1) },
];
const sanctions: B99SanctionRow[] = [
  { id: '1', userId: 'u1', reason: 'spam', createdAt: ago(10), suspendedUntil: null, revokedAt: null },
  { id: '2', userId: 'u1', reason: 'spam', createdAt: ago(2), suspendedUntil: ago(-3), revokedAt: null },
  { id: '3', userId: 'u2', reason: 'abuse', createdAt: ago(30), suspendedUntil: ago(1), revokedAt: ago(1) },
];

describe('batch99 admin error/security/audit tools', () => {
  it('keeps EN/KO batch99 keys in parity', () => {
    expect(Object.keys(ko.batch99Tools).sort())
      .toEqual(Object.keys(en.batch99Tools).sort());
  });

  it('masks sensitive text in error messages', () => {
    expect(maskSensitive('mail a@b.com tel 010-1234-5678'))
      .toBe('mail [email] tel [number]');
    expect(maskSensitive('id 123e4567-e89b-12d3-a456-426614174000'))
      .toContain('[id]');
  });

  it('summarizes errors by kind, recency and masked frequency', () => {
    const summary = summarizeB99Errors(errors, NOW)!;
    expect(summary.last24h).toBe(1);
    expect(summary.last7d).toBe(2);
    expect(summary.server).toBe(1);
    expect(summary.topMessages[0].count).toBe(2);
    expect(summary.topMessages[0].key).not.toContain('@');
    expect(summary.topRoutes[0]).toEqual({ key: '/feed', count: 2 });
    expect(summarizeB99Errors(null, NOW)).toBeNull();
  });

  it('marks security lines ok, attention or unknown honestly', () => {
    const lines = summarizeB99Security({
      openReports: 3, reviewingReports: 1, blocks: null,
      activeSanctions: 2, errors24h: 0, auditReadable: true,
      sanctionsReadable: false, errorsReadable: null,
    });
    const byKey = Object.fromEntries(lines.map((l) => [l.key, l.status]));
    expect(byKey.openReports).toBe('attention');
    expect(byKey.blocks).toBe('unknown');
    expect(byKey.errors24h).toBe('ok');
    expect(byKey.sanctionsReadable).toBe('attention');
    expect(byKey.errorsReadable).toBe('unknown');
  });

  it('filters and summarizes the audit log', () => {
    expect(filterB99Audit(audit, 'member.', '').map((r) => r.id))
      .toEqual(['1', '3']);
    expect(filterB99Audit(audit, '', 'post').map((r) => r.id)).toEqual(['2']);
    const summary = summarizeB99Audit(audit, NOW)!;
    expect(summary.last7d).toBe(2);
    expect(summary.admins).toBe(2);
    expect(summarizeB99Audit(null, NOW)).toBeNull();
  });

  it('groups the content queue by target with repeat counts', () => {
    const queue = summarizeB99ContentQueue(reports, NOW)!;
    expect(queue.openReports).toBe(3);
    expect(queue.openTargets).toBe(2);
    expect(queue.repeatTargets).toBe(1);
    expect(queue.oldestOpenDays).toBe(5);
    expect(queue.queue[0].targetId).toBe('p1');
    expect(queue.queue[0].reviewing).toBe(true);
  });

  it('summarizes sanctions and profile report load', () => {
    const summary = summarizeB99Sanctions(sanctions, reports, NOW)!;
    expect(summary.active).toBe(2);
    expect(summary.activeMembers).toBe(1);
    expect(summary.permanent).toBe(1);
    expect(summary.expiring7d).toBe(1);
    expect(summary.repeatMembers).toBe(1);
    expect(summary.profileReports).toBe(1);
    expect(summarizeB99Sanctions(null, reports, NOW)).toBeNull();
  });

  it('estimates master SQL from table readability', () => {
    const probes = [
      { id: 'a', table: 'client_errors', readable: true },
      { id: 'b', table: 'profiles', readable: true },
      { id: 'c', table: 'payments', readable: false },
    ];
    const summary = summarizeB99Probes(probes);
    expect(summary.readable).toBe(2);
    expect(summary.unreadable).toEqual(['payments']);
    expect(summary.masterLikelyApplied).toBe(false);
  });

  it('keeps unreadable admin metrics null, never fake zero', () => {
    const metrics = summarizeBatch99AdminMetrics({
      errors: null, audit: null, reports: null, sanctions: null,
      blocks: null, probes: [],
    }, NOW);
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
    const real = summarizeBatch99AdminMetrics({
      errors, audit, reports, sanctions, blocks: 4,
      probes: [{ id: 'x', table: 'profiles', readable: true }],
    }, NOW);
    expect(real.b99Errors24h).toBe(1);
    expect(real.b99QueueTargets).toBe(2);
    expect(real.b99TablesReadable).toBe(1);
  });
});
