import { describe, expect, it } from 'vitest';
import {
  summarizeAttendeeRegionRank, summarizeBatch72AdminMetrics,
  summarizeBoardCategoryTrend, summarizeGroupTopicRank,
  summarizeMyChallengeDeadlines, summarizeMyMeetupWeek,
  summarizeParticipantRegionRank,
} from './batch72Tools';

const NOW = new Date('2026-12-16T12:00:00');
const DAY = 86_400_000;
const at = (daysFromNow: number) =>
  new Date(NOW.getTime() + daysFromNow * DAY).toISOString();

describe('summarizeMyChallengeDeadlines', () => {
  it('keeps joined challenges ending within 7 days, soonest first', () => {
    const summary = summarizeMyChallengeDeadlines({
      now: NOW,
      challenges: [
        { id: 'c1', title: 'Later', topic: 'books', endsOn: '2026-12-20', totalDays: 14, participantCount: 9, joined: true, myCheckinCount: 10, myProgress: 71, myStreak: 4, checkedInToday: false, completedByMe: false },
        { id: 'c2', title: 'Today', topic: 'running', endsOn: '2026-12-16', totalDays: 7, participantCount: 3, joined: true, myCheckinCount: 6, myProgress: 86, myStreak: 6, checkedInToday: false, completedByMe: false },
        { id: 'c3', title: 'Far', topic: 'books', endsOn: '2026-12-30', totalDays: 30, participantCount: 3, joined: true, myCheckinCount: 1, myProgress: 3, myStreak: 1, checkedInToday: true, completedByMe: false },
        { id: 'c4', title: 'Seed', topic: 'books', endsOn: '2026-12-17', totalDays: 7, participantCount: 3, joined: true, myCheckinCount: 1, myProgress: 14, myStreak: 1, checkedInToday: false, completedByMe: false, seed: true },
        { id: 'c5', title: 'Not joined', topic: 'books', endsOn: '2026-12-17', totalDays: 7, participantCount: 3, joined: false, myCheckinCount: 0, myProgress: 0, myStreak: 0, checkedInToday: false, completedByMe: false },
        { id: 'c6', title: 'Ended', topic: 'books', endsOn: '2026-12-15', totalDays: 7, participantCount: 3, joined: true, myCheckinCount: 7, myProgress: 100, myStreak: 7, checkedInToday: false, completedByMe: true },
      ],
    });
    expect(summary.closing).toBe(2);
    expect(summary.rows[0].id).toBe('c2');
    expect(summary.rows[0].daysLeft).toBe(0);
    expect(summary.endingToday).toBe(1);
    expect(summary.notCheckedToday).toBe(2);
    expect(summary.streakAtRisk).toBe(2);
    expect(summary.averageProgress).toBe(79);
    expect(summary.quiet).toBe(false);
  });
});

describe('summarizeGroupTopicRank', () => {
  it('ranks topics by upcoming meetups and skips sample/seed/archived', () => {
    const summary = summarizeGroupTopicRank({
      now: NOW,
      groups: [
        { id: 'g1', name: 'Readers', topic: 'Books', joinPolicy: 'open', memberCount: 40, upcomingCount: 3, pastCount: 5, member: true, sample: false, createdAt: at(-5) },
        { id: 'g2', name: 'Poets', topic: 'books', joinPolicy: 'approval', memberCount: null, upcomingCount: 1, pastCount: 2, member: false, sample: false, createdAt: at(-90) },
        { id: 'g3', name: 'Runners', topic: 'Running', joinPolicy: 'open', memberCount: 80, upcomingCount: 1, pastCount: 9, member: false, sample: false },
        { id: 'g4', name: 'Sample', topic: 'Running', joinPolicy: 'open', memberCount: 99, upcomingCount: 99, pastCount: 0, member: false, sample: true },
        { id: 'g5', name: 'Old', topic: 'Books', joinPolicy: 'open', memberCount: 9, upcomingCount: 9, pastCount: 0, member: false, sample: false, status: 'archived' },
      ],
    });
    expect(summary.groups).toBe(3);
    expect(summary.kinds).toBe(2);
    expect(summary.rows[0].topic).toBe('books');
    expect(summary.rows[0].upcoming).toBe(4);
    expect(summary.rows[0].knownMembers).toBe(40);
    expect(summary.rows[0].memberKnownGroups).toBe(1);
    expect(summary.rows[0].new30d).toBe(1);
    expect(summary.rows[0].nextGroupId).toBe('g1');
  });
});

