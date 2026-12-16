import { describe, expect, it } from 'vitest';
import {
  summarizeAttendeeRegionTrend, summarizeBatch78AdminMetrics,
  summarizeBoardAuthorTrend, summarizeHomeMyMeetupMonth,
  summarizeMyGroupMonth, summarizeParticipantRegionTrend,
  summarizeRegionCategoryRank,
} from './batch78Tools';

const NOW = new Date('2026-12-16T12:00:00');

describe('batch78 home my meetup month', () => {
  it('counts my month meetups against last month, excluding seed', () => {
    const summary = summarizeHomeMyMeetupMonth({
      now: NOW,
      meetups: [
        { id: 'a', title: 'A', communityId: 'g1', startsAt: '2026-12-20T10:00:00', rsvpedByMe: true, goingCount: 5 },
        { id: 'b', title: 'B', communityId: 'g1', startsAt: '2026-12-05T10:00:00', mine: true },
        { id: 'c', title: 'C', communityId: 'g2', startsAt: '2026-12-27T10:00:00', waitlistedByMe: true },
        { id: 'd', title: 'D', startsAt: '2026-11-10T10:00:00', rsvpedByMe: true },
        { id: 'e', title: 'E', startsAt: '2026-12-21T10:00:00', rsvpedByMe: true, seed: true },
        { id: 'f', title: 'F', startsAt: '2026-12-22T10:00:00' },
      ],
    });
    expect(summary.meetupsMonth).toBe(3);
    expect(summary.priorMeetups).toBe(1);
    expect(summary.going).toBe(1);
    expect(summary.hosting).toBe(1);
    expect(summary.waitlisted).toBe(1);
    expect(summary.upcoming).toBe(2);
    expect(summary.past).toBe(1);
    expect(summary.groups).toBe(2);
    expect(summary.nextMeetupId).toBe('a');
    expect(summary.quiet).toBe(false);
  });
});

describe('batch78 region category rank', () => {
  it('ranks pairs by demand and leaves unplaced unplaced', () => {
    const summary = summarizeRegionCategoryRank({
      now: NOW,
      meetups: [
        { id: 'a', title: 'A', topic: 'books', region: '서울', startsAt: '2026-12-20T10:00:00', goingCount: 7, waitlistCount: 2, priceKrw: 0 },
        { id: 'b', title: 'B', topic: 'books', region: '서울', startsAt: '2026-12-27T10:00:00', goingCount: 3, priceKrw: 5000 },
        { id: 'c', title: 'C', topic: 'running', region: '부산', startsAt: '2026-12-19T10:00:00', goingCount: 20 },
        { id: 'd', title: 'D', topic: 'books', region: null, startsAt: '2026-12-20T10:00:00', goingCount: 9 },
        { id: 'e', title: 'E', topic: 'books', region: '서울', startsAt: '2027-02-01T10:00:00', goingCount: 9 },
        { id: 'f', title: 'F', topic: 'books', region: '서울', startsAt: '2026-12-20T10:00:00', goingCount: 9, sample: true },
      ],
    });
    expect(summary.meetups).toBe(3);
    expect(summary.pairs).toBe(2);
    expect(summary.unplaced).toBe(1);
    expect(summary.rows[0].region).toBe('부산');
    expect(summary.rows[1].demand).toBe(12);
    expect(summary.rows[1].free).toBe(1);
    expect(summary.rows[1].next7d).toBe(1);
    expect(summary.rows[1].representativeId).toBe('a');
  });
});

describe('batch78 attendee region trend', () => {
  it('compares recent and earlier RSVPs by declared city', () => {
    const summary = summarizeAttendeeRegionTrend({
      now: NOW,
      attendees: [
        { userId: 'u1', city: '서울', mine: true },
        { userId: 'u2', city: '서울' },
        { userId: 'u3', city: '부산' },
        { userId: 'u4', city: '부산' },
        { userId: 'u5', city: '' },
      ],
      rsvpDates: [
        { userId: 'u1', createdAt: '2026-12-15T10:00:00' },
        { userId: 'u2', createdAt: '2026-12-01T10:00:00' },
        { userId: 'u3', createdAt: '2026-12-14T10:00:00' },
        { userId: 'u4', createdAt: '2026-11-20T10:00:00' },
      ],
    });
    expect(summary.recentAttendees).toBe(2);
    expect(summary.earlierAttendees).toBe(2);
    expect(summary.unknown).toBe(1);
    expect(summary.unknownDate).toBe(1);
    expect(summary.kinds).toBe(2);
    const seoul = summary.rows.find((row) => row.city === '서울');
    expect(seoul?.recent).toBe(1);
    expect(seoul?.mine).toBe(true);
  });
});

