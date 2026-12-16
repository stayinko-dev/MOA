import { describe, expect, it } from 'vitest';
import {
  summarizeAttendeeInterestMatching, summarizeBatch57AdminMetrics,
  summarizeBoardPopularTopics, summarizeCheckinWeekdayPattern,
  summarizeNewGroups, summarizeSavedWeekly,
  summarizeTodayChallengeTodo,
} from './batch57Tools';

const NOW = new Date('2026-12-16T10:00:00');
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();

describe('batch57 today challenge todo', () => {
  it('lists joined active challenges not checked in, ending first', () => {
    const summary = summarizeTodayChallengeTodo({
      now: NOW,
      challenges: [
        { id: 'a', title: 'A', topic: 'run', phase: 'active', joined: true, checkedInToday: false, endsOn: '2026-12-25', myStreak: 5, participantCount: 10 },
        { id: 'b', title: 'B', topic: 'read', phase: 'active', joined: true, checkedInToday: false, endsOn: '2026-12-18', myStreak: 1, participantCount: 3 },
        { id: 'c', title: 'C', topic: 'read', phase: 'active', joined: true, checkedInToday: true, endsOn: '2026-12-20', myStreak: 2, participantCount: 4 },
        { id: 'd', title: 'D', topic: 'read', phase: 'ended', joined: true, checkedInToday: false, endsOn: '2026-12-10', myStreak: 0, participantCount: 4 },
        { id: 'e', title: 'E', topic: 'read', phase: 'active', joined: false, checkedInToday: false, endsOn: '2026-12-20', myStreak: 0, participantCount: 4 },
        { id: 'f', title: 'F', topic: 'read', phase: 'active', joined: true, checkedInToday: false, endsOn: '2026-12-17', myStreak: 9, participantCount: 4, seed: true },
      ],
    });
    expect(summary.rows.map((row) => row.id)).toEqual(['b', 'a']);
    expect(summary.todoCount).toBe(2);
    expect(summary.doneCount).toBe(1);
    expect(summary.endingSoon).toBe(1);
    expect(summary.streakAtRisk).toBe(1);
    expect(summary.quiet).toBe(false);
  });

  it('is quiet with no joined active challenge', () => {
    expect(summarizeTodayChallengeTodo({
      now: NOW, challenges: [],
    }).quiet).toBe(true);
  });
});

describe('batch57 new groups', () => {
  it('keeps real groups from 30 days, newest first', () => {
    const summary = summarizeNewGroups({
      now: NOW,
      groups: [
        { id: 'a', name: 'A', topic: 'run', joinPolicy: 'open', upcomingCount: 2, member: false, sample: false, createdAt: iso(2) },
        { id: 'b', name: 'B', topic: 'read', joinPolicy: 'approval', upcomingCount: 0, member: true, sample: false, createdAt: iso(20) },
        { id: 'c', name: 'C', topic: 'read', joinPolicy: 'open', upcomingCount: 1, member: false, sample: false, createdAt: iso(40) },
        { id: 'd', name: 'D', topic: 'read', joinPolicy: 'open', upcomingCount: 1, member: false, sample: true, createdAt: iso(1) },
        { id: 'e', name: 'E', topic: 'read', joinPolicy: 'open', upcomingCount: 1, member: false, sample: false, seed: true, createdAt: iso(1) },
        { id: 'f', name: 'F', topic: 'read', joinPolicy: 'open', upcomingCount: 1, member: false, sample: false, status: 'archived', createdAt: iso(1) },
      ],
    });
    expect(summary.rows.map((row) => row.id)).toEqual(['a', 'b']);
    expect(summary.total30d).toBe(2);
    expect(summary.total7d).toBe(1);
    expect(summary.openJoin).toBe(1);
    expect(summary.withUpcoming).toBe(1);
  });
});