describe('summarizeAttendeeRegionRank', () => {
  it('ranks declared cities and keeps unknown apart', () => {
    const summary = summarizeAttendeeRegionRank({
      myCity: 'Seoul',
      attendees: [
        { userId: 'a', city: 'Seoul', interests: ['books', 'running'], mine: true },
        { userId: 'b', city: 'seoul', interests: ['books'], mine: false },
        { userId: 'c', city: 'Busan', interests: ['food'], mine: false },
        { userId: 'd', city: '', interests: [], mine: false },
        { userId: 'a', city: 'Seoul', interests: [], mine: true },
      ],
    });
    expect(summary.attendees).toBe(4);
    expect(summary.known).toBe(3);
    expect(summary.unknown).toBe(1);
    expect(summary.sameAsMe).toBe(2);
    expect(summary.rows[0].city).toBe('Seoul');
    expect(summary.rows[0].pairs).toBe(1);
    expect(summary.rows[0].interestKinds).toBe(2);
    expect(summary.rows[0].mine).toBe(true);
  });
});

describe('summarizeBoardCategoryTrend', () => {
  it('compares 28 days with the prior 28 and splits announcements', () => {
    const summary = summarizeBoardCategoryTrend({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'a', kind: 'post', category: 'question', photoUrl: null, createdAt: at(-2) },
        { id: 'p2', userId: 'b', kind: 'post', category: 'question', photoUrl: 'x', createdAt: at(-3) },
        { id: 'p3', userId: 'a', kind: 'post', category: 'review', photoUrl: null, createdAt: at(-40) },
        { id: 'p4', userId: 'c', kind: 'announcement', category: 'general', photoUrl: null, createdAt: at(-1) },
        { id: 'p5', userId: 'c', kind: 'post', category: 'general', photoUrl: null, createdAt: at(-90) },
      ],
    });
    expect(summary.posts28d).toBe(2);
    expect(summary.postsPrior28d).toBe(1);
    expect(summary.announcements28d).toBe(1);
    expect(summary.rows[0].category).toBe('question');
    expect(summary.rows[0].direction).toBe('new');
    expect(summary.rows[0].photo28d).toBe(1);
    expect(summary.rows[1].direction).toBe('down');
  });
});

describe('summarizeParticipantRegionRank', () => {
  it('ranks cities with check-ins and average progress', () => {
    const summary = summarizeParticipantRegionRank({
      myCity: 'Busan',
      cities: { a: 'Seoul', b: 'Seoul', c: 'Busan' },
      participants: [
        { userId: 'a', checkinCount: 10, progress: 100, completed: true, mine: false },
        { userId: 'b', checkinCount: 5, progress: 50, completed: false, mine: false },
        { userId: 'c', checkinCount: 7, progress: 70, completed: false, mine: true },
        { userId: 'd', checkinCount: 3, progress: 30, completed: false, mine: false },
      ],
    });
    expect(summary.participants).toBe(4);
    expect(summary.known).toBe(3);
    expect(summary.unknown).toBe(1);
    expect(summary.sameAsMe).toBe(1);
    expect(summary.rows[0].city).toBe('Seoul');
    expect(summary.rows[0].checkins).toBe(15);
    expect(summary.rows[0].completed).toBe(1);
    expect(summary.rows[0].averageProgress).toBe(75);
    expect(summary.rows[1].mine).toBe(true);
  });
});

describe('summarizeMyMeetupWeek', () => {
  it('counts the next 7 days against the past 7 and skips seed', () => {
    const summary = summarizeMyMeetupWeek({
      now: NOW,
      meetups: [
        { id: 'm1', title: 'Today', communityId: 'g1', communityName: 'Readers', startsAt: at(0), myStatus: 'going', hosting: false, seed: false },
        { id: 'm2', title: 'Host', communityId: 'g1', communityName: 'Readers', startsAt: at(3), myStatus: '', hosting: true, seed: false },
        { id: 'm3', title: 'Wait', communityId: 'g2', communityName: 'Runners', startsAt: at(4), myStatus: 'waitlisted', hosting: false, seed: false },
        { id: 'm4', title: 'Past', communityId: 'g2', communityName: 'Runners', startsAt: at(-2), myStatus: 'going', hosting: false, seed: false },
        { id: 'm5', title: 'Far', communityId: 'g2', communityName: 'Runners', startsAt: at(20), myStatus: 'going', hosting: false, seed: false },
        { id: 'm6', title: 'Seed', communityId: 'g3', communityName: 'Seed', startsAt: at(1), myStatus: 'going', hosting: false, seed: true },
        { id: 'm7', title: 'None', communityId: 'g3', communityName: 'Other', startsAt: at(1), myStatus: '', hosting: false, seed: false },
      ],
    });
    expect(summary.going7d).toBe(2);
    expect(summary.goingPrior7d).toBe(1);
    expect(summary.waitlisted7d).toBe(1);
    expect(summary.hosting7d).toBe(1);
    expect(summary.today).toBe(1);
    expect(summary.groups).toBe(2);
    expect(summary.rows).toHaveLength(3);
    expect(summarizeMyMeetupWeek({ meetups: null }).quiet).toBe(true);
  });
});

