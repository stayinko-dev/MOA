import { describe, expect, it } from 'vitest';
import {
  BATCH73_ADMIN_UNAVAILABLE, summarizeBatch73AdminMetrics,
  summarizeCheckinPhotoTrend, summarizeFeedCommentAuthors,
  summarizeGroupInterestRank, summarizeMeetupRegionTrend,
  summarizeMyCommentWeek, summarizeReviewRegions,
} from './batch73Tools';

const NOW = new Date('2026-12-16T12:00:00.000Z');
const iso = (daysFromNow: number) =>
  new Date(NOW.getTime() + daysFromNow * 86_400_000).toISOString();

describe('batch73 feed comment authors', () => {
  it('flattens replies, ranks authors and counts received replies', () => {
    const summary = summarizeFeedCommentAuthors({
      now: NOW,
      comments: [
        {
          id: 'c1', authorId: 'a', displayName: 'A', username: 'a',
          body: 'hello', createdAt: iso(-1), mine: false, parentId: null,
          replies: [
            {
              id: 'c2', authorId: 'b', displayName: 'B', username: 'b',
              body: 'hi there', createdAt: iso(-1), mine: true,
              parentId: 'c1', replies: [],
            },
            {
              id: 'c3', authorId: 'a', displayName: 'A', username: 'a',
              body: 'thanks', createdAt: iso(-20), mine: false,
              parentId: 'c1', replies: [],
            },
          ],
        },
        {
          id: 'c1', authorId: 'a', displayName: 'A', username: 'a',
          body: 'duplicate', createdAt: iso(-1), mine: false,
          parentId: null, replies: [],
        },
      ],
    });
    expect(summary.total).toBe(3);
    expect(summary.authors).toBe(2);
    expect(summary.replies).toBe(2);
    expect(summary.recent7d).toBe(2);
    expect(summary.rows[0]).toMatchObject({
      userId: 'a', comments: 2, replies: 1, repliesReceived: 1,
      sharePercent: 67,
    });
    expect(summary.rows[1]).toMatchObject({ userId: 'b', mine: true });
  });

  it('stays quiet without comments', () => {
    expect(summarizeFeedCommentAuthors({ comments: [], now: NOW }).quiet)
      .toBe(true);
  });
});

describe('batch73 meetup region trend', () => {
  const meetup = (
    id: string, startsAt: string, location: string,
    extra: Partial<{ sample: boolean; seed: boolean;
      goingCount: number; priceKrw: number }> = {},
  ) => ({
    id, title: id, startsAt, location,
    goingCount: extra.goingCount ?? 0,
    priceKrw: extra.priceKrw ?? 0,
    sample: extra.sample ?? false,
    seed: extra.seed ?? false,
  });

  it('compares the next 28 days with the following 28 by region', () => {
    const summary = summarizeMeetupRegionTrend({
      now: NOW,
      meetups: [
        meetup('m1', iso(3), '서울 성수', { goingCount: 4 }),
        meetup('m2', iso(40), '서울 강남', { priceKrw: 10000 }),
        meetup('m3', iso(41), '서울 홍대'),
        meetup('m4', iso(5), '부산 해운대'),
        meetup('m5', iso(6), '', {}),
        meetup('m6', iso(7), '서울 성수', { sample: true }),
        meetup('m7', iso(8), '서울 성수', { seed: true }),
        meetup('m8', iso(90), '제주'),
        meetup('m1', iso(3), '서울 성수'),
      ],
    });
    expect(summary.next28d).toBe(3);
    expect(summary.following28d).toBe(2);
    expect(summary.kinds).toBe(2);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      region: '서울', next28d: 1, following28d: 2,
      direction: 'up', going: 4, free: 2, nextMeetupId: 'm1',
    });
    expect(summary.rows[1]).toMatchObject({
      region: '부산', direction: 'new',
    });
  });
});

