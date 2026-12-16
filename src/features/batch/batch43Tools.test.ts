import { describe, expect, it } from 'vitest';
import {
  kstHour, parseQuietHours, quietStatus, rankTrendingHashtags,
  summarizeBatch43AdminMetrics, summarizeConversation,
  type TrendingPostRow,
} from './batch43Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const daysAgo = (days: number) => new Date(
  NOW.getTime() - days * 86_400_000).toISOString();

function post(partial: Partial<TrendingPostRow>): TrendingPostRow {
  return {
    body: '', createdAt: daysAgo(1), authorId: 'a',
    likeCount: 0, commentCount: 0, ...partial,
  };
}

describe('trending hashtags', () => {
  it('ranks this week against last week with trend badges', () => {
    const summary = rankTrendingHashtags([
      post({ body: '#러닝 오늘도', authorId: 'a', likeCount: 3 }),
      post({ body: '#러닝 #맛집', authorId: 'b', commentCount: 2 }),
      post({ body: '#맛집', authorId: 'a' }),
      post({ body: '#러닝 지난주', createdAt: daysAgo(10) }),
      post({ body: '#독서 지난주만', createdAt: daysAgo(9) }),
      post({ body: '#독서 지난주2', createdAt: daysAgo(8) }),
      post({ body: '#독서 이번주', createdAt: daysAgo(2) }),
    ], NOW);
    expect(summary.taggedPosts).toBe(4);
    expect(summary.distinctTags).toBe(3);
    expect(summary.tags[0]).toMatchObject({
      tag: '러닝', postCount: 2, previousCount: 1, delta: 1,
      trend: 'rising', authorCount: 2, reactions: 5,
    });
    const food = summary.tags.find((tag) => tag.tag === '맛집');
    expect(food).toMatchObject({ trend: 'new', previousCount: 0 });
    const book = summary.tags.find((tag) => tag.tag === '독서');
    expect(book).toMatchObject({
      trend: 'cooling', postCount: 1, previousCount: 2, delta: -1,
    });
  });

  it('merges case variants and excludes sample/scheduled/future', () => {
    const summary = rankTrendingHashtags([
      post({ body: '#Running' }),
      post({ body: '#running again', authorId: 'b' }),
      post({ body: '#샘플', sample: true }),
      post({ body: '#예약', scheduledAt: daysAgo(-1) }),
      post({ body: '#미래', createdAt: daysAgo(-1) }),
      post({ body: '#오래됨', createdAt: daysAgo(20) }),
      post({ body: '태그 없음' }),
    ], NOW);
    expect(summary.tags).toHaveLength(1);
    expect(summary.tags[0]).toMatchObject({
      tag: 'Running', postCount: 2, authorCount: 2,
    });
    expect(summary.taggedPosts).toBe(2);
  });

  it('counts a repeated tag once per post and honors the limit', () => {
    const summary = rankTrendingHashtags([
      post({ body: '#a #a #b #c' }),
    ], NOW, 2);
    expect(summary.tags).toHaveLength(2);
    expect(summary.distinctTags).toBe(3);
    expect(summary.tags[0].postCount).toBe(1);
  });
});

describe('conversation summary', () => {
  const message = (partial: Record<string, unknown>) => ({
    senderId: 'me', senderName: '나', body: '안녕',
    createdAt: '2026-12-15T10:00:00', mine: true, ...partial,
  });

  it('counts share, participants, marks, days, and hashtags', () => {
    const summary = summarizeConversation([
      message({ body: '#러닝 갈래? https://example.com/a' }),
      message({
        senderId: 'you', senderName: '친구', mine: false,
        body: '#러닝 좋아', createdAt: '2026-12-15T11:00:00',
        pinned: true,
      }),
      message({
        body: '답장', createdAt: '2026-12-16T09:00:00',
        replyTo: { id: 'x' },
      }),
      message({
        senderId: 'you', senderName: '친구', mine: false,
        body: '#한번만', createdAt: '2026-12-16T09:30:00',
      }),
    ]);
    expect(summary).toMatchObject({
      total: 4, mine: 2, theirs: 2, mySharePercent: 50,
      participants: 2, pinnedCount: 1, replyCount: 1,
      linkMessages: 1, activeDays: 2, capped: false,
    });
    expect(summary.sharedHashtags).toEqual([{ tag: '러닝', count: 2 }]);
    expect(summary.busiestDayCount).toBe(2);
    expect(summary.firstAt).toBe('2026-12-15T10:00:00');
    expect(summary.lastAt).toBe('2026-12-16T09:30:00');
  });

  it('handles empty and capped threads honestly', () => {
    const empty = summarizeConversation([]);
    expect(empty.total).toBe(0);
    expect(empty.mySharePercent).toBeNull();
    expect(empty.topSenderName).toBeNull();
    const many = Array.from({ length: 200 }, (_, index) => message({
      createdAt: new Date(
        Date.parse('2026-12-01T00:00:00') + index * 60_000,
      ).toISOString(),
    }));
    expect(summarizeConversation(many).capped).toBe(true);
  });
});

