import { describe, expect, it } from 'vitest';
import {
  summarizeAttendeeFollowSummary, summarizeBatch74AdminMetrics,
  summarizeBoardHashtagRank, summarizeChallengeRegions,
  summarizeMyGroupActivityWeek, summarizeNotificationMonth,
  summarizeParticipantInterestRank,
} from './batch74Tools';

const NOW = new Date('2026-12-16T12:00:00');
const DAY = 86_400_000;
const iso = (daysFromNow: number) =>
  new Date(NOW.getTime() + daysFromNow * DAY).toISOString();

describe('batch74 my group activity week', () => {
  it('counts held and upcoming meetups in my groups only', () => {
    const summary = summarizeMyGroupActivityWeek({
      groups: [
        { id: 'g1', name: 'Readers', member: true, mine: false, sample: false },
        { id: 'g2', name: 'Runners', member: false, mine: true, sample: false },
        { id: 'g3', name: 'Quiet', member: true, mine: false, sample: false },
        { id: 'g4', name: 'Other', member: false, mine: false, sample: false },
        { id: 'g5', name: 'Seed', member: true, mine: false, sample: false, seed: true },
      ],
      meetups: [
        { id: 'm1', communityId: 'g1', communityName: 'Readers', title: 'Held', startsAt: iso(-2), goingCount: 5, member: true, rsvpedByMe: true, mine: false, sample: false },
        { id: 'm2', communityId: 'g1', communityName: 'Readers', title: 'Next', startsAt: iso(2), goingCount: 7, member: true, rsvpedByMe: true, mine: false, sample: false },
        { id: 'm3', communityId: 'g2', communityName: 'Runners', title: 'Run', startsAt: iso(4), goingCount: 9, member: true, rsvpedByMe: false, mine: true, sample: false },
        { id: 'm4', communityId: 'g4', communityName: 'Other', title: 'Nope', startsAt: iso(1), goingCount: 3, member: false, rsvpedByMe: false, mine: false, sample: false },
        { id: 'm5', communityId: 'g5', communityName: 'Seed', title: 'Seed', startsAt: iso(1), goingCount: 3, member: true, rsvpedByMe: false, mine: false, sample: false, seed: true },
        { id: 'm6', communityId: 'g1', communityName: 'Readers', title: 'Far', startsAt: iso(20), goingCount: 3, member: true, rsvpedByMe: false, mine: false, sample: false },
      ],
      now: NOW,
    });
    expect(summary.myGroups).toBe(3);
    expect(summary.activeGroups).toBe(2);
    expect(summary.quietGroups).toBe(1);
    expect(summary.held7d).toBe(1);
    expect(summary.upcoming7d).toBe(2);
    expect(summary.going).toBe(16);
    expect(summary.myGoing).toBe(2);
    expect(summary.rows[0].communityName).toBe('Readers');
    expect(summary.rows[0].nextTitle).toBe('Next');
    expect(summary.quiet).toBe(false);
  });
});

describe('batch74 challenge regions', () => {
  it('groups open-challenge participants by declared city', () => {
    const summary = summarizeChallengeRegions({
      challenges: [
        { id: 'c1', title: 'Run', phase: 'active' },
        { id: 'c2', title: 'Read', phase: 'upcoming' },
        { id: 'c3', title: 'Old', phase: 'ended' },
        { id: 'c4', title: 'Seed', phase: 'active', seed: true },
      ],
      participants: [
        { challengeId: 'c1', userId: 'u1' },
        { challengeId: 'c1', userId: 'u2' },
        { challengeId: 'c2', userId: 'u1' },
        { challengeId: 'c2', userId: 'u3' },
        { challengeId: 'c3', userId: 'u1' },
        { challengeId: 'c4', userId: 'u2' },
        { challengeId: 'c1', userId: 'u1' },
      ],
      cities: { u1: 'Seoul', u2: 'seoul', u3: '' },
      myCity: 'Seoul',
    });
    expect(summary.participations).toBe(4);
    expect(summary.known).toBe(3);
    expect(summary.unknown).toBe(1);
    expect(summary.kinds).toBe(1);
    expect(summary.rows[0].members).toBe(2);
    expect(summary.rows[0].challenges).toBe(2);
    expect(summary.rows[0].active).toBe(1);
    expect(summary.rows[0].upcoming).toBe(1);
    expect(summary.rows[0].myRegion).toBe(true);
    expect(summary.rows[0].topTitle).toBe('Run');
  });
});