describe('batch73 review regions', () => {
  it('groups declared cities and keeps unknown separate', () => {
    const summary = summarizeReviewRegions({
      meetupLocation: '서울 성수',
      cities: { a: '서울', b: '서울', c: '부산', d: '' },
      reviews: [
        { id: 'r1', userId: 'a', rating: 5, body: 'great' },
        { id: 'r2', userId: 'b', rating: 4, body: '' },
        { id: 'r3', userId: 'c', rating: 3, body: 'ok' },
        { id: 'r4', userId: 'd', rating: 5, body: 'hidden' },
        { id: 'r1', userId: 'a', rating: 5, body: 'dup' },
      ],
    });
    expect(summary.reviews).toBe(4);
    expect(summary.known).toBe(3);
    expect(summary.unknown).toBe(1);
    expect(summary.sameRegionReviews).toBe(2);
    expect(summary.rows[0]).toMatchObject({
      city: '서울', reviews: 2, authors: 2, averageRating: 4.5,
      positive: 2, withText: 1, meetupRegion: true,
    });
  });
});

describe('batch73 group interest ranking', () => {
  it('ranks declared interests with managers and new members', () => {
    const summary = summarizeGroupInterestRank({
      now: NOW,
      myInterests: ['hiking'],
      members: [
        {
          userId: 'a', status: 'active', role: 'host', mine: false,
          joinedAt: iso(-5), interests: ['hiking', 'photo'],
          visibility: 'public',
        },
        {
          userId: 'b', status: 'active', role: 'member', mine: false,
          joinedAt: iso(-90), interests: ['Hiking'],
          visibility: 'public',
        },
        {
          userId: 'me', status: 'active', role: 'member', mine: true,
          joinedAt: iso(-90), interests: ['hiking'],
          visibility: 'private',
        },
        {
          userId: 'c', status: 'active', role: 'member', mine: false,
          joinedAt: iso(-2), interests: ['photo'],
          visibility: 'private',
        },
        {
          userId: 'd', status: 'pending', role: 'member', mine: false,
          joinedAt: iso(-2), interests: ['hiking'],
          visibility: 'public',
        },
      ],
    });
    expect(summary.activeMembers).toBe(4);
    expect(summary.membersWithInterests).toBe(3);
    expect(summary.sharedMembers).toBe(2);
    expect(summary.rows[0]).toMatchObject({
      interest: 'hiking', members: 3, managers: 1, new30d: 1,
      sharedWithMe: 2, pairs: 3, mine: true,
    });
  });
});

describe('batch73 check-in photo trend', () => {
  const checkin = (
    id: string, daysAgo: number, photo: boolean,
    extra: Partial<{ mine: boolean; reviewStatus: string }> = {},
  ) => ({
    id, userId: `u-${id}`,
    photoUrl: photo ? 'https://example.com/p.jpg' : null,
    createdAt: iso(-daysAgo), mine: extra.mine ?? false,
    reviewStatus: extra.reviewStatus ?? 'approved',
  });

  it('compares photo check-ins across 28-day windows', () => {
    const summary = summarizeCheckinPhotoTrend({
      now: NOW,
      checkins: [
        checkin('a', 1, true, { mine: true }),
        checkin('b', 10, true),
        checkin('c', 10, false),
        checkin('d', 40, true),
        checkin('e', 2, true, { reviewStatus: 'rejected' }),
        checkin('a', 1, true),
      ],
    });
    expect(summary.photos28d).toBe(2);
    expect(summary.photosPrior28d).toBe(1);
    expect(summary.checkins28d).toBe(3);
    expect(summary.sharePercent).toBe(67);
    expect(summary.authors28d).toBe(2);
    expect(summary.myPhotos28d).toBe(1);
    expect(summary.direction).toBe('up');
    expect(summary.weeks[3]).toMatchObject({ photos: 1, checkins: 1 });
    expect(summary.weeks[2]).toMatchObject({ photos: 1, checkins: 2 });
  });
});