describe('batch57 attendee interest matching', () => {
  it('ranks shared interests and keeps unknown apart', () => {
    const summary = summarizeAttendeeInterestMatching({
      myUserId: 'me',
      myInterests: ['run', 'read'],
      attendees: [
        { userId: 'me', displayName: 'Me', interests: ['run'] },
        { userId: 'a', displayName: 'A', interests: ['run', 'read'] },
        { userId: 'b', displayName: 'B', interests: ['run'] },
        { userId: 'b', displayName: 'B', interests: ['run'] },
        { userId: 'c', displayName: 'C', interests: ['cook'] },
        { userId: 'd', displayName: 'D', interests: [] },
      ],
    });
    expect(summary.rows.map((row) => row.userId)).toEqual(['a', 'b']);
    expect(summary.attendees).toBe(4);
    expect(summary.matched).toBe(2);
    expect(summary.unmatched).toBe(1);
    expect(summary.topShared[0]).toEqual({ interest: 'run', count: 2 });
  });

  it('is quiet without my declared interests', () => {
    expect(summarizeAttendeeInterestMatching({
      myUserId: 'me', myInterests: [],
      attendees: [{ userId: 'a', displayName: 'A', interests: ['run'] }],
    }).quiet).toBe(true);
  });
});

describe('batch57 board popular topics', () => {
  it('counts hashtags and categories, announcements apart', () => {
    const summary = summarizeBoardPopularTopics({
      now: NOW,
      posts: [
        { userId: 'a', body: '오늘 #러닝 #모닝런', createdAt: iso(1), kind: 'post', category: 'general' },
        { userId: 'b', body: '#러닝 후기', createdAt: iso(10), kind: 'post', category: 'review' },
        { userId: 'c', body: '#MOARules 공지', createdAt: iso(1), kind: 'announcement', category: 'general' },
        { userId: 'd', body: '옛 글 #러닝', createdAt: iso(40), kind: 'post', category: 'general' },
      ],
    });
    expect(summary.rows[0]).toEqual({
      tag: '러닝', posts: 2, authors: 2, recent7d: 1,
    });
    expect(summary.boardPosts30d).toBe(2);
    expect(summary.taggedPosts30d).toBe(2);
    expect(summary.announcements30d).toBe(1);
    expect(summary.categories).toHaveLength(2);
  });
});

describe('batch57 weekday pattern', () => {
  it('buckets unique dates by weekday', () => {
    // 2026-12-14 is a Monday, 2026-12-13 a Sunday.
    const summary = summarizeCheckinWeekdayPattern({
      checkedDates: [
        '2026-12-14', '2026-12-07', '2026-12-13', '2026-12-14',
        'not-a-date',
      ],
    });
    expect(summary.total).toBe(3);
    expect(summary.byWeekday[1]).toBe(2);
    expect(summary.byWeekday[0]).toBe(1);
    expect(summary.strongest).toBe(1);
    expect(summary.weekendShare).toBe(33);
    expect(summary.activeWeekdays).toBe(2);
  });
});

describe('batch57 saved weekly summary', () => {
  it('summarizes by post age, topics and authors', () => {
    const summary = summarizeSavedWeekly({
      now: NOW,
      posts: [
        { authorId: 'a', createdAt: iso(2), topics: ['run'], imageUrls: ['x'], likeCount: 3, commentCount: 1, sample: false },
        { authorId: 'a', createdAt: iso(20), topics: ['run', 'read'], imageUrls: [], likeCount: 1, commentCount: 0, sample: false },
        { authorId: 'b', createdAt: iso(60), topics: ['read'], imageUrls: [], likeCount: 0, commentCount: 2, sample: false },
        { authorId: 'c', createdAt: iso(1), topics: ['run'], imageUrls: [], likeCount: 9, commentCount: 9, sample: true },
      ],
    });
    expect(summary.total).toBe(3);
    expect(summary.posted7d).toBe(1);
    expect(summary.posted30d).toBe(2);
    expect(summary.older).toBe(1);
    expect(summary.authors).toBe(2);
    expect(summary.photoPosts).toBe(1);
    expect(summary.reactions).toBe(7);
    expect(summary.topTopics).toEqual([
      { topic: 'read', posts: 2 }, { topic: 'run', posts: 2 },
    ]);
  });
});