describe('batch78 board author trend', () => {
  it('compares authors against prior 28 days, excluding announcements', () => {
    const summary = summarizeBoardAuthorTrend({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'u1', displayName: 'A', createdAt: '2026-12-15T10:00:00', category: 'general', mine: true },
        { id: 'p2', userId: 'u1', displayName: 'A', createdAt: '2026-12-10T10:00:00', category: 'photo', photoUrl: 'x' },
        { id: 'p3', userId: 'u2', displayName: 'B', createdAt: '2026-12-14T10:00:00', category: 'general' },
        { id: 'p4', userId: 'u1', displayName: 'A', createdAt: '2026-11-10T10:00:00', category: 'general' },
        { id: 'p5', userId: 'u3', displayName: 'C', createdAt: '2026-12-15T10:00:00', kind: 'announcement' },
        { id: 'p6', userId: 'u3', displayName: 'C', createdAt: '2026-09-01T10:00:00' },
      ],
    });
    expect(summary.posts28d).toBe(3);
    expect(summary.priorPosts28d).toBe(1);
    expect(summary.authors28d).toBe(2);
    expect(summary.newAuthors28d).toBe(1);
    expect(summary.returningAuthors28d).toBe(1);
    expect(summary.announcements28d).toBe(1);
    expect(summary.rows[0].userId).toBe('u1');
    expect(summary.rows[0].categories).toBe(2);
    expect(summary.rows[0].photoPosts28d).toBe(1);
    expect(summary.weeks[3].posts).toBe(3);
  });
});

describe('batch78 participant region trend', () => {
  it('groups recent and prior check-ins by declared city', () => {
    const summary = summarizeParticipantRegionTrend({
      now: NOW,
      participants: [
        { userId: 'u1', progress: 80, mine: true },
        { userId: 'u2', progress: 100, completed: true },
        { userId: 'u3', progress: 40 },
        { userId: 'u4', progress: 10 },
      ],
      cities: { u1: '서울', u2: '서울', u3: '부산' },
      checkins: [
        { id: 'c1', userId: 'u1', createdAt: '2026-12-16T09:00:00' },
        { id: 'c2', userId: 'u2', createdAt: '2026-12-15T09:00:00' },
        { id: 'c3', userId: 'u1', createdAt: '2026-12-05T09:00:00' },
        { id: 'c4', userId: 'u3', createdAt: '2026-12-16T09:00:00', reviewStatus: 'rejected' },
        { id: 'c5', userId: 'u4', createdAt: '2026-12-16T09:00:00' },
      ],
    });
    expect(summary.known).toBe(3);
    expect(summary.unknown).toBe(1);
    expect(summary.checkinsRecent).toBe(2);
    expect(summary.checkinsPrior).toBe(1);
    const seoul = summary.rows.find((row) => row.city === '서울');
    expect(seoul?.activeRecent).toBe(2);
    expect(seoul?.completed).toBe(1);
    expect(seoul?.averageProgress).toBe(90);
    expect(seoul?.mine).toBe(true);
  });
});

