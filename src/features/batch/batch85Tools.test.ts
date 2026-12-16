import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeAttendeeRegionRankTrend, summarizeBatch85AdminMetrics,
  summarizeCheckinPhotoRank, summarizeGroupTopicRegionTrend,
  summarizeMemberInterestRankTrend, summarizeMyCommentWeeklyTrend,
  summarizePhotoHashtagSummary,
} from './batch85Tools';

/**
 * Batch unit 85: photo hashtags, group topic x region
 * trend, attendee region rank trend, member interest rank
 * trend, check-in photo ranking, my comment weekly trend.
 * No migration.
 */

const NOW = new Date(2026, 11, 16, 12, 0, 0);
const day = (offset: number) =>
  new Date(NOW.getTime() + offset * 86_400_000).toISOString();

describe('batch85 i18n', () => {
  it('EN/KO batch85 keys match', () => {
    expect(Object.keys(en.batch85Tools).sort())
      .toEqual(Object.keys(ko.batch85Tools).sort());
  });
});

describe('batch85 photo hashtag summary', () => {
  it('counts tagged photo posts, excludes sample/scheduled/markers', () => {
    const summary = summarizePhotoHashtagSummary({
      now: NOW,
      posts: [
        { id: 'p1', authorId: 'a1', body: 'run #Morning #MOABoard',
          createdAt: day(-2), imageUrls: ['x', 'y'],
          likeCount: 3, commentCount: 1 },
        { id: 'p2', authorId: 'a2', body: 'again #morning',
          createdAt: day(-20), imageUrls: ['x'] },
        { id: 'p3', authorId: 'a1', body: 'no tag',
          createdAt: day(-1), imageUrls: ['x'] },
        { id: 'p4', authorId: 'a1', body: '#morning sample',
          createdAt: day(-1), imageUrls: ['x'], sample: true },
        { id: 'p5', authorId: 'a1', body: '#morning later',
          createdAt: day(-1), imageUrls: ['x'],
          scheduledAt: day(2) },
        { id: 'p6', authorId: 'a1', body: '#morning old',
          createdAt: day(-40), imageUrls: ['x'] },
      ],
    });
    expect(summary.taggedPhotoPosts).toBe(2);
    expect(summary.untaggedPhotoPosts).toBe(1);
    expect(summary.photos).toBe(3);
    expect(summary.kinds).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      tag: 'Morning', photoPosts: 2, photos: 3, authors: 2,
      reactions: 4, recent7d: 1, multiPhoto: 1,
      latestPostId: 'p1',
    });
  });
});

describe('batch85 group topic region trend', () => {
  it('compares next and following supply, unplaced stays honest', () => {
    const summary = summarizeGroupTopicRegionTrend({
      now: NOW,
      groups: [
        { id: 'g1', name: 'Runners', topic: 'Running',
          joinPolicy: 'open', member: true, sample: false },
        { id: 'g2', name: 'Seed', topic: 'Running',
          joinPolicy: 'open', member: false, sample: false,
          seed: true },
        { id: 'g3', name: 'Old', topic: 'Books',
          joinPolicy: 'open', member: false, sample: false,
          status: 'archived' },
      ],
      meetups: [
        { id: 'm1', communityId: 'g1', startsAt: day(3),
          location: 'Seoul Forest', goingCount: 5, sample: false },
        { id: 'm2', communityId: 'g1', startsAt: day(10),
          location: '서울 한강', goingCount: 3, sample: false },
        { id: 'm3', communityId: 'g1', startsAt: day(40),
          location: 'Seoul Forest', goingCount: 2, sample: false },
        { id: 'm4', communityId: 'g1', startsAt: day(5),
          location: null, goingCount: 9, sample: false },
        { id: 'm5', communityId: 'g2', startsAt: day(5),
          location: 'Seoul', goingCount: 9, sample: false },
      ],
    });
    expect(summary.next28d).toBe(2);
    expect(summary.following28d).toBe(1);
    expect(summary.unplaced).toBe(2);
    expect(summary.rows[0]).toMatchObject({
      topic: 'running', next28d: 2, following28d: 1,
      groups: 1, going: 8, openJoin: 1, myGroups: 1,
      representativeGroupId: 'g1',
    });
  });
});

