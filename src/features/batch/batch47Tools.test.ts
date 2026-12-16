import { describe, expect, it } from 'vitest';
import {
  buildContributionBadges, buildInterestSpotlight,
  suggestComposeTopics, summarizeBatch47AdminMetrics,
} from './batch47Tools';

const NOW = new Date('2026-12-16T12:00:00+09:00');
const daysAgo = (days: number) => new Date(
  NOW.getTime() - days * 86_400_000).toISOString();
const daysAhead = (days: number) => new Date(
  NOW.getTime() + days * 86_400_000).toISOString();

describe('interest spotlight', () => {
  it('ranks by real movement and spotlights the liveliest', () => {
    const result = buildInterestSpotlight({
      interests: ['Books', 'Running', 'Music'],
      posts: [
        { id: 'p1', topics: ['Running'], createdAt: daysAgo(1), likeCount: 5, commentCount: 2 },
        { id: 'p2', topics: ['Running'], createdAt: daysAgo(2), likeCount: 0, commentCount: 0 },
        { id: 'p3', topics: ['Books'], createdAt: daysAgo(1), likeCount: 1, commentCount: 0 },
        { id: 'old', topics: ['Music'], createdAt: daysAgo(20), likeCount: 99, commentCount: 99 },
      ],
      meetups: [
        { id: 'm2', title: 'Later run', topic: 'Running', startsAt: daysAhead(5) },
        { id: 'm1', title: 'Morning run', topic: 'Running', startsAt: daysAhead(2) },
      ],
      challenges: [
        { id: 'c1', topic: 'Books', startsOn: '2026-12-01', endsOn: '2026-12-31' },
      ],
      groups: [],
      now: NOW,
    });
    expect(result.spotlight?.interest).toBe('Running');
    expect(result.spotlight?.level).toBe('hot');
    expect(result.spotlight?.nextMeetup?.id).toBe('m1');
    expect(result.rows.map((row) => row.interest))
      .toEqual(['Running', 'Books', 'Music']);
    expect(result.quietInterests).toEqual(['Music']);
    expect(result.activeInterests).toBe(2);
  });

  it('never counts sample, seed, or scheduled rows', () => {
    const result = buildInterestSpotlight({
      interests: ['Books'],
      posts: [
        { id: 's', topics: ['Books'], createdAt: daysAgo(0), likeCount: 9, commentCount: 9, sample: true },
        { id: 'q', topics: ['Books'], createdAt: daysAgo(0), likeCount: 9, commentCount: 9, scheduledAt: daysAhead(1) },
      ],
      meetups: [
        { id: 'm', title: 'Seed', topic: 'Books', startsAt: daysAhead(1), seed: true },
      ],
      challenges: [
        { id: 'c', topic: 'Books', startsOn: '2026-12-01', endsOn: '2026-12-31', seed: true },
      ],
      groups: [
        { id: 'g', topic: 'Books', createdAt: daysAgo(1), sample: true },
      ],
      now: NOW,
    });
    expect(result.spotlight).toBeNull();
    expect(result.rows[0]?.level).toBe('quiet');
    expect(result.rows[0]?.nextMeetup).toBeNull();
  });

  it('dedupes interests and tolerates null inputs', () => {
    const result = buildInterestSpotlight({
      interests: ['Books', ' Books ', ''],
      posts: null, meetups: null, challenges: null, groups: null,
      now: NOW,
    });
    expect(result.rows).toHaveLength(1);
    expect(result.spotlight).toBeNull();
  });
});

