import { describe, expect, it } from 'vitest';
import {
  BATCH76_ADMIN_UNAVAILABLE, summarizeAttendeeInterestTrend,
  summarizeBatch76AdminMetrics, summarizeBoardPhotoTrend,
  summarizeGroupTopicTrend, summarizeMyInterestWeek,
  summarizeMyMeetupMonth, summarizeParticipantFollowSummary,
} from './batch76Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86400000).toISOString();
const isoFuture = (daysAhead: number) =>
  new Date(NOW.getTime() + daysAhead * 86400000).toISOString();

describe('summarizeMyInterestWeek', () => {
  it('counts my interests and excludes sample, seed, scheduled', () => {
    const summary = summarizeMyInterestWeek({
      now: NOW,
      interests: ['Food', 'travel', 'food'],
      posts: [
        { id: 'p1', authorId: 'u1', createdAt: iso(1),
          topics: ['food'], likeCount: 2, commentCount: 1 },
        { id: 'p2', authorId: 'u2', createdAt: iso(10),
          topics: ['food'] },
        { id: 'p3', authorId: 'u3', createdAt: iso(1),
          topics: ['travel'], sample: true },
        { id: 'p4', authorId: 'u4', createdAt: iso(1),
          topics: ['travel'], scheduledAt: isoFuture(1) },
        { id: 'p5', authorId: 'u5', createdAt: iso(1),
          topics: ['books'] },
      ],
      meetups: [
        { id: 'm1', topic: 'food', title: 'Dinner',
          startsAt: isoFuture(2), goingCount: 5 },
        { id: 'm2', topic: 'food', title: 'Seed',
          startsAt: isoFuture(2), seed: true },
        { id: 'm3', topic: 'travel', title: 'Far',
          startsAt: isoFuture(20) },
      ],
      challenges: [
        { id: 'c1', topic: 'travel', startsOn: iso(2),
          endsOn: isoFuture(10) },
        { id: 'c2', topic: 'food', startsOn: iso(30),
          endsOn: iso(2) },
      ],
      groups: [
        { id: 'g1', topic: 'food' },
        { id: 'g2', topic: 'travel', status: 'archived' },
      ],
    });
    expect(summary.interests).toBe(2);
    expect(summary.posts7d).toBe(1);
    expect(summary.postsPrior7d).toBe(1);
    expect(summary.meetupsNext7d).toBe(1);
    expect(summary.challengesSoon).toBe(1);
    expect(summary.groups).toBe(1);
    expect(summary.rows[0].interest).toBe('food');
    expect(summary.rows[0].reactions7d).toBe(3);
    expect(summary.quiet).toBe(false);
  });

  it('is quiet without interests or activity', () => {
    const summary = summarizeMyInterestWeek({
      now: NOW, interests: [], posts: [], meetups: [],
      challenges: [], groups: [],
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('summarizeGroupTopicTrend', () => {
  it('trends group topics and keeps unreadable members unknown', () => {
    const summary = summarizeGroupTopicTrend({
      now: NOW,
      groups: [
        { id: 'g1', name: 'Foodies', topic: 'food',
          memberCount: 10, upcomingCount: 3, createdAt: iso(3),
          member: true },
        { id: 'g2', name: 'Chefs', topic: 'food',
          memberCount: null, upcomingCount: 1 },
        { id: 'g3', name: 'Seed', topic: 'food',
          memberCount: 99, seed: true },
        { id: 'g4', name: 'Old', topic: 'travel',
          memberCount: 5, status: 'archived' },
      ],
      meetups: [
        { id: 'm1', communityId: 'g1', startsAt: isoFuture(5),
          goingCount: 4 },
        { id: 'm2', communityId: 'g2', startsAt: isoFuture(40) },
        { id: 'm3', communityId: 'ghost', startsAt: isoFuture(5) },
        { id: 'm4', communityId: 'g1', startsAt: isoFuture(90) },
      ],
    });
    expect(summary.groups).toBe(2);
    expect(summary.next28d).toBe(1);
    expect(summary.following28d).toBe(1);
    expect(summary.newGroups28d).toBe(1);
    expect(summary.unassignedMeetups).toBe(1);
    expect(summary.rows[0].knownMembers).toBe(10);
    expect(summary.rows[0].unknownMemberGroups).toBe(1);
    expect(summary.rows[0].myGroups).toBe(1);
    expect(summary.rows[0].representativeGroupId).toBe('g1');
  });
});

describe('summarizeAttendeeInterestTrend', () => {
  it('compares cohorts by share and leaves undated unknown', () => {
    const summary = summarizeAttendeeInterestTrend({
      now: NOW,
      myInterests: ['food'],
      attendees: [
        { userId: 'u1', interests: ['food', 'travel'] },
        { userId: 'u2', interests: ['food'] },
        { userId: 'u3', interests: ['travel'] },
        { userId: 'u4', interests: ['books'] },
        { userId: 'u5', interests: ['food'],
          visibility: 'private' },
      ],
      rsvpDates: [
        { userId: 'u1', createdAt: iso(1) },
        { userId: 'u2', createdAt: iso(2) },
        { userId: 'u3', createdAt: iso(20) },
        { userId: 'u5', createdAt: iso(1) },
      ],
    });
    expect(summary.attendees).toBe(5);
    expect(summary.recentAttendees).toBe(3);
    expect(summary.earlierAttendees).toBe(1);
    expect(summary.unknownDate).toBe(1);
    const food = summary.rows.find((row) => row.interest === 'food');
    expect(food?.recent).toBe(2);
    expect(food?.mine).toBe(true);
    expect(food?.direction).toBe('new');
  });
});

describe('summarizeBoardPhotoTrend', () => {
  it('buckets photo posts and excludes announcements', () => {
    const summary = summarizeBoardPhotoTrend({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'u1', displayName: 'Ana',
          createdAt: iso(1), kind: 'post', category: 'review',
          photoPath: 'a.jpg' },
        { id: 'p2', userId: 'u2', createdAt: iso(2),
          kind: 'post', category: 'general' },
        { id: 'p3', userId: 'u1', createdAt: iso(10),
          kind: 'post', category: 'review', photoUrl: 'x' },
        { id: 'p4', userId: 'u3', createdAt: iso(40),
          kind: 'post', category: 'general', photoPath: 'b.jpg' },
        { id: 'p5', userId: 'u4', createdAt: iso(1),
          kind: 'announcement', photoPath: 'c.jpg' },
      ],
    });
    expect(summary.posts28d).toBe(3);
    expect(summary.photoPosts28d).toBe(2);
    expect(summary.priorPhotoPosts28d).toBe(1);
    expect(summary.authors28d).toBe(1);
    expect(summary.topCategory).toBe('review');
    expect(summary.latestPhotoPostId).toBe('p1');
    expect(summary.weeks[3].photoPosts).toBe(1);
  });
});

describe('summarizeParticipantFollowSummary', () => {
  it('summarizes only links between me and participants', () => {
    const summary = summarizeParticipantFollowSummary({
      myUserId: 'me',
      myInterests: ['food'],
      followingIds: ['u1', 'u2'],
      followerIds: ['u1', 'u3'],
      participants: [
        { userId: 'me', displayName: 'Me', mine: true },
        { userId: 'u1', displayName: 'Ana', checkinCount: 5,
          progress: 50, interests: ['food', 'travel'] },
        { userId: 'u2', displayName: 'Ben', checkinCount: 0,
          interests: ['food'], visibility: 'private' },
        { userId: 'u3', displayName: 'Cho', checkinCount: 2 },
        { userId: 'u4', displayName: 'Dan', checkinCount: 9 },
      ],
    });
    expect(summary.participants).toBe(4);
    expect(summary.following).toBe(2);
    expect(summary.followers).toBe(2);
    expect(summary.mutual).toBe(1);
    expect(summary.notYet).toBe(1);
    expect(summary.connectedSharePercent).toBe(75);
    expect(summary.connectedActive).toBe(2);
    expect(summary.rows[0].relation).toBe('mutual');
    expect(summary.rows[0].sharedInterests).toEqual(['food']);
    const ben = summary.rows.find((row) => row.userId === 'u2');
    expect(ben?.sharedInterests).toEqual([]);
  });
});

describe('summarizeMyMeetupMonth', () => {
  it('compares this month with last and excludes seed', () => {
    const summary = summarizeMyMeetupMonth({
      now: NOW,
      meetups: [
        { id: 'm1', title: 'Dinner', communityId: 'g1',
          communityName: 'Foodies',
          startsAt: '2026-12-20T10:00:00Z', myStatus: 'going' },
        { id: 'm2', title: 'Walk', communityId: 'g2',
          startsAt: '2026-12-05T10:00:00Z', myStatus: 'waitlisted' },
        { id: 'm3', title: 'Mine', communityId: 'g1',
          startsAt: '2026-12-10T10:00:00Z', hosting: true },
        { id: 'm4', title: 'Last', communityId: 'g1',
          startsAt: '2026-11-15T10:00:00Z', myStatus: 'going' },
        { id: 'm5', title: 'Seed', communityId: 'g1',
          startsAt: '2026-12-12T10:00:00Z', myStatus: 'going',
          seed: true },
        { id: 'm6', title: 'Other', communityId: 'g1',
          startsAt: '2026-12-12T10:00:00Z', myStatus: 'cancelled' },
      ],
    });
    expect(summary.going).toBe(1);
    expect(summary.waitlisted).toBe(1);
    expect(summary.hosting).toBe(1);
    expect(summary.priorGoing).toBe(1);
    expect(summary.groups).toBe(2);
    expect(summary.nextTitle).toBe('Dinner');
    expect(summary.quiet).toBe(false);
  });
});

describe('summarizeBatch76AdminMetrics', () => {
  it('aggregates counts only and keeps null inputs null', () => {
    const metrics = summarizeBatch76AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'u1', createdAt: iso(1) },
        { id: 'p2', userId: 'u2', createdAt: iso(20) },
      ],
      topics: [
        { postId: 'p1', topic: 'food' },
        { postId: 'p2', topic: 'travel' },
      ],
      communities: [
        { id: 'g1', topic: 'food', status: 'active' },
        { id: 'g2', topic: 'travel', status: 'archived' },
      ],
      communityTopicKnown: true,
      events: [
        { id: 'e1', communityId: 'g1', startsAt: isoFuture(5),
          createdBy: 'u1' },
        { id: 'e2', communityId: 'g1', startsAt: isoFuture(40),
          createdBy: 'u2' },
        { id: 'e3', communityId: 'g1',
          startsAt: '2026-12-20T10:00:00Z', createdBy: 'u1' },
      ],
      rsvps: [
        { eventId: 'e3', userId: 'u2', status: 'going',
          createdAt: iso(1) },
        { eventId: 'e3', userId: 'u3', status: 'waitlisted',
          createdAt: iso(20) },
        { eventId: 'e1', userId: 'u4', status: 'going',
          createdAt: iso(30) },
      ],
      rsvpDateKnown: true,
      profiles: [
        { id: 'u2', interests: ['food'] },
        { id: 'u4', interests: ['travel', 'food'] },
        { id: 'u9', interests: ['books'] },
      ],
      boardPosts: [
        { id: 'b1', userId: 'u1', createdAt: iso(1),
          kind: 'post', hasPhoto: true },
        { id: 'b2', userId: 'u2', createdAt: iso(40),
          kind: 'post', hasPhoto: true },
        { id: 'b3', userId: 'u3', createdAt: iso(1),
          kind: 'announcement', hasPhoto: true },
      ],
      boardPhotoKnown: true,
      participants: [
        { challengeId: 'c1', userId: 'u1' },
        { challengeId: 'c1', userId: 'u2' },
        { challengeId: 'c2', userId: 'u3' },
      ],
      follows: [
        { followerId: 'u1', followedId: 'u2', status: 'active' },
        { followerId: 'u1', followedId: 'u3', status: 'active' },
      ],
    });
    expect(metrics.interestWeekPosts7d).toBe(1);
    expect(metrics.interestWeekKinds7d).toBe(1);
    expect(metrics.groupTopicTrendGroups).toBe(1);
    expect(metrics.groupTopicTrendNext28d).toBe(2);
    expect(metrics.groupTopicTrendFollowing28d).toBe(1);
    expect(metrics.attendeeInterestTrendRecent7d).toBe(1);
    expect(metrics.attendeeInterestTrendEarlier).toBe(1);
    expect(metrics.attendeeInterestTrendKinds).toBe(2);
    expect(metrics.boardPhotoTrend28d).toBe(1);
    expect(metrics.boardPhotoTrendPrior28d).toBe(1);
    expect(metrics.participantFollowSummaryMembers).toBe(3);
    expect(metrics.participantFollowSummaryPairs).toBe(1);
    expect(metrics.participantFollowSummaryChallenges).toBe(1);
    expect(metrics.myMeetupMonthGoing).toBe(2);
    expect(metrics.myMeetupMonthWaitlisted).toBe(1);
    expect(metrics.myMeetupMonthHosts).toBe(1);
  });

  it('keeps unknown columns null instead of fake zero', () => {
    const metrics = summarizeBatch76AdminMetrics({
      now: NOW,
      posts: null, topics: null, communities: [], 
      communityTopicKnown: false, events: [], rsvps: [],
      rsvpDateKnown: false, profiles: null, boardPosts: [],
      boardPhotoKnown: false, participants: null, follows: null,
    });
    expect(metrics.interestWeekPosts7d).toBeNull();
    expect(metrics.groupTopicTrendGroups).toBeNull();
    expect(metrics.attendeeInterestTrendRecent7d).toBeNull();
    expect(metrics.boardPhotoTrend28d).toBeNull();
    expect(metrics.participantFollowSummaryMembers).toBeNull();
    expect(BATCH76_ADMIN_UNAVAILABLE.myMeetupMonthGoing).toBeNull();
  });
});