describe('batch73 my comment week', () => {
  it('buckets four weeks and summarizes the current week', () => {
    const summary = summarizeMyCommentWeek({
      now: NOW,
      comments: [
        {
          id: 'c1', postId: 'p1', parentId: null,
          body: 'hello', createdAt: iso(-1),
        },
        {
          id: 'c2', postId: 'p1', parentId: 'x',
          body: 'reply here', createdAt: iso(-2),
        },
        {
          id: 'c3', postId: 'p2', parentId: null,
          body: 'older', createdAt: iso(-10),
        },
        {
          id: 'c4', postId: 'p3', parentId: null,
          body: 'oldest', createdAt: iso(-25),
        },
      ],
    });
    expect(summary.comments7d).toBe(2);
    expect(summary.commentsPrior7d).toBe(1);
    expect(summary.replies7d).toBe(1);
    expect(summary.posts7d).toBe(1);
    expect(summary.activeDays7d).toBe(2);
    expect(summary.weeks.map((week) => week.comments))
      .toEqual([1, 0, 1, 2]);
  });

  it('stays quiet when rows are unavailable', () => {
    expect(summarizeMyCommentWeek({ comments: null, now: NOW }).quiet)
      .toBe(true);
  });
});

describe('batch73 admin metrics', () => {
  it('keeps every metric null without readable inputs', () => {
    expect(summarizeBatch73AdminMetrics({
      comments: null, events: null, eventLocationKnown: false,
      reviews: null, profiles: null, profileInterestsKnown: false,
      members: null, checkins: null, checkinPhotoKnown: false, now: NOW,
    })).toEqual(BATCH73_ADMIN_UNAVAILABLE);
  });

  it('counts only, excluding seeds, private profiles and rejected', () => {
    const metrics = summarizeBatch73AdminMetrics({
      now: NOW,
      comments: [
        {
          id: 'c1', postId: 'p1', userId: 'a', parentId: null,
          createdAt: iso(-1),
        },
        {
          id: 'c2', postId: 'p1', userId: 'b', parentId: 'c1',
          createdAt: iso(-20),
        },
        {
          id: 'c3', postId: 'p2', userId: 'a', parentId: null,
          createdAt: iso(-60),
        },
      ],
      events: [
        { id: 'e1', location: '서울 성수', startsAt: iso(3), seed: false },
        { id: 'e2', location: '부산', startsAt: iso(40), seed: false },
        { id: 'e3', location: '서울', startsAt: iso(4), seed: true },
      ],
      eventLocationKnown: true,
      reviews: [
        { id: 'r1', eventId: 'e1', userId: 'a', createdAt: iso(-5) },
        { id: 'r2', eventId: 'e3', userId: 'b', createdAt: iso(-5) },
        { id: 'r3', eventId: 'e2', userId: 'c', createdAt: iso(-5) },
      ],
      profiles: [
        {
          id: 'a', city: '서울', visibility: 'public',
          interests: ['hiking'],
        },
        {
          id: 'b', city: '부산', visibility: 'public',
          interests: ['photo'],
        },
        {
          id: 'c', city: '제주', visibility: 'private',
          interests: ['hiking'],
        },
      ],
      profileInterestsKnown: true,
      members: [
        { communityId: 'g1', userId: 'a', status: 'active' },
        { communityId: 'g1', userId: 'c', status: 'active' },
        { communityId: 'g2', userId: 'b', status: 'pending' },
      ],
      checkins: [
        {
          id: 'k1', userId: 'a', hasPhoto: true,
          createdAt: iso(-1), reviewStatus: 'approved',
        },
        {
          id: 'k2', userId: 'b', hasPhoto: true,
          createdAt: iso(-40), reviewStatus: 'approved',
        },
        {
          id: 'k3', userId: 'c', hasPhoto: true,
          createdAt: iso(-1), reviewStatus: 'rejected',
        },
      ],
      checkinPhotoKnown: true,
    });
    expect(metrics).toEqual({
      commentAuthorComments30d: 2,
      commentAuthorAuthors30d: 2,
      commentAuthorPosts30d: 1,
      meetupRegionTrendNext28d: 1,
      meetupRegionTrendFollowing28d: 1,
      meetupRegionTrendKinds56d: 2,
      reviewRegionReviews90d: 2,
      reviewRegionKnownAuthors90d: 1,
      reviewRegionKinds90d: 1,
      groupInterestRankMembers: 1,
      groupInterestRankKinds: 1,
      groupInterestRankGroups: 1,
      checkinPhotoTrend28d: 1,
      checkinPhotoTrendPrior28d: 1,
      checkinPhotoTrendAuthors28d: 1,
      myCommentWeekComments7d: 1,
      myCommentWeekMembers7d: 1,
      myCommentWeekPosts7d: 1,
    });
  });
});
