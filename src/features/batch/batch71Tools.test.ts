import { describe, expect, it } from 'vitest';
import {
  summarizeAttendeeInterestRank, summarizeBatch71AdminMetrics,
  summarizeCheckinWeeklyTrend, summarizeGroupMemberActivityTrend,
  summarizeMeetupCategoryRank, summarizeMyFollowerWeek,
  summarizePhotoAuthors,
} from './batch71Tools';

const NOW = new Date('2026-12-16T12:00:00');
const DAY = 86_400_000;
const at = (daysFromNow: number) =>
  new Date(NOW.getTime() + daysFromNow * DAY).toISOString();

describe('summarizePhotoAuthors', () => {
  it('ranks authors and skips sample/scheduled/text posts', () => {
    const summary = summarizePhotoAuthors({
      now: NOW,
      posts: [
        { id: 'p1', authorId: 'a', displayName: 'A', imageUrls: ['1', '2'], likeCount: 3, commentCount: 1, createdAt: at(-1), sample: false },
        { id: 'p2', authorId: 'a', displayName: 'A', imageUrls: ['3'], likeCount: 0, commentCount: 0, createdAt: at(-20), sample: false },
        { id: 'p3', authorId: 'b', displayName: 'B', imageUrls: ['4'], likeCount: 9, commentCount: 0, createdAt: at(-2), sample: false },
        { id: 'p4', authorId: 'c', displayName: 'C', imageUrls: ['5'], likeCount: 0, commentCount: 0, createdAt: at(-1), sample: true },
        { id: 'p5', authorId: 'c', displayName: 'C', imageUrls: [], likeCount: 0, commentCount: 0, createdAt: at(-1), sample: false },
        { id: 'p6', authorId: 'c', displayName: 'C', imageUrls: ['6'], likeCount: 0, commentCount: 0, createdAt: at(-1), sample: false, scheduledAt: at(1) },
      ],
    });
    expect(summary.photoPosts).toBe(3);
    expect(summary.photos).toBe(4);
    expect(summary.authors).toBe(2);
    expect(summary.last7d).toBe(2);
    expect(summary.rows[0].authorId).toBe('a');
    expect(summary.rows[0].sharePercent).toBe(67);
    expect(summary.rows[0].multiPhoto).toBe(1);
    expect(summary.quiet).toBe(false);
  });
});

describe('summarizeMeetupCategoryRank', () => {
  it('ranks by demand and skips sample/seed/past', () => {
    const summary = summarizeMeetupCategoryRank({
      now: NOW,
      meetups: [
        { id: 'm1', topic: 'Books', title: 'Read', startsAt: at(2), capacity: 10, priceKrw: 0, goingCount: 8, waitlistCount: 2, sample: false },
        { id: 'm2', topic: 'books', title: 'Read 2', startsAt: at(9), capacity: null, priceKrw: 5000, goingCount: 4, waitlistCount: 0, sample: false },
        { id: 'm3', topic: 'Running', title: 'Run', startsAt: at(1), capacity: 20, priceKrw: 0, goingCount: 5, waitlistCount: 0, sample: false },
        { id: 'm4', topic: 'Running', title: 'Sample', startsAt: at(1), capacity: 20, priceKrw: 0, goingCount: 99, waitlistCount: 0, sample: true },
        { id: 'm5', topic: 'Cooking', title: 'Past', startsAt: at(-1), capacity: 5, priceKrw: 0, goingCount: 5, waitlistCount: 0, sample: false },
      ],
    });
    expect(summary.meetups).toBe(3);
    expect(summary.kinds).toBe(2);
    expect(summary.rows[0].topic).toBe('books');
    expect(summary.rows[0].demand).toBe(16);
    expect(summary.rows[0].avgGoing).toBe(6);
    expect(summary.rows[0].seatsLeft).toBe(2);
    expect(summary.rows[0].nextId).toBe('m1');
  });
});

describe('summarizeAttendeeInterestRank', () => {
  it('ranks shared interests with pairs and my flag', () => {
    const summary = summarizeAttendeeInterestRank({
      myInterests: ['Books'],
      attendees: [
        { userId: 'a', interests: ['Books', 'Running'] },
        { userId: 'b', interests: ['books'] },
        { userId: 'c', interests: ['Books', 'Cooking'] },
        { userId: 'd', interests: [] },
        { userId: 'a', interests: ['Cooking'] },
      ],
    });
    expect(summary.attendees).toBe(4);
    expect(summary.withInterests).toBe(3);
    expect(summary.sharedKinds).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      interest: 'books', attendees: 3, sharePercent: 75,
      pairs: 3, mine: true,
    });
  });
});

describe('summarizeGroupMemberActivityTrend', () => {
  it('buckets four weeks against the prior four', () => {
    const summary = summarizeGroupMemberActivityTrend({
      now: NOW,
      members: [
        { userId: 'a', status: 'active', joinedAt: at(-2) },
        { userId: 'b', status: 'pending', joinedAt: at(-2) },
        { userId: 'c', status: 'active', joinedAt: null },
      ],
      posts: [
        { id: 'p1', userId: 'a', kind: 'post', createdAt: at(-1) },
        { id: 'p2', userId: 'b', kind: 'post', createdAt: at(-8) },
        { id: 'p3', userId: 'a', kind: 'announcement', createdAt: at(-1) },
        { id: 'p4', userId: 'a', kind: 'post', createdAt: at(-35) },
      ],
    });
    expect(summary.posts28d).toBe(2);
    expect(summary.postsPrior28d).toBe(1);
    expect(summary.authors28d).toBe(2);
    expect(summary.joins28d).toBe(1);
    expect(summary.direction).toBe('up');
    expect(summary.weeks[0].posts).toBe(1);
    expect(summary.weeks[1].posts).toBe(1);
  });
});