describe('compose topic suggestions', () => {
  const topics = ['Books', 'Cafes', 'Running', 'Cooking', 'Travel'];

  it('ranks keyword matches first with reasons', () => {
    const result = suggestComposeTopics({
      body: '주말에 카페에서 커피 마시며 책 읽었어요',
      interests: ['Running'],
      recentTopics: ['Travel'],
      selected: [],
      topics,
    });
    expect(result[0]?.topic).toBe('Cafes');
    expect(result[0]?.reasons).toContain('keyword');
    expect(result[0]?.matchedKeywords).toContain('카페');
    const books = result.find((item) => item.topic === 'Books');
    expect(books?.reasons).toContain('keyword');
    expect(result.find((item) => item.topic === 'Running')?.reasons)
      .toEqual(['interest']);
    expect(result.find((item) => item.topic === 'Travel')?.reasons)
      .toEqual(['recent']);
  });

  it('excludes selected topics and respects the limit', () => {
    const result = suggestComposeTopics({
      body: '카페 커피 책 독서 러닝 달리기 요리 레시피 여행',
      interests: topics,
      recentTopics: topics,
      selected: ['Cafes'],
      topics,
      limit: 2,
    });
    expect(result).toHaveLength(2);
    expect(result.map((item) => item.topic)).not.toContain('Cafes');
  });

  it('suggests nothing without signals', () => {
    expect(suggestComposeTopics({
      body: '그냥 일상 이야기',
      interests: [],
      recentTopics: [],
      selected: [],
      topics,
    })).toEqual([]);
  });
});

describe('contribution badges', () => {
  it('earns badges from real counts and finds the next one', () => {
    const posts = Array.from({ length: 6 }, (_, index) => ({
      createdAt: daysAgo(index * 8),
      likeCount: 6,
      commentCount: 2,
      topics: ['Books'],
      imageUrls: index < 3 ? ['x.jpg'] : [],
    }));
    const result = buildContributionBadges(posts);
    const byId = new Map(result.badges.map((badge) => [badge.id, badge]));
    expect(byId.get('first-post')?.earned).toBe(true);
    expect(byId.get('topic-expert')?.earned).toBe(true);
    expect(byId.get('steady')?.earned).toBe(true);
    expect(byId.get('beloved')?.current).toBe(48);
    expect(byId.get('beloved')?.earned).toBe(false);
    expect(result.next?.id).toBe('beloved');
    expect(result.earnedCount).toBe(3);
  });

  it('handles no posts', () => {
    const result = buildContributionBadges([]);
    expect(result.earnedCount).toBe(0);
    expect(result.next?.id).toBe('first-post');
    expect(result.badges.every((badge) => !badge.earned)).toBe(true);
  });
});

describe('batch47 admin metrics', () => {
  it('aggregates counts only', () => {
    const metrics = summarizeBatch47AdminMetrics({
      profiles: [
        { interests: ['Books', 'Running', 'Music'] },
        { interests: ['Books'] },
        { interests: [] },
        { interests: null },
      ],
      posts: [
        { authorId: 'a', createdAt: daysAgo(1), topics: ['Books', 'Cafes'], likeCount: 40, commentCount: 15 },
        { authorId: 'a', createdAt: daysAgo(2), topics: ['Books'], likeCount: 5, commentCount: 5 },
        { authorId: 'a', createdAt: daysAgo(60), topics: [], likeCount: 0, commentCount: 0 },
        { authorId: 'a', createdAt: daysAgo(61), topics: [], likeCount: 0, commentCount: 0 },
        { authorId: 'a', createdAt: daysAgo(62), topics: [], likeCount: 0, commentCount: 0 },
        { authorId: 'b', createdAt: daysAgo(1), topics: [], likeCount: 1, commentCount: 0 },
      ],
      now: NOW,
    });
    expect(metrics.spotlightMembersWithInterests).toBe(2);
    expect(metrics.spotlightMembers3Plus).toBe(1);
    expect(metrics.spotlightDistinctInterests).toBe(3);
    expect(metrics.composeTaggedPosts30d).toBe(2);
    expect(metrics.composeTopicAuthors30d).toBe(1);
    expect(metrics.composeMultiTopicPosts30d).toBe(1);
    expect(metrics.badgeAuthors5PlusPosts).toBe(1);
    expect(metrics.badgeAuthors50PlusReactions).toBe(1);
    expect(metrics.badgeAuthors20PlusComments).toBe(1);
  });

  it('keeps null inputs null instead of fake zeroes', () => {
    const metrics = summarizeBatch47AdminMetrics({
      profiles: null, posts: null, now: NOW,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
