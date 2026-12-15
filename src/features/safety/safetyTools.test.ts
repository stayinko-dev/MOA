import { describe, expect, it } from 'vitest';
import type { BlockedMember, MyReport } from './safetyApi';
import {
  filterBlockedMembers, parseReportReason, summarizeAdminSafetyMetrics,
  summarizeMyReports,
} from './safetyTools';

const blocked: BlockedMember[] = [
  { id: '1', displayName: 'Mina', username: 'mina', blockedAt: '2026-12-10T00:00:00Z' },
  { id: '2', displayName: '준호', username: 'junho', blockedAt: '2026-12-14T00:00:00Z' },
  // Profile hidden by the block itself: no name to search or sort by.
  { id: '3', displayName: '', username: '', blockedAt: '2026-12-12T00:00:00Z' },
];

describe('filterBlockedMembers', () => {
  it('sorts recently blocked first by default order', () => {
    expect(filterBlockedMembers(blocked, '', 'recent').map((m) => m.id))
      .toEqual(['2', '3', '1']);
  });

  it('sorts by name and keeps unnamed members listed', () => {
    expect(filterBlockedMembers(blocked, '', 'name').map((m) => m.id))
      .toEqual(['3', '1', '2']);
  });

  it('searches name and username, with or without @', () => {
    expect(filterBlockedMembers(blocked, 'min', 'recent').map((m) => m.id))
      .toEqual(['1']);
    expect(filterBlockedMembers(blocked, '@JUNHO', 'recent').map((m) => m.id))
      .toEqual(['2']);
    expect(filterBlockedMembers(blocked, '준', 'recent').map((m) => m.id))
      .toEqual(['2']);
    expect(filterBlockedMembers(blocked, 'nobody', 'recent')).toEqual([]);
  });
});

describe('parseReportReason', () => {
  it('recovers the category from "category: detail"', () => {
    expect(parseReportReason('spam: buy followers')).toBe('spam');
    expect(parseReportReason('harassment')).toBe('harassment');
    expect(parseReportReason('Scam: wire money')).toBe('scam');
  });

  it('reads unknown or free-text reasons as other', () => {
    expect(parseReportReason('')).toBe('other');
    expect(parseReportReason('they were rude to me')).toBe('other');
  });
});

describe('summarizeMyReports', () => {
  it('splits pending from closed', () => {
    const reports = [
      { status: 'open' }, { status: 'reviewing' },
      { status: 'resolved' }, { status: 'dismissed' },
    ] as MyReport[];
    expect(summarizeMyReports(reports))
      .toEqual({ total: 4, pending: 2, closed: 2 });
    expect(summarizeMyReports([]))
      .toEqual({ total: 0, pending: 0, closed: 0 });
  });
});

describe('summarizeAdminSafetyMetrics', () => {
  const now = new Date('2026-12-15T12:00:00Z').getTime();

  it('aggregates windows, closure, and top reason from real rows', () => {
    const metrics = summarizeAdminSafetyMetrics([
      { reason: 'spam: a', status: 'open', createdAt: '2026-12-15T00:00:00Z' },
      { reason: 'spam: b', status: 'resolved', createdAt: '2026-12-14T00:00:00Z' },
      { reason: 'scam', status: 'reviewing', createdAt: '2026-12-01T00:00:00Z' },
      { reason: 'other', status: 'dismissed', createdAt: '2026-11-01T00:00:00Z' },
    ], now);
    expect(metrics).toEqual({
      total: 4, last7d: 2, pending: 2, closed: 2,
      closedRate: 0.5, topReasonCount: 2,
    });
  });

  it('keeps closure rate null with no reports instead of fake zero', () => {
    expect(summarizeAdminSafetyMetrics([], now)).toEqual({
      total: 0, last7d: 0, pending: 0, closed: 0,
      closedRate: null, topReasonCount: 0,
    });
  });
});
