import { describe, expect, it } from 'vitest';
import {
  summarizeBatch79AdminMetrics, summarizeCommentTopics,
  summarizeGroupRegionTrend, summarizeMemberInterestTrend,
  summarizeMyCommentMonth, summarizeParticipantInterestTrend,
  summarizeReviewRegionTrend,
} from './batch79Tools';

const NOW = new Date('2026-12-16T12:00:00');
const DAY = 86_400_000;
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * DAY).toISOString();
const daysAhead = (days: number) =>
  new Date(NOW.getTime() + days * DAY).toISOString();

describe('summarizeCommentTopics', () => {
  it('attributes comments per topic and excludes sample/scheduled', () => {
    const summary = summarizeCommentTopics({
      now: NOW,
      posts: [
        { id: 'p1', authorId: 'a', createdAt: daysAgo(2),
          commentCount: 6, topics: ['Books', 'Cafes'] },
        { id: 'p2', authorId: 'b', createdAt: daysAgo(10),
          commentCount: 4, topics: ['books'] },
        { id: 'p3', authorId: 'c', createdAt: daysAgo(1),
          commentCount: 3, topics: [] },
        { id: 'p4', authorId: 'd', createdAt: daysAgo(1),
          commentCount: 99, topics: ['books'], sample: true },
        { id: 'p5', authorId: 'e', createdAt: daysAgo(1),
          commentCount: 99, topics: ['books'],
          scheduledAt: daysAhead(1) },
        { id: 'p6', authorId: 'f', createdAt: daysAgo(40),
          commentCount: 99, topics: ['books'] },
      ],
    });
    expect(summary.comments).toBe(13);
    expect(summary.attributedComments).toBe(16);
    expect(summary.untopicedComments).toBe(3);
    expect(summary.rows[0].topic).toBe('books');
    expect(summary.rows[0].comments).toBe(10);
    expect(summary.rows[0].sharePercent).toBe(63);
    expect(summary.rows[0].representativePostId).toBe('p1');
    expect(summary.quiet).toBe(false);
  });
});

describe('summarizeGroupRegionTrend', () => {
  it('places groups by meetup region and keeps unplaced honest', () => {
    const summary = summarizeGroupRegionTrend({
      now: NOW,
      groups: [
        { id: 'g1', name: 'Readers' },
        { id: 'g2', name: 'Runners' },
        { id: 'g3', name: 'Quiet' },
        { id: 'g4', name: 'Seed', seed: true },
        { id: 'g5', name: 'Old', status: 'archived' },
      ],
      meetups: [
        { id: 'm1', communityId: 'g1', region: 'Seoul',
          startsAt: daysAhead(5), goingCount: 7 },
        { id: 'm2', communityId: 'g1', region: 'seoul',
          startsAt: daysAhead(40) },
        { id: 'm3', communityId: 'g2', region: 'Busan',
          startsAt: daysAhead(10), goingCount: 3 },
        { id: 'm4', communityId: 'g4', region: 'Seoul',
          startsAt: daysAhead(5) },
        { id: 'm5', communityId: 'g3', region: null,
          startsAt: daysAhead(5) },
      ],
    });
    expect(summary.groups).toBe(3);
    expect(summary.placedGroups).toBe(2);
    expect(summary.unplacedGroups).toBe(1);
    expect(summary.meetupsNext).toBe(2);
    expect(summary.meetupsFollowing).toBe(1);
    expect(summary.rows[0].region).toBe('seoul');
    const seoul = summary.rows.find((row) => row.region === 'seoul');
    expect(seoul?.representativeGroupId).toBe('g1');
    expect(seoul?.direction).toBe('flat');
  });
});

describe('summarizeReviewRegionTrend', () => {
  it('compares windows by declared city, unknown stays unknown', () => {
    const summary = summarizeReviewRegionTrend({
      now: NOW,
      cities: { a: 'Seoul', b: 'Seoul', c: 'Busan' },
      reviews: [
        { id: 'r1', userId: 'a', rating: 5, createdAt: daysAgo(3),
          mine: true },
        { id: 'r2', userId: 'b', rating: 3, createdAt: daysAgo(40) },
        { id: 'r3', userId: 'c', rating: 4, createdAt: daysAgo(5) },
        { id: 'r4', userId: 'x', rating: 5, createdAt: daysAgo(2) },
        { id: 'r5', userId: 'a', rating: 5, createdAt: daysAgo(90) },
      ],
    });
    expect(summary.recent).toBe(3);
    expect(summary.prior).toBe(1);
    expect(summary.unknown).toBe(1);
    expect(summary.kinds).toBe(2);
    const seoul = summary.rows.find((row) => row.city === 'seoul');
    expect(seoul?.mine).toBe(true);
    expect(seoul?.averageRating).toBe(4);
    expect(seoul?.positive).toBe(1);
  });
});

describe('summarizeMemberInterestTrend', () => {
  it('splits recent joiners and hides private interests', () => {
    const summary = summarizeMemberInterestTrend({
      now: NOW,
      members: [
        { userId: 'a', status: 'active', joinedAt: daysAgo(5),
          interests: ['Books'], mine: true },
        { userId: 'b', status: 'active', joinedAt: daysAgo(60),
          interests: ['books', 'Running'] },
        { userId: 'c', status: 'active', joinedAt: daysAgo(3),
          interests: ['Running'], visibility: 'private' },
        { userId: 'd', status: 'pending', joinedAt: daysAgo(2),
          interests: ['Books'] },
        { userId: 'e', status: 'active', joinedAt: null,
          interests: ['Books'] },
      ],
      posts: [
        { id: 'p1', userId: 'a', createdAt: daysAgo(2), kind: 'post' },
        { id: 'p2', userId: 'b', createdAt: daysAgo(2),
          kind: 'announcement' },
      ],
    });
    expect(summary.recentMembers).toBe(2);
    expect(summary.earlierMembers).toBe(1);
    expect(summary.unknown).toBe(1);
    expect(summary.unknownJoinDate).toBe(1);
    const books = summary.rows.find((row) => row.interest === 'books');
    expect(books?.recentMembers).toBe(1);
    expect(books?.earlierMembers).toBe(1);
    expect(books?.activeAuthors28d).toBe(1);
    expect(books?.mine).toBe(true);
  });
});