describe('batch78 my group month', () => {
  it('summarizes my groups this month against last month', () => {
    const summary = summarizeMyGroupMonth({
      now: NOW,
      groups: [
        { id: 'g1', name: 'Readers', topic: 'books', status: 'active' },
        { id: 'g2', name: 'Runners', topic: 'running', status: 'active' },
        { id: 'g3', name: 'Seed', status: 'active', seed: true },
      ],
      meetups: [
        { id: 'e1', communityId: 'g1', startsAt: '2026-12-20T10:00:00', myStatus: 'going' },
        { id: 'e2', communityId: 'g2', startsAt: '2026-11-15T10:00:00' },
        { id: 'e3', communityId: 'g3', startsAt: '2026-12-20T10:00:00' },
      ],
      boardPosts: [
        { id: 'p1', communityId: 'g1', createdAt: '2026-12-10T10:00:00', mine: true },
        { id: 'p2', communityId: 'g1', createdAt: '2026-12-11T10:00:00', kind: 'announcement' },
        { id: 'p3', communityId: 'g2', createdAt: '2026-11-10T10:00:00' },
      ],
    });
    expect(summary.groups).toBe(2);
    expect(summary.activeGroups).toBe(1);
    expect(summary.meetupsMonth).toBe(1);
    expect(summary.priorMeetups).toBe(1);
    expect(summary.boardPostsMonth).toBe(1);
    expect(summary.priorBoardPosts).toBe(1);
    expect(summary.myMeetupsMonth).toBe(1);
    expect(summary.myBoardPostsMonth).toBe(1);
    expect(summary.rows[0].id).toBe('g1');
  });

  it('stays quiet without readable groups', () => {
    const summary = summarizeMyGroupMonth({
      now: NOW, groups: null, meetups: null, boardPosts: null,
    });
    expect(summary.quiet).toBe(true);
    expect(summary.groups).toBe(0);
  });
});

describe('batch78 admin metrics', () => {
  it('counts only, and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch78AdminMetrics({
      now: NOW,
      events: [
        { id: 'e1', communityId: 'g1', startsAt: '2026-12-20T10:00:00', region: '서울', topic: 'books' },
        { id: 'e2', communityId: 'g2', startsAt: '2026-12-21T10:00:00', region: '부산', topic: 'running' },
        { id: 'e3', communityId: 'g2', startsAt: '2026-12-22T10:00:00', region: '부산', topic: 'running', seed: true },
      ],
      eventTopicKnown: true,
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going', createdAt: '2026-12-15T10:00:00', city: '서울' },
        { eventId: 'e1', userId: 'u2', status: 'waitlisted', createdAt: '2026-12-01T10:00:00', city: '부산' },
        { eventId: 'e2', userId: 'u3', status: 'going', createdAt: '2026-12-01T10:00:00', city: '부산', visibility: 'private' },
      ],
      rsvpCityKnown: true,
      boardPosts: [
        { id: 'p1', communityId: 'g1', userId: 'u1', createdAt: '2026-12-15T10:00:00', kind: 'post' },
        { id: 'p2', communityId: 'g1', userId: 'u2', createdAt: '2026-11-10T10:00:00', kind: 'post' },
        { id: 'p3', communityId: 'g1', userId: 'u2', createdAt: '2026-12-15T10:00:00', kind: 'announcement' },
      ],
      boardKindKnown: true,
      checkins: [
        { id: 'c1', userId: 'u1', createdAt: '2026-12-16T09:00:00', city: '서울' },
        { id: 'c2', userId: 'u2', createdAt: '2026-12-05T09:00:00', city: '부산' },
        { id: 'c3', userId: 'u3', createdAt: '2026-12-16T09:00:00', city: '부산', visibility: 'private' },
      ],
      checkinCityKnown: true,
    });
    expect(metrics.homeMyMeetupMonthEvents).toBe(2);
    expect(metrics.homeMyMeetupMonthGoing).toBe(2);
    expect(metrics.homeMyMeetupMonthWaitlisted).toBe(1);
    expect(metrics.regionCategoryRankMeetups).toBe(2);
    expect(metrics.regionCategoryRankPairs).toBe(2);
    expect(metrics.attendeeRegionTrendRecent7d).toBe(1);
    expect(metrics.attendeeRegionTrendEarlier).toBe(0);
    expect(metrics.boardAuthorTrendPosts28d).toBe(1);
    expect(metrics.boardAuthorTrendPrior28d).toBe(1);
    expect(metrics.participantRegionTrendCheckins7d).toBe(1);
    expect(metrics.participantRegionTrendPrior7d).toBe(1);
    expect(metrics.myGroupMonthMeetups).toBe(2);
    expect(metrics.myGroupMonthBoardPosts).toBe(1);
    expect(metrics.myGroupMonthActiveGroups).toBe(2);
  });

  it('keeps metrics null when inputs are unreadable', () => {
    const metrics = summarizeBatch78AdminMetrics({
      now: NOW,
      events: null, eventTopicKnown: false,
      rsvps: null, rsvpCityKnown: false,
      boardPosts: null, boardKindKnown: false,
      checkins: null, checkinCityKnown: false,
    });
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
  });
});