describe('batch85 attendee region rank trend', () => {
  it('ranks recent RSVPs with earlier rank, unknown stays unknown', () => {
    const summary = summarizeAttendeeRegionRankTrend({
      now: NOW,
      attendees: [
        { userId: 'u1', city: 'Seoul', mine: true },
        { userId: 'u2', city: 'Seoul' },
        { userId: 'u3', city: 'Busan' },
        { userId: 'u4', city: 'Busan' },
        { userId: 'u5', city: '' },
        { userId: 'u6', city: 'Seoul' },
      ],
      rsvpDates: [
        { userId: 'u1', createdAt: day(-2) },
        { userId: 'u2', createdAt: day(-3) },
        { userId: 'u3', createdAt: day(-2) },
        { userId: 'u4', createdAt: day(-30) },
        { userId: 'u5', createdAt: day(-1) },
      ],
    });
    expect(summary.recentAttendees).toBe(4);
    expect(summary.earlierAttendees).toBe(1);
    expect(summary.unknown).toBe(1);
    expect(summary.unknownDate).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      city: 'Seoul', rank: 1, priorRank: null,
      movement: 'new', recent: 2, mine: true,
    });
    expect(summary.rows[1]).toMatchObject({
      city: 'Busan', rank: 2, priorRank: 1, movement: 'down',
    });
  });
});

describe('batch85 member interest rank trend', () => {
  it('ranks recent joins, private interests stay unknown', () => {
    const summary = summarizeMemberInterestRankTrend({
      now: NOW,
      members: [
        { userId: 'u1', status: 'active', joinedAt: day(-2),
          interests: ['Running'], mine: true },
        { userId: 'u2', status: 'active', joinedAt: day(-5),
          interests: ['running', 'books'] },
        { userId: 'u3', status: 'active', joinedAt: day(-60),
          interests: ['books'] },
        { userId: 'u4', status: 'active', joinedAt: day(-3),
          interests: ['running'], visibility: 'private' },
        { userId: 'u5', status: 'pending', joinedAt: day(-1),
          interests: ['running'] },
        { userId: 'u6', status: 'active', joinedAt: null,
          interests: ['books'] },
      ],
      posts: [
        { id: 'p1', userId: 'u1', createdAt: day(-1),
          kind: 'post' },
        { id: 'p2', userId: 'u2', createdAt: day(-1),
          kind: 'announcement' },
      ],
    });
    expect(summary.recentMembers).toBe(3);
    expect(summary.earlierMembers).toBe(1);
    expect(summary.unknown).toBe(1);
    expect(summary.unknownJoinDate).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      interest: 'running', rank: 1, priorRank: null,
      recentMembers: 2, activeAuthors28d: 1, mine: true,
    });
    expect(summary.rows[1]).toMatchObject({
      interest: 'books', rank: 2, priorRank: 1,
      movement: 'down', activeAuthors28d: 0,
    });
  });
});

describe('batch85 check-in photo ranking', () => {
  it('ranks photo check-ins, rejected never count', () => {
    const summary = summarizeCheckinPhotoRank({
      now: NOW,
      checkins: [
        { id: 'c1', userId: 'u1', displayName: 'Ana',
          photoUrl: 'x', createdAt: day(-1), mine: true },
        { id: 'c2', userId: 'u1', displayName: 'Ana',
          photoUrl: 'x', createdAt: day(-2) },
        { id: 'c3', userId: 'u1', displayName: 'Ana',
          photoUrl: null, createdAt: day(-3) },
        { id: 'c4', userId: 'u2', displayName: 'Bo',
          photoUrl: 'x', createdAt: day(-1) },
        { id: 'c5', userId: 'u2', displayName: 'Bo',
          photoUrl: 'x', createdAt: day(-40) },
        { id: 'c6', userId: 'u2', displayName: 'Bo',
          photoUrl: 'x', createdAt: day(-40) },
        { id: 'c7', userId: 'u1', displayName: 'Ana',
          photoUrl: 'x', createdAt: day(-1),
          reviewStatus: 'rejected' },
      ],
      cheers: [
        { id: 'h1', checkinId: 'c1' },
        { id: 'h1', checkinId: 'c1' },
        { id: 'h2', checkinId: 'c1' },
      ],
    });
    expect(summary.photoCheckins).toBe(3);
    expect(summary.priorPhotoCheckins).toBe(2);
    expect(summary.rows[0]).toMatchObject({
      userId: 'u1', rank: 1, priorRank: null,
      photoCheckins: 2, checkins: 3, cheers: 2, mine: true,
    });
    expect(summary.rows[1]).toMatchObject({
      userId: 'u2', rank: 2, priorRank: 1, movement: 'down',
    });
  });
});