describe('batch74 attendee follow summary', () => {
  it('summarizes readable follow links with me', () => {
    const summary = summarizeAttendeeFollowSummary({
      attendees: [
        { userId: 'me', displayName: 'Me', username: 'me', interests: ['Books'] },
        { userId: 'a', displayName: 'A', username: 'a', interests: ['Books', 'Food'] },
        { userId: 'b', displayName: 'B', username: 'b', interests: ['Food'] },
        { userId: 'c', displayName: 'C', username: 'c', interests: [] },
        { userId: 'd', displayName: 'D', username: 'd', interests: ['Books'] },
      ],
      myUserId: 'me',
      myInterests: ['Books'],
      followingIds: ['a', 'b'],
      followerIds: ['a', 'c'],
    });
    expect(summary.attendees).toBe(4);
    expect(summary.following).toBe(2);
    expect(summary.followers).toBe(2);
    expect(summary.mutual).toBe(1);
    expect(summary.notYet).toBe(1);
    expect(summary.connectedSharePercent).toBe(75);
    expect(summary.rows[0].userId).toBe('a');
    expect(summary.rows[0].relation).toBe('mutual');
    expect(summary.rows[0].sharedInterests).toEqual(['Books']);
  });
});

describe('batch74 board hashtag ranking', () => {
  it('ranks member hashtags, announcements and markers excluded', () => {
    const summary = summarizeBoardHashtagRank({
      posts: [
        { id: 'p1', userId: 'u1', body: 'Hello #Books #Coffee', createdAt: iso(-1), kind: 'post', photoUrl: 'x' },
        { id: 'p2', userId: 'u2', body: 'More #books', createdAt: iso(-10), kind: 'post', photoUrl: null },
        { id: 'p3', userId: 'u1', body: '#Coffee again', createdAt: iso(-2), kind: 'post', photoUrl: null },
        { id: 'p4', userId: 'u3', body: '#Books notice', createdAt: iso(-1), kind: 'announcement', photoUrl: null },
        { id: 'p5', userId: 'u3', body: '#MOARules internal', createdAt: iso(-1), kind: 'post', photoUrl: null },
        { id: 'p6', userId: 'u2', body: 'no tags', createdAt: iso(-1), kind: 'post', photoUrl: null },
      ],
      now: NOW,
    });
    expect(summary.boardPosts).toBe(5);
    expect(summary.taggedPosts).toBe(3);
    expect(summary.kinds).toBe(2);
    expect(summary.authors).toBe(2);
    const books = summary.rows.find(
      (row) => row.tag.toLowerCase() === 'books');
    expect(books?.posts).toBe(2);
    expect(books?.recent7d).toBe(1);
    expect(books?.prior7d).toBe(1);
    expect(books?.direction).toBe('flat');
    expect(books?.latestPostId).toBe('p1');
  });
});

describe('batch74 participant interest ranking', () => {
  it('ranks declared interests with progress and completions', () => {
    const summary = summarizeParticipantInterestRank({
      participants: [
        { userId: 'me', checkinCount: 5, progress: 50, completed: false, mine: true, isCreator: true },
        { userId: 'a', checkinCount: 10, progress: 100, completed: true, mine: false, isCreator: false },
        { userId: 'b', checkinCount: 3, progress: 30, completed: false, mine: false, isCreator: false },
        { userId: 'c', checkinCount: 1, progress: 10, completed: false, mine: false, isCreator: false },
      ],
      interests: {
        me: ['Running'], a: ['Running', 'Food'], b: ['Running'],
      },
      myInterests: ['Running'],
    });
    expect(summary.participants).toBe(4);
    expect(summary.known).toBe(3);
    expect(summary.kinds).toBe(2);
    expect(summary.sharedMembers).toBe(2);
    expect(summary.rows[0].interest).toBe('Running');
    expect(summary.rows[0].members).toBe(3);
    expect(summary.rows[0].checkins).toBe(18);
    expect(summary.rows[0].averageProgress).toBe(60);
    expect(summary.rows[0].completed).toBe(1);
    expect(summary.rows[0].creators).toBe(1);
    expect(summary.rows[0].sharedWithMe).toBe(2);
    expect(summary.rows[0].mine).toBe(true);
  });
});