describe('summarizeCheckinWeeklyTrend', () => {
  it('buckets weeks and excludes rejected check-ins', () => {
    const summary = summarizeCheckinWeeklyTrend({
      now: NOW,
      checkins: [
        { userId: 'a', createdAt: at(-1), photoUrl: 'x', reviewStatus: 'approved' },
        { userId: 'b', createdAt: at(-2), photoUrl: null, reviewStatus: 'pending' },
        { userId: 'a', createdAt: at(-9), photoUrl: null, reviewStatus: 'approved' },
        { userId: 'c', createdAt: at(-1), photoUrl: 'y', reviewStatus: 'rejected' },
        { userId: 'a', createdAt: at(-40), photoUrl: null, reviewStatus: 'approved' },
      ],
    });
    expect(summary.checkins28d).toBe(3);
    expect(summary.checkinsPrior28d).toBe(1);
    expect(summary.members28d).toBe(2);
    expect(summary.photo28d).toBe(1);
    expect(summary.bestWeeksAgo).toBe(0);
    expect(summary.direction).toBe('up');
  });
});

describe('summarizeMyFollowerWeek', () => {
  it('counts new, prior, pending and mutual followers', () => {
    const summary = summarizeMyFollowerWeek({
      now: NOW,
      followingIds: ['a', 'z'],
      followers: [
        { followerId: 'a', status: 'active', createdAt: at(0) },
        { followerId: 'b', status: 'active', createdAt: at(-3) },
        { followerId: 'c', status: 'active', createdAt: at(-10) },
        { followerId: 'd', status: 'pending', createdAt: at(-1) },
        { followerId: 'a', status: 'active', createdAt: at(-1) },
      ],
    });
    expect(summary.total).toBe(3);
    expect(summary.new7d).toBe(2);
    expect(summary.prior7d).toBe(1);
    expect(summary.pending).toBe(1);
    expect(summary.mutual).toBe(1);
    expect(summary.mutualNew7d).toBe(1);
    expect(summary.direction).toBe('up');
  });

  it('stays quiet when rows are unreadable', () => {
    const summary = summarizeMyFollowerWeek({
      followers: null, followingIds: null, now: NOW,
    });
    expect(summary.quiet).toBe(true);
    expect(summary.direction).toBe('unknown');
  });
});

describe('summarizeBatch71AdminMetrics', () => {
  it('aggregates counts only across the six units', () => {
    const metrics = summarizeBatch71AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'a', createdAt: at(-2) },
        { id: 'p2', userId: 'b', createdAt: at(-40) },
      ],
      media: [
        { postId: 'p1', createdAt: at(-2) },
        { postId: 'p1', createdAt: at(-2) },
        { postId: 'p2', createdAt: at(-40) },
      ],
      events: [
        { id: 'm1', topic: 'Books', startsAt: at(2), seed: false },
        { id: 'm2', topic: 'Running', startsAt: at(3), seed: true },
        { id: 'm3', topic: 'Books', startsAt: at(-1), seed: false },
      ],
      rsvps: [
        { eventId: 'm1', userId: 'a', status: 'going' },
        { eventId: 'm1', userId: 'b', status: 'going' },
        { eventId: 'm1', userId: 'c', status: 'waitlisted' },
      ],
      profiles: [
        { id: 'a', interests: ['Books'] },
        { id: 'b', interests: ['books', 'Running'] },
      ],
      boardPosts: [
        { communityId: 'g1', userId: 'a', createdAt: at(-3) },
        { communityId: 'g1', userId: 'b', createdAt: at(-40) },
      ],
      checkins: [
        { challengeId: 'c1', userId: 'a', createdAt: at(-2), reviewStatus: 'approved' },
        { challengeId: 'c1', userId: 'b', createdAt: at(-2), reviewStatus: 'rejected' },
      ],
      follows: [
        { followerId: 'a', followedId: 'me', status: 'active', createdAt: at(-1) },
        { followerId: 'b', followedId: 'me', status: 'pending', createdAt: at(-1) },
        { followerId: 'c', followedId: 'other', status: 'active', createdAt: at(-20) },
      ],
    });
    expect(metrics.photoAuthorPosts30d).toBe(1);
    expect(metrics.photoAuthorAuthors30d).toBe(1);
    expect(metrics.photoAuthorPhotos30d).toBe(2);
    expect(metrics.meetupCategoryUpcoming).toBe(1);
    expect(metrics.meetupCategoryKinds).toBe(1);
    expect(metrics.meetupCategoryGoing).toBe(2);
    expect(metrics.attendeeInterestMeetups).toBe(1);
    expect(metrics.attendeeInterestAttendees).toBe(2);
    expect(metrics.attendeeInterestKinds).toBe(2);
    expect(metrics.groupTrendBoardPosts28d).toBe(1);
    expect(metrics.groupTrendAuthors28d).toBe(1);
    expect(metrics.groupTrendGroups28d).toBe(1);
    expect(metrics.checkinWeekCheckins28d).toBe(1);
    expect(metrics.checkinWeekMembers28d).toBe(1);
    expect(metrics.checkinWeekChallenges28d).toBe(1);
    expect(metrics.followerWeekNew7d).toBe(1);
    expect(metrics.followerWeekMembers7d).toBe(1);
    expect(metrics.followerWeekPending).toBe(1);
  });

  it('keeps metrics null when inputs are unreadable', () => {
    const metrics = summarizeBatch71AdminMetrics({
      now: NOW,
      posts: null, media: null, events: null, rsvps: null,
      profiles: null, boardPosts: null, checkins: null, follows: null,
    });
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
  });
});