describe('batch85 my comment weekly trend', () => {
  it('buckets four weeks against prior 28 days, null stays quiet', () => {
    const summary = summarizeMyCommentWeeklyTrend({
      now: NOW,
      comments: [
        { id: 'c1', postId: 'p1', parentId: null,
          body: 'hello', createdAt: day(0) },
        { id: 'c2', postId: 'p1', parentId: 'x',
          body: 'reply here', createdAt: day(-3) },
        { id: 'c3', postId: 'p2', parentId: null,
          body: 'older', createdAt: day(-10) },
        { id: 'c4', postId: 'p3', parentId: null,
          body: 'prior', createdAt: day(-40) },
      ],
    });
    expect(summary.comments28d).toBe(3);
    expect(summary.priorComments28d).toBe(1);
    expect(summary.replies28d).toBe(1);
    expect(summary.posts28d).toBe(2);
    expect(summary.today).toBe(1);
    expect(summary.bestWeek).toBe('thisWeek');
    expect(summary.weeks[0]).toMatchObject({
      label: 'thisWeek', comments: 2, replies: 1, posts: 1,
    });
    expect(summarizeMyCommentWeeklyTrend({ comments: null }).quiet)
      .toBe(true);
  });
});

describe('batch85 admin metrics', () => {
  it('aggregates counts only and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch85AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'u1', body: '#run',
          createdAt: day(-2) },
        { id: 'p2', userId: 'u2', body: 'plain',
          createdAt: day(-2) },
      ],
      media: [
        { postId: 'p1', mediaType: 'image' },
        { postId: 'p2', mediaType: 'image' },
      ],
      mediaTypeKnown: true,
      groups: [
        { id: 'g1', topic: 'running', status: 'active',
          seed: false },
      ],
      groupTopicKnown: true,
      events: [
        { id: 'e1', communityId: 'g1', startsAt: day(3),
          location: 'Seoul', seed: false },
        { id: 'e2', communityId: 'g1', startsAt: day(40),
          location: 'Seoul', seed: false },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going',
          createdAt: day(-2), city: 'Seoul', visibility: 'public' },
        { eventId: 'e1', userId: 'u2', status: 'going',
          createdAt: day(-30), city: 'Busan', visibility: 'public' },
      ],
      rsvpCityKnown: true,
      members: [
        { communityId: 'g1', userId: 'u1', status: 'active',
          joinedAt: day(-2), interests: ['running'],
          visibility: 'public' },
        { communityId: 'g1', userId: 'u2', status: 'active',
          joinedAt: day(-60), interests: ['books'],
          visibility: 'public' },
      ],
      memberInterestKnown: true,
      checkins: [
        { id: 'c1', userId: 'u1', createdAt: day(-1),
          photoPath: 'x', reviewStatus: 'approved' },
        { id: 'c2', userId: 'u1', createdAt: day(-40),
          photoPath: 'x', reviewStatus: 'approved' },
        { id: 'c3', userId: 'u2', createdAt: day(-1),
          photoPath: 'x', reviewStatus: 'rejected' },
      ],
      checkinPhotoKnown: true,
      comments: [
        { id: 'm1', userId: 'u1', createdAt: day(-1) },
        { id: 'm2', userId: 'u2', createdAt: day(-40) },
      ],
    });
    expect(metrics.photoHashtagPosts30d).toBe(1);
    expect(metrics.photoHashtagTags30d).toBe(1);
    expect(metrics.groupTopicRegionTrendNext28d).toBe(1);
    expect(metrics.groupTopicRegionTrendFollowing28d).toBe(1);
    expect(metrics.attendeeRegionRankTrendRecent14d).toBe(1);
    expect(metrics.attendeeRegionRankTrendEarlier).toBe(1);
    expect(metrics.attendeeRegionRankTrendKinds).toBe(2);
    expect(metrics.memberInterestRankTrendRecent28d).toBe(1);
    expect(metrics.memberInterestRankTrendEarlier).toBe(1);
    expect(metrics.checkinPhotoRankPhotos28d).toBe(1);
    expect(metrics.checkinPhotoRankPrior28d).toBe(1);
    expect(metrics.myCommentWeeklyTrendComments28d).toBe(1);
    expect(metrics.myCommentWeeklyTrendPrior28d).toBe(1);
    expect(metrics.myCommentWeeklyTrendMembers28d).toBe(1);

    const unavailable = summarizeBatch85AdminMetrics({
      now: NOW,
      posts: null, media: null, mediaTypeKnown: false,
      groups: null, groupTopicKnown: false, events: null,
      rsvps: null, rsvpCityKnown: false,
      members: null, memberInterestKnown: false,
      checkins: null, checkinPhotoKnown: false,
      comments: null,
    });
    expect(Object.values(unavailable).every((value) => value === null))
      .toBe(true);
  });
});