describe('summarizeBatch72AdminMetrics', () => {
  it('aggregates counts only and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch72AdminMetrics({
      now: NOW,
      challenges: [
        { id: 'c1', endsOn: '2026-12-18', seed: false },
        { id: 'c2', endsOn: '2027-01-20', seed: false },
        { id: 'c3', endsOn: '2026-12-17', seed: true },
      ],
      participants: [
        { challengeId: 'c1', userId: 'a' },
        { challengeId: 'c1', userId: 'b' },
        { challengeId: 'c2', userId: 'a' },
      ],
      communities: [
        { id: 'g1', topic: 'books', status: 'active', seed: false },
        { id: 'g2', topic: 'running', status: 'archived', seed: false },
        { id: 'g3', topic: 'books', status: 'active', seed: true },
      ],
      events: [
        { id: 'e1', communityId: 'g1', startsAt: at(2), seed: false },
        { id: 'e2', communityId: 'g2', startsAt: at(3), seed: false },
        { id: 'e3', communityId: 'g1', startsAt: at(-1), seed: false },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'a', status: 'going' },
        { eventId: 'e1', userId: 'b', status: 'going' },
        { eventId: 'e1', userId: 'c', status: 'waitlisted' },
        { eventId: 'e2', userId: 'a', status: 'going' },
      ],
      profiles: [
        { id: 'a', city: 'Seoul', visibility: 'public' },
        { id: 'b', city: 'Busan', visibility: 'public' },
        { id: 'c', city: 'Seoul', visibility: 'private' },
      ],
      boardPosts: [
        { communityId: 'g1', category: 'question', kind: 'post', createdAt: at(-2) },
        { communityId: 'g1', category: 'review', kind: 'post', createdAt: at(-3) },
        { communityId: 'g1', category: 'general', kind: 'announcement', createdAt: at(-1) },
        { communityId: 'g1', category: 'question', kind: 'post', createdAt: at(-40) },
      ],
    });
    expect(metrics.challengeDeadlineClosing7d).toBe(1);
    expect(metrics.challengeDeadlineParticipants).toBe(2);
    expect(metrics.challengeDeadlineMembers).toBe(2);
    expect(metrics.groupTopicGroups).toBe(1);
    expect(metrics.groupTopicKinds).toBe(1);
    expect(metrics.groupTopicUpcomingMeetups).toBe(1);
    expect(metrics.attendeeRegionMeetups).toBe(1);
    expect(metrics.attendeeRegionAttendees).toBe(2);
    expect(metrics.attendeeRegionKinds).toBe(2);
    expect(metrics.boardCategoryPosts28d).toBe(2);
    expect(metrics.boardCategoryKinds28d).toBe(2);
    expect(metrics.boardCategoryGroups28d).toBe(1);
    expect(metrics.participantRegionParticipants).toBe(3);
    expect(metrics.participantRegionRankKnown).toBe(2);
    expect(metrics.participantRegionRankKinds).toBe(2);
    expect(metrics.myMeetupWeekGoing7d).toBe(3);
    expect(metrics.myMeetupWeekMembers7d).toBe(2);
    expect(metrics.myMeetupWeekWaitlisted7d).toBe(1);

    const unavailable = summarizeBatch72AdminMetrics({
      now: NOW,
      challenges: null, participants: null, communities: null,
      events: null, rsvps: null, profiles: null, boardPosts: null,
    });
    expect(Object.values(unavailable).every((v) => v === null)).toBe(true);

    const noCategory = summarizeBatch72AdminMetrics({
      now: NOW,
      challenges: null, participants: null, communities: null,
      events: null, rsvps: null, profiles: null,
      boardPosts: [
        { communityId: 'g1', category: null, kind: null, createdAt: at(-1) },
      ],
    });
    expect(noCategory.boardCategoryPosts28d).toBe(1);
    expect(noCategory.boardCategoryKinds28d).toBeNull();
  });
});