describe('batch74 notification month', () => {
  it('compares 30 days with the prior 30 by kind', () => {
    const summary = summarizeNotificationMonth({
      notifications: [
        { id: 'n1', type: 'like', actorId: 'a', read: false, createdAt: iso(0) },
        { id: 'n2', type: 'comment', actorId: 'b', read: true, createdAt: iso(-3) },
        { id: 'n3', type: 'challenge_checkin', actorId: 'a', read: false, createdAt: iso(-20) },
        { id: 'n4', type: 'follow', actorId: 'c', read: true, createdAt: iso(-40) },
        { id: 'n1', type: 'like', actorId: 'a', read: false, createdAt: iso(0) },
        { id: 'n5', type: 'like', actorId: 'a', read: true, createdAt: iso(-90) },
      ],
      now: NOW,
    });
    expect(summary.total30d).toBe(3);
    expect(summary.prior30d).toBe(1);
    expect(summary.unread30d).toBe(2);
    expect(summary.today).toBe(1);
    expect(summary.actors30d).toBe(2);
    expect(summary.direction).toBe('up');
    expect(summary.rows.map((row) => row.kind).sort())
      .toEqual(['challenge', 'comment', 'like']);
    expect(summary.weeks[3].count).toBe(2);
  });
});

describe('batch74 admin metrics', () => {
  it('aggregates counts only and keeps nulls for unreadable inputs', () => {
    const metrics = summarizeBatch74AdminMetrics({
      events: [
        { id: 'e1', communityId: 'g1', startsAt: iso(2), seed: false },
        { id: 'e2', communityId: 'g1', startsAt: iso(-2), seed: false },
        { id: 'e3', communityId: 'g2', startsAt: iso(3), seed: true },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going' },
        { eventId: 'e1', userId: 'u2', status: 'going' },
        { eventId: 'e2', userId: 'u1', status: 'going' },
      ],
      challenges: [
        { id: 'c1', phase: 'active', seed: false },
        { id: 'c2', phase: 'ended', seed: false },
      ],
      participants: [
        { challengeId: 'c1', userId: 'u1' },
        { challengeId: 'c1', userId: 'u2' },
        { challengeId: 'c2', userId: 'u1' },
      ],
      profiles: [
        { id: 'u1', city: 'Seoul', visibility: 'public', interests: ['Running'] },
        { id: 'u2', city: 'Busan', visibility: 'private', interests: ['Food'] },
      ],
      profileInterestsKnown: true,
      follows: [
        { followerId: 'u1', followedId: 'u2', status: 'active' },
        { followerId: 'u2', followedId: 'u1', status: 'pending' },
      ],
      boardPosts: [
        { id: 'p1', communityId: 'g1', userId: 'u1', body: '#Books hi', kind: 'post', createdAt: iso(-1) },
        { id: 'p2', communityId: 'g1', userId: 'u2', body: '#Books notice', kind: 'announcement', createdAt: iso(-1) },
      ],
      notifications: [
        { id: 'n1', userId: 'u1', read: false, createdAt: iso(-1) },
        { id: 'n2', userId: 'u1', read: true, createdAt: iso(-40) },
      ],
      now: NOW,
    });
    expect(metrics.groupActivityWeekGroups).toBe(1);
    expect(metrics.groupActivityWeekMeetups).toBe(2);
    expect(metrics.groupActivityWeekGoing).toBe(3);
    expect(metrics.challengeRegionKnown).toBe(1);
    expect(metrics.challengeRegionKinds).toBe(1);
    expect(metrics.challengeRegionChallenges).toBe(1);
    expect(metrics.attendeeFollowPairsActive).toBe(1);
    expect(metrics.attendeeFollowMembersActive).toBe(2);
    expect(metrics.attendeeFollowMeetupsUpcoming).toBe(1);
    expect(metrics.boardHashtagPosts30d).toBe(1);
    expect(metrics.boardHashtagTags30d).toBe(1);
    expect(metrics.participantInterestMembers).toBe(1);
    expect(metrics.participantInterestRankKinds).toBe(1);
    expect(metrics.notifMonth30d).toBe(1);
    expect(metrics.notifMonthUnread30d).toBe(1);
    expect(metrics.notifMonthMembers30d).toBe(1);

    const unavailable = summarizeBatch74AdminMetrics({
      events: null, rsvps: null, challenges: null, participants: null,
      profiles: null, profileInterestsKnown: false, follows: null,
      boardPosts: null, notifications: null, now: NOW,
    });
    expect(Object.values(unavailable).every((value) => value === null))
      .toBe(true);
  });
});