describe('summarizeParticipantInterestTrend', () => {
  it('groups check-ins by interest and excludes rejected', () => {
    const summary = summarizeParticipantInterestTrend({
      now: NOW,
      participants: [
        { userId: 'a', progress: 80, completed: false, mine: true },
        { userId: 'b', progress: 100, completed: true, mine: false },
        { userId: 'c', progress: 10, completed: false, mine: false },
      ],
      interests: { a: ['Running'], b: ['running', 'Books'] },
      checkins: [
        { userId: 'a', createdAt: daysAgo(1) },
        { userId: 'b', createdAt: daysAgo(2) },
        { userId: 'b', createdAt: daysAgo(10) },
        { userId: 'c', createdAt: daysAgo(1) },
        { userId: 'a', createdAt: daysAgo(1),
          reviewStatus: 'rejected' },
      ],
    });
    expect(summary.checkinsRecent).toBe(3);
    expect(summary.checkinsPrior).toBe(1);
    expect(summary.unknown).toBe(1);
    const running = summary.rows.find(
      (row) => row.interest === 'running');
    expect(running?.participants).toBe(2);
    expect(running?.checkinsRecent).toBe(2);
    expect(running?.averageProgress).toBe(90);
    expect(running?.completed).toBe(1);
    expect(running?.mine).toBe(true);
  });
});

describe('summarizeMyCommentMonth', () => {
  it('counts this month against last and measures bodies', () => {
    const summary = summarizeMyCommentMonth({
      now: NOW,
      comments: [
        { id: 'c1', postId: 'p1', parentId: null, body: 'hello',
          createdAt: '2026-12-16T09:00:00' },
        { id: 'c2', postId: 'p1', parentId: 'c0',
          body: 'a longer reply here',
          createdAt: '2026-12-10T09:00:00' },
        { id: 'c3', postId: 'p2', parentId: null, body: 'last',
          createdAt: '2026-11-20T09:00:00' },
      ],
    });
    expect(summary.commentsMonth).toBe(2);
    expect(summary.priorComments).toBe(1);
    expect(summary.replies).toBe(1);
    expect(summary.posts).toBe(1);
    expect(summary.today).toBe(1);
    expect(summary.quiet).toBe(false);
    expect(summarizeMyCommentMonth({ comments: null, now: NOW }).quiet)
      .toBe(true);
  });
});

describe('summarizeBatch79AdminMetrics', () => {
  it('keeps unreadable inputs null instead of fake zero', () => {
    const metrics = summarizeBatch79AdminMetrics({
      now: NOW,
      posts: null, postTopicsKnown: false,
      groups: null, meetups: null,
      reviews: null, reviewCityKnown: false,
      members: null, memberInterestKnown: false,
      checkins: null, checkinInterestKnown: false,
      comments: null,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });

  it('counts across all six units from readable rows', () => {
    const metrics = summarizeBatch79AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', createdAt: daysAgo(2), commentCount: 5,
          topics: ['Books'] },
      ],
      postTopicsKnown: true,
      groups: [{ id: 'g1' }],
      meetups: [
        { id: 'm1', communityId: 'g1', region: 'Seoul',
          startsAt: daysAhead(5) },
      ],
      reviews: [
        { id: 'r1', userId: 'a', createdAt: daysAgo(2),
          city: 'Seoul' },
        { id: 'r2', userId: 'b', createdAt: daysAgo(2),
          city: 'Busan', visibility: 'private' },
      ],
      reviewCityKnown: true,
      members: [
        { communityId: 'g1', userId: 'a', status: 'active',
          joinedAt: daysAgo(3), interests: ['Books'] },
        { communityId: 'g1', userId: 'b', status: 'active',
          joinedAt: daysAgo(90), interests: ['Running'] },
      ],
      memberInterestKnown: true,
      checkins: [
        { id: 'k1', userId: 'a', createdAt: daysAgo(1),
          interests: ['Running'] },
      ],
      checkinInterestKnown: true,
      comments: [
        { id: 'c1', userId: 'a', postId: 'p1',
          createdAt: '2026-12-10T09:00:00' },
        { id: 'c2', userId: 'b', postId: 'p1',
          createdAt: '2026-12-11T09:00:00' },
      ],
    });
    expect(metrics.commentTopicComments30d).toBe(5);
    expect(metrics.groupRegionTrendGroups).toBe(1);
    expect(metrics.groupRegionTrendNext28d).toBe(1);
    expect(metrics.reviewRegionTrend28d).toBe(1);
    expect(metrics.memberInterestTrendRecent28d).toBe(1);
    expect(metrics.memberInterestTrendEarlier).toBe(1);
    expect(metrics.memberInterestTrendKinds).toBe(2);
    expect(metrics.participantInterestTrendCheckins7d).toBe(1);
    expect(metrics.myCommentMonthComments).toBe(2);
    expect(metrics.myCommentMonthMembers).toBe(2);
    expect(metrics.myCommentMonthPosts).toBe(1);
  });
});
