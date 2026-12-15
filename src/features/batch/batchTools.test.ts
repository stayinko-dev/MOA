import { describe, expect, it } from 'vitest';
import {
  buildMySchedule, recommendMembers, scheduleCalendar, sortComments,
  summarizeBatchAdminMetrics, summarizeMyComments,
  type MemberCandidate,
} from './batchTools';

describe('sortComments', () => {
  const comments = [
    { id: 'a', createdAt: '2026-12-10T00:00:00Z', replies: [] },
    {
      id: 'b', createdAt: '2026-12-12T00:00:00Z',
      replies: [{ createdAt: '2026-12-12T01:00:00Z' }],
    },
    {
      id: 'c', createdAt: '2026-12-11T00:00:00Z',
      replies: [
        { createdAt: '2026-12-11T01:00:00Z' },
        { createdAt: '2026-12-11T02:00:00Z' },
      ],
    },
  ];
  it('sorts oldest, newest, and most discussed', () => {
    expect(sortComments(comments, 'oldest').map((c) => c.id))
      .toEqual(['a', 'c', 'b']);
    expect(sortComments(comments, 'newest').map((c) => c.id))
      .toEqual(['b', 'c', 'a']);
    expect(sortComments(comments, 'discussed').map((c) => c.id))
      .toEqual(['c', 'b', 'a']);
  });
  it('does not mutate the input', () => {
    sortComments(comments, 'newest');
    expect(comments.map((c) => c.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('summarizeMyComments', () => {
  it('counts comments, replies, and distinct posts', () => {
    expect(summarizeMyComments([
      { id: '1', postId: 'p1', parentId: null, body: '', createdAt: '', postBody: '' },
      { id: '2', postId: 'p1', parentId: '1', body: '', createdAt: '', postBody: '' },
      { id: '3', postId: 'p2', parentId: null, body: '', createdAt: '', postBody: '' },
    ])).toEqual({ total: 3, replies: 1, posts: 2 });
  });
});

describe('recommendMembers', () => {
  const candidate = (patch: Partial<MemberCandidate>): MemberCandidate => ({
    id: 'x', username: 'x', displayName: 'X', city: '',
    interests: [], visibility: 'public', recentPosts: 0, ...patch,
  });
  const me = { id: 'me', interests: ['Books', 'Running'], city: 'Seoul' };

  it('requires a real shared signal and ranks interests first', () => {
    const ranked = recommendMembers([
      candidate({ id: 'none', interests: ['Cooking'], city: 'Busan', recentPosts: 9 }),
      candidate({ id: 'city', city: 'seoul' }),
      candidate({ id: 'both', interests: ['Books', 'Running'], city: 'Seoul' }),
      candidate({ id: 'one', interests: ['Books'], recentPosts: 3 }),
    ], me, new Set());
    expect(ranked.map((m) => m.id)).toEqual(['both', 'one', 'city']);
    expect(ranked[0].sharedInterests).toEqual(['Books', 'Running']);
    expect(ranked[0].sameCity).toBe(true);
  });

  it('excludes self, followed, blocked, and duplicates', () => {
    const ranked = recommendMembers([
      candidate({ id: 'me', interests: ['Books'] }),
      candidate({ id: 'followed', interests: ['Books'] }),
      candidate({ id: 'dup', interests: ['Books'] }),
      candidate({ id: 'dup', interests: ['Books'] }),
    ], me, new Set(['followed']));
    expect(ranked.map((m) => m.id)).toEqual(['dup']);
  });
});

describe('buildMySchedule', () => {
  const now = new Date('2026-12-15T12:00:00');
  it('keeps my upcoming meetups and joined challenges only', () => {
    const items = buildMySchedule([
      {
        id: 'm1', title: 'Run', startsAt: '2026-12-20T10:00:00',
        location: 'Seoul', mine: false, rsvpedByMe: true,
        waitlistedByMe: false, sample: false,
      },
      {
        id: 'm2', title: 'Past', startsAt: '2026-12-01T10:00:00',
        location: null, mine: true, rsvpedByMe: false,
        waitlistedByMe: false, sample: false,
      },
      {
        id: 'm3', title: 'Sample', startsAt: '2026-12-21T10:00:00',
        location: null, mine: true, rsvpedByMe: false,
        waitlistedByMe: false, sample: true,
      },
      {
        id: 'm4', title: 'Wait', startsAt: '2026-12-18T10:00:00',
        location: null, mine: false, rsvpedByMe: false,
        waitlistedByMe: true, sample: false,
      },
    ], [
      {
        id: 'c1', title: 'Read', endsOn: '2026-12-31', phase: 'active',
        joined: true, mine: false, checkedInToday: false,
      },
      {
        id: 'c2', title: 'Done', endsOn: '2026-12-10', phase: 'ended',
        joined: true, mine: false, checkedInToday: true,
      },
    ], now);
    expect(items.map((i) => i.id)).toEqual(['m4', 'm1', 'c1']);
    expect(items[0].detail).toBe('waitlisted');
    expect(items[2].detail).toBe('check-in-pending');
  });
});

describe('scheduleCalendar', () => {
  it('pins items to their local day in a Sunday-start grid', () => {
    const days = scheduleCalendar([
      { kind: 'meetup', id: 'm1', title: 'Run', at: '2026-12-20T10:00:00', detail: '' },
    ], 2026, 11);
    const pinned = days.filter((d) => d.items.length > 0);
    expect(pinned).toHaveLength(1);
    expect(pinned[0].date).toBe('2026-12-20');
    expect(days[0].date).toBe('2026-11-29');
  });
});

describe('summarizeBatchAdminMetrics', () => {
  it('aggregates counts and keeps unreadable inputs null', () => {
    const metrics = summarizeBatchAdminMetrics({
      comments: [
        { createdAt: '2026-12-14T00:00:00Z', parentId: null, authorId: 'a' },
        { createdAt: '2026-12-14T01:00:00Z', parentId: 'x', authorId: 'a' },
        { createdAt: '2026-11-01T00:00:00Z', parentId: null, authorId: 'b' },
      ],
      follows: null,
      upcomingMeetups: 4,
      activeChallengeMembers: null,
      now: new Date('2026-12-15T00:00:00Z'),
    });
    expect(metrics.comments7d).toBe(2);
    expect(metrics.commentReplies).toBe(1);
    expect(metrics.commentAuthors7d).toBe(1);
    expect(metrics.follows7d).toBeNull();
    expect(metrics.distinctFollowers).toBeNull();
    expect(metrics.scheduleUpcomingMeetups).toBe(4);
    expect(metrics.scheduleActiveChallengeMembers).toBeNull();
  });
});