describe('batch57 admin metrics', () => {
  it('aggregates counts and keeps unknown inputs null', () => {
    const metrics = summarizeBatch57AdminMetrics({
      now: NOW,
      challenges: [
        { id: 'c1', startsOn: '2026-12-01', endsOn: '2026-12-31' },
        { id: 'c2', startsOn: '2026-11-01', endsOn: '2026-11-30' },
      ],
      participants: [
        { challengeId: 'c1', userId: 'a' },
        { challengeId: 'c1', userId: 'b' },
        { challengeId: 'c2', userId: 'a' },
      ],
      checkins: [
        { challengeId: 'c1', userId: 'a', checkinDate: '2026-12-16' },
        { challengeId: 'c1', userId: 'b', checkinDate: '2026-12-15' },
        { challengeId: 'c2', userId: 'a', checkinDate: '2026-11-01' },
      ],
      communities: [
        { id: 'g1', status: 'active', joinPolicy: 'open', createdAt: iso(3) },
        { id: 'g2', status: 'active', joinPolicy: 'approval', createdAt: iso(20) },
        { id: 'g3', status: 'archived', joinPolicy: 'open', createdAt: iso(2) },
      ],
      communityDetailKnown: true,
      events: [
        { id: 'e1', startsAt: iso(-2) },
        { id: 'e2', startsAt: iso(2) },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'a', status: 'going' },
        { eventId: 'e1', userId: 'b', status: 'going' },
        { eventId: 'e1', userId: 'c', status: 'waitlisted' },
      ],
      profiles: [
        { id: 'a', interests: ['run'] },
        { id: 'b', interests: ['run', 'read'] },
        { id: 'c', interests: ['run'] },
      ],
      boardPosts: [
        { communityId: 'g1', category: 'general', createdAt: iso(2) },
        { communityId: 'g1', category: 'review', createdAt: iso(3) },
        { communityId: 'g2', category: 'general', createdAt: iso(40) },
      ],
      boardCategoryKnown: true,
      saved: [
        { userId: 'a', postId: 'p1', createdAt: iso(1) },
        { userId: 'b', postId: 'p1', createdAt: iso(2) },
        { userId: 'a', postId: 'p2', createdAt: iso(20) },
      ],
    });
    expect(metrics.todoActiveChallenges).toBe(1);
    expect(metrics.todoActiveParticipants).toBe(2);
    expect(metrics.todoCheckinsToday).toBe(1);
    expect(metrics.newGroups30d).toBe(2);
    expect(metrics.newGroups7d).toBe(1);
    expect(metrics.newGroupsOpenJoin).toBe(1);
    expect(metrics.matchMeetupsUpcoming).toBe(1);
    expect(metrics.matchPairsUpcoming).toBe(1);
    expect(metrics.matchAttendeesUpcoming).toBe(2);
    expect(metrics.boardTopicPosts30d).toBe(2);
    expect(metrics.boardTopicGroups30d).toBe(1);
    expect(metrics.boardTopicKinds30d).toBe(2);
    expect(metrics.weekdayCheckins30d).toBe(2);
    expect(metrics.weekdayCheckinMembers30d).toBe(2);
    expect(metrics.savedPosts7d).toBe(2);
    expect(metrics.savedMembers7d).toBe(2);
    expect(metrics.savedDistinctPosts7d).toBe(1);
  });

  it('keeps metrics null when inputs are unreadable', () => {
    const metrics = summarizeBatch57AdminMetrics({
      now: NOW,
      challenges: null, participants: null, checkins: null,
      communities: null, communityDetailKnown: false,
      events: null, rsvps: null, profiles: null,
      boardPosts: null, boardCategoryKnown: false, saved: null,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
