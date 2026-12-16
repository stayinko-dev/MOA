import { describe, expect, it } from 'vitest';
import {
  summarizeAttendeeActivity, summarizeBatch62AdminMetrics,
  summarizeGroupMemberInterests, summarizeMyGroupActivity,
  summarizeNewMeetups, summarizeParticipantRegions,
  summarizeRecommendedChallenges,
} from './batch62Tools';

// Wednesday 2026-12-16 local noon.
const NOW = new Date(2026, 11, 16, 12, 0, 0);
const iso = (daysAgo: number, hour = 10) => {
  const date = new Date(2026, 11, 16 - daysAgo, hour, 0, 0);
  return date.toISOString();
};
const day = (offset: number) => {
  const date = new Date(2026, 11, 16 + offset);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

describe('recommended challenges', () => {
  const challenge = (over: Record<string, unknown> = {}) => ({
    id: 'c1', title: 'Run', topic: 'running', startsOn: day(3),
    endsOn: day(16), totalDays: 14, participantCount: 8,
    joined: false, mine: false, seed: false, ...over,
  });

  it('ranks interest matches first with reasons, excludes joined/seed/ended', () => {
    const summary = summarizeRecommendedChallenges({
      challenges: [
        challenge(),
        challenge({ id: 'c2', topic: 'books', startsOn: day(-2),
          endsOn: day(20), totalDays: 23, participantCount: 30 }),
        challenge({ id: 'c3', joined: true }),
        challenge({ id: 'c4', seed: true }),
        challenge({ id: 'c5', startsOn: day(-20), endsOn: day(-1) }),
        challenge({ id: 'c6', mine: true }),
        challenge({ id: 'c7', startsOn: day(40), endsOn: day(50) }),
      ],
      interests: ['Running'],
      now: NOW,
    });
    expect(summary.total).toBe(2);
    expect(summary.rows[0].id).toBe('c1');
    expect(summary.rows[0].reasons).toContain('interest');
    expect(summary.rows[0].reasons).toContain('startingSoon');
    expect(summary.rows[0].reasons).toContain('popular');
    expect(summary.rows[0].reasons).toContain('short');
    expect(summary.rows[1].reasons).toContain('running');
    expect(summary.interestMatches).toBe(1);
    expect(summary.startingSoon).toBe(1);
    expect(summary.running).toBe(1);
    expect(summary.participants).toBe(38);
    expect(summary.quiet).toBe(false);
  });

  it('is quiet with nothing eligible', () => {
    const summary = summarizeRecommendedChallenges({
      challenges: [challenge({ joined: true })],
      interests: [],
      now: NOW,
    });
    expect(summary.quiet).toBe(true);
    expect(summary.rows).toEqual([]);
  });
});

describe('new meetups', () => {
  const meetup = (over: Record<string, unknown> = {}) => ({
    id: 'm1', title: 'Walk', topic: 'walking', startsAt: iso(-3),
    goingCount: 4, capacity: 10, priceKrw: 0, rsvpedByMe: false,
    sample: false, seed: false, ...over,
  });

  it('counts recently created upcoming meetups only', () => {
    const summary = summarizeNewMeetups({
      meetups: [
        meetup(),
        meetup({ id: 'm2', topic: 'books', priceKrw: 5000,
          goingCount: 2, capacity: null, rsvpedByMe: true }),
        meetup({ id: 'm3' }),
        meetup({ id: 'm4', sample: true }),
        meetup({ id: 'm5', startsAt: iso(1) }),
        meetup({ id: 'm6' }),
      ],
      createdAtById: {
        m1: iso(0), m2: iso(2), m3: iso(9), m4: iso(0), m5: iso(0),
      },
      now: NOW,
    });
    expect(summary.total).toBe(2);
    expect(summary.createdToday).toBe(1);
    expect(summary.free).toBe(1);
    expect(summary.going).toBe(6);
    expect(summary.topics).toBe(2);
    expect(summary.unknownCreated).toBe(1);
    expect(summary.rows[0].id).toBe('m1');
    expect(summary.rows[0].seatsLeft).toBe(6);
    expect(summary.rows[1].seatsLeft).toBeNull();
  });
});

describe('attendee activity', () => {
  it('counts 30d posts/comments and 7d activity for attendees only', () => {
    const summary = summarizeAttendeeActivity({
      attendees: [
        { userId: 'a', displayName: 'A' },
        { userId: 'b', displayName: 'B' },
        { userId: 'c', displayName: 'C' },
        { userId: 'a', displayName: 'A again' },
      ],
      posts: [
        { userId: 'a', createdAt: iso(1) },
        { userId: 'a', createdAt: iso(40) },
        { userId: 'x', createdAt: iso(1) },
      ],
      comments: [
        { userId: 'a', createdAt: iso(2) },
        { userId: 'b', createdAt: iso(20) },
        { userId: 'b', createdAt: iso(100) },
      ],
      now: NOW,
    });
    expect(summary.attendees).toBe(3);
    expect(summary.active30d).toBe(2);
    expect(summary.active7d).toBe(1);
    expect(summary.posts30d).toBe(1);
    expect(summary.comments30d).toBe(2);
    expect(summary.quietMembers).toBe(1);
    expect(summary.rows[0].userId).toBe('a');
    expect(summary.rows[0].total30d).toBe(2);
  });

  it('is quiet when nobody was active', () => {
    const summary = summarizeAttendeeActivity({
      attendees: [{ userId: 'a', displayName: 'A' }],
      posts: [],
      comments: [{ userId: 'a', createdAt: iso(100) }],
      now: NOW,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('group member interests', () => {
  it('aggregates declared interests, excludes private and pending', () => {
    const summary = summarizeGroupMemberInterests({
      members: [
        { userId: 'me', status: 'active', mine: true,
          interests: ['running', 'books'], visibility: 'private' },
        { userId: 'a', status: 'active',
          interests: ['Running', 'cooking'], visibility: 'public' },
        { userId: 'b', status: 'active',
          interests: ['running'], visibility: 'followers' },
        { userId: 'c', status: 'active',
          interests: ['books'], visibility: 'private' },
        { userId: 'd', status: 'pending',
          interests: ['books'], visibility: 'public' },
        { userId: 'e', status: 'active', interests: [],
          visibility: 'public' },
      ],
      myInterests: ['running'],
    });
    expect(summary.activeMembers).toBe(5);
    expect(summary.membersWithInterests).toBe(3);
    expect(summary.kinds).toBe(3);
    expect(summary.rows[0]).toEqual({
      interest: 'running', members: 3, sharePercent: 100,
    });
    expect(summary.sharedWithMe).toBe(2);
    expect(summary.averageInterests).toBe(1.7);
  });
});

describe('participant regions', () => {
  it('aggregates known cities with check-ins and completions', () => {
    const summary = summarizeParticipantRegions({
      participants: [
        { userId: 'me', mine: true, checkinCount: 5, completed: false },
        { userId: 'a', mine: false, checkinCount: 7, completed: true },
        { userId: 'b', mine: false, checkinCount: 3, completed: false },
        { userId: 'c', mine: false, checkinCount: 2, completed: false },
        { userId: 'a', mine: false, checkinCount: 7, completed: true },
      ],
      cities: { me: 'Seoul', a: 'seoul', b: 'Busan' },
      myCity: 'Seoul',
    });
    expect(summary.participants).toBe(4);
    expect(summary.known).toBe(3);
    expect(summary.unknown).toBe(1);
    expect(summary.kinds).toBe(2);
    expect(summary.rows[0].region).toBe('Seoul');
    expect(summary.rows[0].participants).toBe(2);
    expect(summary.rows[0].checkins).toBe(12);
    expect(summary.rows[0].completed).toBe(1);
    expect(summary.rows[0].mine).toBe(true);
    expect(summary.sameAsMe).toBe(1);
    expect(summary.sameRegionPairs).toBe(1);
  });
});

describe('my group activity', () => {
  it('summarizes active groups and ranks by activity', () => {
    const summary = summarizeMyGroupActivity({
      groups: [
        { id: 'g1', name: 'Runners', role: 'host', status: 'active',
          upcomingMeetups: 2, myGoingUpcoming: 1,
          myBoardPosts30d: 3, boardPosts30d: 9 },
        { id: 'g2', name: 'Readers', role: 'member', status: 'active',
          upcomingMeetups: 0, myGoingUpcoming: 0,
          myBoardPosts30d: 0, boardPosts30d: 0 },
        { id: 'g3', name: 'Cooks', role: 'member', status: 'pending',
          upcomingMeetups: 5, myGoingUpcoming: 0,
          myBoardPosts30d: 0, boardPosts30d: 4 },
        { id: 'g1', name: 'Runners', role: 'host', status: 'active',
          upcomingMeetups: 2, myGoingUpcoming: 1,
          myBoardPosts30d: 3, boardPosts30d: 9 },
      ],
    });
    expect(summary.activeGroups).toBe(2);
    expect(summary.managerGroups).toBe(1);
    expect(summary.pendingGroups).toBe(1);
    expect(summary.upcomingMeetups).toBe(2);
    expect(summary.myGoingUpcoming).toBe(1);
    expect(summary.myBoardPosts30d).toBe(3);
    expect(summary.boardPosts30d).toBe(9);
    expect(summary.quietGroups).toBe(1);
    expect(summary.rows[0].id).toBe('g1');
  });
});

describe('batch62 admin metrics', () => {
  const base = {
    challenges: [
      { id: 'c1', startsOn: day(3), endsOn: day(16) },
      { id: 'c2', startsOn: day(-30), endsOn: day(-1) },
    ],
    participants: [
      { challengeId: 'c1', userId: 'a' },
      { challengeId: 'c1', userId: 'b' },
      { challengeId: 'c2', userId: 'a' },
    ],
    events: [
      { id: 'e1', communityId: 'g1', startsAt: iso(-3),
        createdAt: iso(1), priceKrw: 0, seed: false },
      { id: 'e2', communityId: 'g1', startsAt: iso(-5),
        createdAt: iso(20), priceKrw: 5000, seed: false },
      { id: 'e3', communityId: 'g2', startsAt: iso(-2),
        createdAt: iso(0), priceKrw: 0, seed: true },
    ],
    eventCreatedKnown: true,
    eventPriceKnown: true,
    rsvps: [
      { eventId: 'e1', userId: 'a', status: 'going' },
      { eventId: 'e1', userId: 'b', status: 'going' },
      { eventId: 'e2', userId: 'c', status: 'going' },
      { eventId: 'e1', userId: 'd', status: 'waitlisted' },
    ],
    posts: [
      { userId: 'a', createdAt: iso(2) },
      { userId: 'x', createdAt: iso(2) },
    ],
    comments: [{ userId: 'b', createdAt: iso(3) }],
    members: [
      { communityId: 'g1', userId: 'a', role: 'host', status: 'active' },
      { communityId: 'g1', userId: 'b', role: 'member', status: 'active' },
      { communityId: 'g1', userId: 'c', role: 'member', status: 'active' },
      { communityId: 'g2', userId: 'a', role: 'member', status: 'pending' },
    ],
    memberRoleKnown: true,
    profiles: [
      { id: 'a', interests: ['running'], city: 'Seoul',
        visibility: 'public' },
      { id: 'b', interests: ['running', 'books'], city: 'Seoul',
        visibility: 'public' },
      { id: 'c', interests: ['books'], city: 'Busan',
        visibility: 'private' },
    ],
    profileInterestKnown: true,
    profileCityKnown: true,
    boardPosts: [
      { communityId: 'g1', userId: 'a', createdAt: iso(4) },
      { communityId: 'g1', userId: 'x', createdAt: iso(4) },
      { communityId: 'g1', userId: 'b', createdAt: iso(40) },
    ],
    now: NOW,
  };

  it('counts supply across the six units', () => {
    const metrics = summarizeBatch62AdminMetrics(base);
    expect(metrics.recChallengeOpen).toBe(1);
    expect(metrics.recChallengeParticipants).toBe(2);
    expect(metrics.recChallengeStarting7d).toBe(1);
    expect(metrics.newMeetups7d).toBe(1);
    expect(metrics.newMeetupGoing).toBe(2);
    expect(metrics.newMeetupFree7d).toBe(1);
    expect(metrics.attendeeActivityActive).toBe(2);
    expect(metrics.attendeeActivityPosts30d).toBe(1);
    expect(metrics.attendeeActivityComments30d).toBe(1);
    expect(metrics.groupInterestMembers).toBe(2);
    expect(metrics.groupInterestKinds).toBe(2);
    expect(metrics.groupInterestGroups).toBe(0);
    expect(metrics.participantRegionKnown).toBe(3);
    expect(metrics.participantRegionKinds).toBe(1);
    expect(metrics.participantRegionChallenges).toBe(2);
    expect(metrics.myGroupActiveMemberships).toBe(3);
    expect(metrics.myGroupManagerMemberships).toBe(1);
    expect(metrics.myGroupBoardPosts30d).toBe(1);
  });

  it('keeps metrics null when inputs or columns are unknown', () => {
    const metrics = summarizeBatch62AdminMetrics({
      ...base,
      challenges: null,
      events: null,
      posts: null,
      profiles: null,
      memberRoleKnown: false,
      boardPosts: null,
    });
    expect(metrics.recChallengeOpen).toBeNull();
    expect(metrics.recChallengeParticipants).toBeNull();
    expect(metrics.newMeetups7d).toBeNull();
    expect(metrics.attendeeActivityActive).toBeNull();
    expect(metrics.groupInterestMembers).toBeNull();
    expect(metrics.participantRegionKnown).toBeNull();
    expect(metrics.myGroupActiveMemberships).toBe(3);
    expect(metrics.myGroupManagerMemberships).toBeNull();
    expect(metrics.myGroupBoardPosts30d).toBeNull();
  });

  it('keeps column-dependent metrics null when columns are missing', () => {
    const metrics = summarizeBatch62AdminMetrics({
      ...base,
      eventCreatedKnown: false,
      profileInterestKnown: false,
      profileCityKnown: false,
    });
    expect(metrics.newMeetups7d).toBeNull();
    expect(metrics.groupInterestMembers).toBeNull();
    expect(metrics.participantRegionKnown).toBeNull();
    expect(metrics.recChallengeOpen).toBe(1);
  });
});
