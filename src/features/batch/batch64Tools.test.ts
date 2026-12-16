import { describe, expect, it } from 'vitest';
import {
  summarizeAttendeeFollowPicks, summarizeBatch64AdminMetrics,
  summarizeBoardQuestions, summarizeChallengesByCategory,
  summarizeMonthActivity, summarizeNotificationWeek,
  summarizePhotoCheckinTime,
} from './batch64Tools';

// Wednesday 2026-12-16 local noon.
const NOW = new Date(2026, 11, 16, 12, 0, 0);
const iso = (daysAgo: number, hour = 10) => {
  const date = new Date(2026, 11, 16 - daysAgo, hour, 0, 0);
  return date.toISOString();
};
const future = (daysAhead: number, hour = 18) => {
  const date = new Date(2026, 11, 16 + daysAhead, hour, 0, 0);
  return date.toISOString();
};
const day = (offset: number) => {
  const date = new Date(2026, 11, 16 + offset);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

describe('month activity', () => {
  const post = (over: Record<string, unknown> = {}) => ({
    id: 'p1', authorId: 'u1', displayName: 'A', topics: ['running'],
    createdAt: iso(0), likeCount: 3, commentCount: 1, imageCount: 1,
    mine: false, sample: false, scheduledAt: null, ...over,
  });

  it('counts this month against last, interests first', () => {
    const summary = summarizeMonthActivity({
      posts: [
        post(),
        post({ id: 'p2', authorId: 'u2', topics: ['books'],
          createdAt: iso(3), imageCount: 0, mine: true }),
        post({ id: 'p3', topics: ['books'], createdAt: iso(5) }),
        // November post: previous month only.
        post({ id: 'p4', createdAt: new Date(2026, 10, 20, 10).toISOString() }),
        post({ id: 'p5', sample: true }),
        post({ id: 'p6', scheduledAt: future(2) }),
        post({ id: 'p1' }),
      ],
      interests: ['running'],
      now: NOW,
    });
    expect(summary.posts).toBe(3);
    expect(summary.previousPosts).toBe(1);
    expect(summary.authors).toBe(2);
    expect(summary.photoPosts).toBe(2);
    expect(summary.today).toBe(1);
    expect(summary.myPosts).toBe(1);
    expect(summary.rows[0].topic).toBe('running');
    expect(summary.rows[0].mine).toBe(true);
    expect(summary.rows[1].posts).toBe(2);
    expect(summary.quiet).toBe(false);
  });

  it('is quiet with only samples or last-month posts', () => {
    const summary = summarizeMonthActivity({
      posts: [
        post({ sample: true }),
        post({ id: 'p9',
          createdAt: new Date(2026, 10, 20, 10).toISOString() }),
      ],
      interests: [],
      now: NOW,
    });
    expect(summary.quiet).toBe(true);
    expect(summary.previousPosts).toBe(1);
  });
});

describe('challenges by category', () => {
  const challenge = (over: Record<string, unknown> = {}) => ({
    id: 'c1', title: 'Run daily', topic: 'running',
    startsOn: day(-3), endsOn: day(10), participantCount: 8,
    joined: false, seed: false, ...over,
  });

  it('groups open challenges, excludes seeds and ended ones', () => {
    const summary = summarizeChallengesByCategory({
      challenges: [
        challenge(),
        challenge({ id: 'c2', title: 'Read', topic: 'books',
          startsOn: day(3), endsOn: day(20), participantCount: 4,
          joined: true }),
        challenge({ id: 'c3', topic: 'Running',
          startsOn: day(20), endsOn: day(40), participantCount: 2 }),
        challenge({ id: 'c4', seed: true }),
        challenge({ id: 'c5', startsOn: day(-30), endsOn: day(-1) }),
        challenge({ id: 'c6', topic: '  ' }),
      ],
      now: NOW,
    });
    expect(summary.challenges).toBe(3);
    expect(summary.categories).toBe(2);
    expect(summary.participants).toBe(14);
    expect(summary.joined).toBe(1);
    expect(summary.starting7d).toBe(1);
    expect(summary.rows[0].topic).toBe('running');
    expect(summary.rows[0].challenges).toBe(2);
    expect(summary.rows[0].active).toBe(1);
    expect(summary.rows[0].upcoming).toBe(1);
    expect(summary.rows[0].topChallengeId).toBe('c1');
  });

  it('is quiet with only seeds', () => {
    const summary = summarizeChallengesByCategory({
      challenges: [challenge({ seed: true })],
      now: NOW,
    });
    expect(summary.quiet).toBe(true);
    expect(summary.rows).toEqual([]);
  });
});

describe('attendee follow picks', () => {
  it('ranks shared interests first, excludes me and followed', () => {
    const summary = summarizeAttendeeFollowPicks({
      attendees: [
        { userId: 'me', displayName: 'Me', interests: ['running'] },
        { userId: 'u1', displayName: 'A',
          interests: ['running', 'books'] },
        { userId: 'u2', displayName: 'B', interests: ['music'] },
        { userId: 'u3', displayName: 'C', interests: ['running'] },
        { userId: 'u1', displayName: 'A again', interests: [] },
      ],
      myUserId: 'me',
      myInterests: ['Running'],
      followingIds: ['u3'],
    });
    expect(summary.attendees).toBe(3);
    expect(summary.alreadyFollowing).toBe(1);
    expect(summary.candidates).toBe(2);
    expect(summary.withShared).toBe(1);
    expect(summary.rows[0].userId).toBe('u1');
    expect(summary.rows[0].sharedInterests).toEqual(['running']);
    expect(summary.rows[1].userId).toBe('u2');
  });

  it('is quiet when everyone is followed', () => {
    const summary = summarizeAttendeeFollowPicks({
      attendees: [{ userId: 'u1', displayName: 'A', interests: [] }],
      myUserId: 'me',
      myInterests: [],
      followingIds: ['u1'],
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('board questions', () => {
  const post = (over: Record<string, unknown> = {}) => ({
    id: 'q1', userId: 'u1', displayName: 'A',
    body: '  Where   do we meet?  ', createdAt: iso(0),
    kind: 'post', category: 'question', photoUrl: null,
    mine: false, ...over,
  });

  it('collects question posts newest first, announcements excluded', () => {
    const summary = summarizeBoardQuestions({
      posts: [
        post(),
        post({ id: 'q2', userId: 'u2', createdAt: iso(10),
          photoUrl: 'https://example.com/a.jpg', mine: true }),
        post({ id: 'q3', kind: 'announcement' }),
        post({ id: 'q4', category: 'general' }),
        post({ id: 'q5', createdAt: future(1) }),
      ],
      now: NOW,
    });
    expect(summary.questions).toBe(2);
    expect(summary.authors).toBe(2);
    expect(summary.recent7d).toBe(1);
    expect(summary.withPhoto).toBe(1);
    expect(summary.myQuestions).toBe(1);
    expect(summary.rows[0].id).toBe('q1');
    expect(summary.rows[0].excerpt).toBe('Where do we meet?');
  });

  it('is quiet without questions', () => {
    const summary = summarizeBoardQuestions({
      posts: [post({ category: 'review' })],
      now: NOW,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('photo check-in time', () => {
  it('buckets photo check-ins only, rejected excluded', () => {
    const summary = summarizePhotoCheckinTime({
      checkins: [
        { userId: 'u1', createdAt: iso(0, 7), photoUrl: 'a', mine: true },
        { userId: 'u2', createdAt: iso(0, 8), photoUrl: 'b' },
        { userId: 'u1', createdAt: iso(1, 19), photoUrl: 'c', mine: true },
        { userId: 'u3', createdAt: iso(0, 7), photoUrl: null },
        { userId: 'u4', createdAt: iso(0, 7), photoUrl: 'd',
          reviewStatus: 'rejected' },
      ],
      now: NOW,
    });
    expect(summary.photoCheckins).toBe(3);
    expect(summary.allCheckins).toBe(4);
    expect(summary.photoSharePercent).toBe(75);
    expect(summary.members).toBe(2);
    expect(summary.peak).toBe('morning');
    expect(summary.peakSharePercent).toBe(67);
    expect(summary.myPhotoCheckins).toBe(2);
    expect(summary.today).toBe(2);
  });

  it('is quiet without photo check-ins', () => {
    const summary = summarizePhotoCheckinTime({
      checkins: [{ userId: 'u1', createdAt: iso(0), photoUrl: null }],
      now: NOW,
    });
    expect(summary.quiet).toBe(true);
    expect(summary.peak).toBeNull();
  });
});

describe('notification week', () => {
  it('counts this week by kind against the previous week', () => {
    const summary = summarizeNotificationWeek({
      notifications: [
        { type: 'like', actorId: 'u1', read: false, createdAt: iso(0) },
        { type: 'comment', actorId: 'u2', read: true, createdAt: iso(1) },
        { type: 'mention', actorId: 'u2', read: false, createdAt: iso(2) },
        { type: 'challenge_checkin', actorId: 'u3', read: true,
          createdAt: iso(3) },
        { type: 'rsvp', actorId: 'u1', read: true, createdAt: iso(9) },
        { type: 'like', actorId: 'u1', read: true, createdAt: iso(20) },
      ],
      now: NOW,
    });
    expect(summary.total7d).toBe(4);
    expect(summary.previous7d).toBe(1);
    expect(summary.unread7d).toBe(2);
    expect(summary.today).toBe(1);
    expect(summary.actors7d).toBe(3);
    expect(summary.rows[0]).toEqual(
      { kind: 'comment', count: 2, unread: 1 });
  });

  it('is quiet without recent notifications', () => {
    const summary = summarizeNotificationWeek({
      notifications: [
        { type: 'like', actorId: 'u1', read: true, createdAt: iso(20) },
      ],
      now: NOW,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('batch64 admin metrics', () => {
  it('aggregates counts only and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch64AdminMetrics({
      posts: [
        { id: 'p1', userId: 'u1', createdAt: iso(0) },
        { id: 'p2', userId: 'u2', createdAt: iso(2) },
        { id: 'p3', userId: 'u1',
          createdAt: new Date(2026, 10, 20, 10).toISOString() },
      ],
      postMedia: [{ postId: 'p1' }, { postId: 'p1' }, { postId: 'p3' }],
      challenges: [
        { id: 'c1', topic: 'running', startsOn: day(-3), endsOn: day(10) },
        { id: 'c2', topic: 'books', startsOn: day(2), endsOn: day(20) },
        { id: 'c3', topic: 'running', startsOn: day(-30),
          endsOn: day(-1) },
      ],
      challengeTopicKnown: true,
      challengeParticipants: [
        { challengeId: 'c1', userId: 'u1' },
        { challengeId: 'c1', userId: 'u2' },
        { challengeId: 'c3', userId: 'u1' },
      ],
      events: [
        { id: 'e1', startsAt: future(2) },
        { id: 'e2', startsAt: future(3) },
        { id: 'e3', startsAt: iso(1) },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going' },
        { eventId: 'e1', userId: 'u2', status: 'going' },
        { eventId: 'e2', userId: 'u1', status: 'going' },
        { eventId: 'e1', userId: 'u3', status: 'waitlisted' },
      ],
      follows: [
        { followerId: 'u1', followedId: 'u2', status: 'active' },
        { followerId: 'u2', followedId: 'u3', status: 'active' },
      ],
      boardPosts: [
        { communityId: 'g1', userId: 'u1', category: 'question',
          createdAt: iso(1) },
        { communityId: 'g1', userId: 'u2', category: 'question',
          createdAt: iso(40) },
        { communityId: 'g2', userId: 'u1', category: 'general',
          createdAt: iso(1) },
      ],
      boardCategoryKnown: true,
      checkins: [
        { userId: 'u1', createdAt: iso(0, 7), hasPhoto: true,
          reviewStatus: 'approved' },
        { userId: 'u2', createdAt: iso(0, 8), hasPhoto: true,
          reviewStatus: null },
        { userId: 'u1', createdAt: iso(0, 19), hasPhoto: false,
          reviewStatus: null },
        { userId: 'u3', createdAt: iso(0, 7), hasPhoto: true,
          reviewStatus: 'rejected' },
      ],
      checkinPhotoKnown: true,
      notifications: [
        { userId: 'u1', read: false, createdAt: iso(0) },
        { userId: 'u2', read: true, createdAt: iso(2) },
        { userId: 'u1', read: false, createdAt: iso(20) },
      ],
      notificationReadKnown: true,
      now: NOW,
    });
    expect(metrics.monthPosts).toBe(2);
    expect(metrics.monthPostAuthors).toBe(2);
    expect(metrics.monthPhotoPosts).toBe(1);
    expect(metrics.categoryChallengesActive).toBe(2);
    expect(metrics.categoryChallengeKinds).toBe(2);
    expect(metrics.categoryChallengeParticipants).toBe(2);
    expect(metrics.followPickMeetupsUpcoming).toBe(1);
    expect(metrics.followPickGoingUpcoming).toBe(2);
    expect(metrics.followPickPairsActive).toBe(1);
    expect(metrics.boardQuestions30d).toBe(1);
    expect(metrics.boardQuestionGroups30d).toBe(1);
    expect(metrics.boardQuestionAuthors30d).toBe(1);
    expect(metrics.photoCheckinTime30d).toBe(2);
    expect(metrics.photoCheckinTimeMembers30d).toBe(2);
    expect(metrics.photoCheckinPeakShare30d).toBe(100);
    expect(metrics.notifWeek7d).toBe(2);
    expect(metrics.notifWeekUnread7d).toBe(1);
    expect(metrics.notifWeekMembers7d).toBe(2);
  });

  it('keeps metrics null when inputs or columns are unreadable', () => {
    const metrics = summarizeBatch64AdminMetrics({
      posts: null,
      postMedia: null,
      challenges: [],
      challengeTopicKnown: false,
      challengeParticipants: null,
      events: null,
      rsvps: null,
      follows: null,
      boardPosts: [],
      boardCategoryKnown: false,
      checkins: [],
      checkinPhotoKnown: false,
      notifications: [
        { userId: 'u1', read: false, createdAt: iso(0) },
      ],
      notificationReadKnown: false,
      now: NOW,
    });
    expect(metrics.monthPosts).toBeNull();
    expect(metrics.categoryChallengesActive).toBeNull();
    expect(metrics.followPickMeetupsUpcoming).toBeNull();
    expect(metrics.boardQuestions30d).toBeNull();
    expect(metrics.photoCheckinTime30d).toBeNull();
    expect(metrics.notifWeek7d).toBe(1);
    expect(metrics.notifWeekUnread7d).toBeNull();
  });
});
