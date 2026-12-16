import { describe, expect, it } from 'vitest';
import type { AdminReport, AdminStats } from './adminApi';
import {
  buildCsv, buildDailyTrend, bulkUpdateReportStatus, connectionChecklist,
  filterReportQueue, reportFacets, reportTargetCounts, reportsCsv,
  statsCsv, trendCsv, trendMax,
} from './adminDashboard';

const report = (partial: Partial<AdminReport>): AdminReport => ({
  id: 'r1', reporterId: 'reporter-secret', targetType: 'post', targetId: 'p1',
  reason: 'spam', snapshot: { body: 'buy now' }, status: 'open',
  createdAt: '2026-12-15T01:00:00.000Z', ...partial,
});

describe('admin daily trend', () => {
  it('buckets rows by UTC day and keeps unreadable metrics null', () => {
    const points = buildDailyTrend({
      members: ['2026-12-14T23:00:00.000Z', '2026-12-15T01:00:00.000Z'],
      posts: [],
      meetups: null,
      challenges: ['2026-12-15T02:00:00.000Z'],
      reports: ['2026-12-01T02:00:00.000Z'],
    }, 2, new Date('2026-12-15T12:00:00.000Z'));
    expect(points).toEqual([
      { date: '2026-12-14', members: 1, posts: 0, meetups: null, challenges: 0, reports: 0 },
      { date: '2026-12-15', members: 1, posts: 0, meetups: null, challenges: 1, reports: 0 },
    ]);
    expect(trendMax(points, 'members')).toBe(1);
    expect(trendMax(points, 'meetups')).toBe(0);
  });
});

describe('admin CSV exports', () => {
  it('quotes cells, adds a BOM, and blocks formula injection', () => {
    const csv = buildCsv([['Name', 'Value'], ['=HYPERLINK("x")', 'a,b'], ['@evil', null]]);
    expect(csv.startsWith('﻿Name,Value\r\n')).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")","a,b"`);
    expect(csv).toContain(`'@evil,`);
  });

  it('exports stats and trend with preparing instead of fake zeros', () => {
    expect(statsCsv(
      [{ label: 'Members', value: 3 }, { label: 'Push', value: null }],
      { metric: 'Metric', value: 'Value', preparing: 'Preparing' },
    )).toContain('Push,Preparing');
    const trend = {
      days: 1,
      points: [{ date: '2026-12-15', members: 1, posts: 0, meetups: null, challenges: 0, reports: 0 }],
      unavailable: ['meetups' as const], truncated: false,
    };
    expect(trendCsv(trend, {
      date: 'Date', members: 'Members', posts: 'Posts', meetups: 'Meetups',
      challenges: 'Challenges', reports: 'Reports', preparing: 'Preparing',
    })).toContain('2026-12-15,1,0,Preparing,0,0');
  });

  it('exports reports without reporter ids or snapshots', () => {
    const csv = reportsCsv([report({}), report({ id: 'r2' })], {
      createdAt: 'Created', targetType: 'Type', targetId: 'Target',
      reason: 'Reason', status: 'Status', sameTarget: 'Same target',
    });
    expect(csv).toContain('post,p1,spam,open,2');
    expect(csv).not.toContain('reporter-secret');
    expect(csv).not.toContain('buy now');
  });
});

describe('report queue tools', () => {
  const reports = [
    report({ id: 'r1', createdAt: '2026-12-13T01:00:00.000Z' }),
    report({ id: 'r2', createdAt: '2026-12-15T01:00:00.000Z' }),
    report({
      id: 'r3', targetType: 'profile', targetId: 'u1', reason: 'harassment',
      snapshot: { username: 'mina' }, createdAt: '2026-12-14T01:00:00.000Z',
    }),
  ];

  it('counts same-target reports and lists facets', () => {
    expect(reportTargetCounts(reports).get('post:p1')).toBe(2);
    expect(reportFacets(reports)).toEqual({
      reasons: ['harassment', 'spam'], targetTypes: ['post', 'profile'],
    });
  });

  it('filters by reason, type, and search text', () => {
    expect(filterReportQueue(reports, {
      reason: 'spam', targetType: '', search: '', sort: 'newest',
    }).map((r) => r.id)).toEqual(['r2', 'r1']);
    expect(filterReportQueue(reports, {
      reason: '', targetType: 'profile', search: 'mina', sort: 'newest',
    }).map((r) => r.id)).toEqual(['r3']);
  });

  it('sorts oldest first and most-reported first', () => {
    expect(filterReportQueue(reports, {
      reason: '', targetType: '', search: '', sort: 'oldest',
    }).map((r) => r.id)).toEqual(['r1', 'r3', 'r2']);
    expect(filterReportQueue(reports, {
      reason: '', targetType: '', search: '', sort: 'mostReported',
    }).map((r) => r.id)).toEqual(['r2', 'r1', 'r3']);
  });

  it('bulk-updates one by one and reports partial failure', async () => {
    const seen: string[] = [];
    const result = await bulkUpdateReportStatus(['a', 'b', 'c'], 'resolved', async (id) => {
      seen.push(id);
      if (id === 'b') throw new Error('policy');
    });
    expect(seen).toEqual(['a', 'b', 'c']);
    expect(result).toEqual({ updated: ['a', 'c'], failed: ['b'] });
  });
});

describe('connection checklist', () => {
  it('names null stats as preparing instead of counting them ready', () => {
    const stats = new Proxy({}, {
      get: (_target, key) => (key === 'pushSubscriptions' || key === 'hiddenPosts' || key === 'supportOpen' ? null : 1),
    }) as AdminStats;
    const groups = connectionChecklist(stats);
    const operations = groups.find((g) => g.key === 'operations');
    const social = groups.find((g) => g.key === 'social');
    expect(operations).toMatchObject({
      ready: 15, total: 17, preparing: ['pushSubscriptions', 'supportOpen'],
    });
    expect(social?.preparing).toEqual(['hiddenPosts']);
    expect(groups.find((g) => g.key === 'core')).toMatchObject({ ready: 17, total: 17 });
  });
});