describe('quiet hours', () => {
  it('parses stored settings with safe fallbacks', () => {
    expect(parseQuietHours(null)).toEqual({
      enabled: false, startHour: 22, endHour: 8,
    });
    expect(parseQuietHours('not json').enabled).toBe(false);
    expect(parseQuietHours(JSON.stringify({
      enabled: true, startHour: 23, endHour: 99,
    }))).toEqual({ enabled: true, startHour: 23, endHour: 8 });
  });

  it('handles overnight windows and empty windows', () => {
    const setting = { enabled: true, startHour: 22, endHour: 8 };
    const late = quietStatus(setting, new Date(2026, 11, 16, 23, 30));
    expect(late.quietNow).toBe(true);
    expect(late.minutesUntilEnd).toBe(8 * 60 + 30);
    const early = quietStatus(setting, new Date(2026, 11, 16, 7, 0));
    expect(early.quietNow).toBe(true);
    expect(early.minutesUntilEnd).toBe(60);
    const noon = quietStatus(setting, new Date(2026, 11, 16, 12, 0));
    expect(noon.quietNow).toBe(false);
    expect(noon.minutesUntilStart).toBe(10 * 60);
    const empty = quietStatus(
      { enabled: true, startHour: 22, endHour: 22 },
      new Date(2026, 11, 16, 23, 0));
    expect(empty.active).toBe(false);
    expect(empty.quietNow).toBe(false);
    const off = quietStatus(
      { ...setting, enabled: false }, new Date(2026, 11, 16, 23, 0));
    expect(off.active).toBe(false);
  });

  it('handles same-day windows', () => {
    const setting = { enabled: true, startHour: 13, endHour: 15 };
    expect(quietStatus(setting, new Date(2026, 11, 16, 14, 0))
      .quietNow).toBe(true);
    expect(quietStatus(setting, new Date(2026, 11, 16, 15, 0))
      .quietNow).toBe(false);
  });
});

describe('batch 43 admin metrics', () => {
  it('aggregates counts only across the three units', () => {
    const metrics = summarizeBatch43AdminMetrics({
      posts: [
        post({ body: '#러닝', authorId: 'a' }),
        post({ body: '#러닝', authorId: 'b' }),
        post({ body: '#맛집', authorId: 'a', createdAt: daysAgo(10) }),
        post({ body: '#맛집', authorId: 'a' }),
      ],
      messages: [
        ...Array.from({ length: 10 }, () => ({
          conversationId: 'c1', senderId: 'a',
          createdAt: daysAgo(1),
        })),
        { conversationId: 'c2', senderId: 'b', createdAt: daysAgo(2) },
        { conversationId: 'c2', senderId: 'b', createdAt: daysAgo(40) },
      ],
      notifications: [
        // 14:00Z = 23:00 KST (night), 03:00Z = 12:00 KST (day).
        { userId: 'a', createdAt: '2026-12-15T14:00:00Z' },
        { userId: 'a', createdAt: '2026-12-15T15:00:00Z' },
        { userId: 'b', createdAt: '2026-12-15T03:00:00Z' },
        { userId: 'b', createdAt: daysAgo(20) },
      ],
      now: NOW,
    });
    expect(metrics).toEqual({
      trendTaggedPosts7d: 3,
      trendRisingTags7d: 1,
      trendTagAuthors7d: 2,
      summaryConversations30d: 1,
      summaryMessages30d: 11,
      summarySenders30d: 2,
      quietNightNotifications7d: 2,
      quietNightMembers7d: 1,
      quietNightSharePercent7d: 67,
    });
  });

  it('keeps unreadable input null and empty share null', () => {
    const metrics = summarizeBatch43AdminMetrics({
      posts: null, messages: null, notifications: [], now: NOW,
    });
    expect(metrics.trendTaggedPosts7d).toBeNull();
    expect(metrics.summaryMessages30d).toBeNull();
    expect(metrics.quietNightNotifications7d).toBe(0);
    expect(metrics.quietNightSharePercent7d).toBeNull();
    expect(kstHour('2026-12-15T14:00:00Z')).toBe(23);
    expect(kstHour('nope')).toBeNull();
  });
});
