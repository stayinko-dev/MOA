import { describe, expect, it } from 'vitest';
import {
  fillInviteShareText, recentInviteRows, summarizeAdminInviteMetrics,
  summarizeInviteHistory, type InviteRow,
} from './inviteTools';

describe('invite share copy', () => {
  it('fills meetup details into the template', () => {
    const text = fillInviteShareText(
      '모임에 초대해요: {name}\n{when}\n{where}\nMOAFANS에서 함께해요.',
      {
        name: '토요일 아침 독서',
        when: '12월 20일 오전 10:00',
        where: '연남 북라운지',
      },
    );
    expect(text).toBe(
      '모임에 초대해요: 토요일 아침 독서\n12월 20일 오전 10:00\n연남 북라운지\nMOAFANS에서 함께해요.',
    );
  });

  it('drops lines whose details are missing instead of dangling labels', () => {
    const text = fillInviteShareText(
      'Join my group: {name}\n{topic}\n{when}\nJoin us on MOAFANS.',
      { name: 'Han River Runners', topic: 'Running', when: null },
    );
    expect(text).toBe('Join my group: Han River Runners\nRunning\nJoin us on MOAFANS.');
    expect(fillInviteShareText('{name}\n· {where}', { name: 'A', where: '' }))
      .toBe('A');
  });
});

const now = new Date('2026-12-15T12:00:00.000Z');
const rows: InviteRow[] = [
  { createdAt: '2026-12-15T09:00:00.000Z', communityId: 'c1' },
  { createdAt: '2026-12-10T09:00:00.000Z', communityId: null },
  { createdAt: '2026-11-25T09:00:00.000Z', communityId: 'c2' },
  { createdAt: '2026-10-01T09:00:00.000Z', communityId: null },
  { createdAt: 'not-a-date', communityId: null },
];

describe('invite history', () => {
  it('summarizes totals, recent windows, and link kind', () => {
    expect(summarizeInviteHistory(rows, now)).toEqual({
      total: 5, last7d: 2, last30d: 3, communityLinked: 2, friendOnly: 3,
    });
    expect(summarizeInviteHistory([], now)).toEqual({
      total: 0, last7d: 0, last30d: 0, communityLinked: 0, friendOnly: 0,
    });
  });

  it('lists the most recent invites first, capped', () => {
    expect(recentInviteRows(rows, 2).map((row) => row.createdAt)).toEqual([
      '2026-12-15T09:00:00.000Z', '2026-12-10T09:00:00.000Z',
    ]);
  });
});

describe('admin invite metrics', () => {
  it('counts distinct inviters without exposing pairs', () => {
    const metrics = summarizeAdminInviteMetrics([
      { createdAt: '2026-12-14T09:00:00.000Z', communityId: 'c1', referrerId: 'a' },
      { createdAt: '2026-12-13T09:00:00.000Z', communityId: null, referrerId: 'a' },
      { createdAt: '2026-11-20T09:00:00.000Z', communityId: null, referrerId: 'b' },
    ], now);
    expect(metrics).toEqual({
      total: 3, last7d: 2, last30d: 3,
      communityLinked: 1, friendOnly: 2, distinctInviters: 2,
    });
  });
});
