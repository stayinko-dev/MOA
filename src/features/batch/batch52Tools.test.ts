import { describe, expect, it } from 'vitest';
import {
  parseGreetingOpened, rankGreetingCandidates, recordGreetingOpened,
  summarizeCalendarPace, summarizeCategoryDetail,
  summarizeQuestionBoost, summarizeRankingBreadth,
  summarizeWeeklyBoost, summarizeBatch52AdminMetrics,
  BATCH52_ADMIN_UNAVAILABLE,
} from './batch52Tools';

const NOW = new Date(2026, 11, 16, 12, 0, 0); // Wed 2026-12-16 local

describe('question boost', () => {
  const post = (over: Record<string, unknown>) => ({
    id: 'p1', authorId: 'u1', displayName: '민지', mine: false,
    body: '답이에요 #오늘의질문', createdAt: new Date(2026, 11, 16, 9).toISOString(),
    likeCount: 2, commentCount: 1, ...over,
  });
  it('counts today answers, authors, reactions, my days', () => {
    const boost = summarizeQuestionBoost({
      now: NOW,
      posts: [
        post({}),
        post({ id: 'p2', authorId: 'u2', displayName: '준호', body: 'me too #QuestionOfTheDay', likeCount: 0, commentCount: 0 }),
        post({ id: 'p3', mine: true, authorId: 'me', displayName: '나', createdAt: new Date(2026, 11, 14, 9).toISOString() }),
        post({ id: 'p4', createdAt: new Date(2026, 11, 15, 9).toISOString() }),
        post({ id: 'p5', body: '해시태그 없음' }),
        post({ id: 'p6', sample: true }),
        post({ id: 'p7', scheduledAt: new Date(2026, 11, 20).toISOString() }),
      ],
    });
    expect(boost.answersToday).toBe(2);
    expect(boost.authorsToday).toBe(2);
    expect(boost.reactionsToday).toBe(3);
    expect(boost.answersYesterday).toBe(1);
    expect(boost.myAnsweredToday).toBe(false);
    expect(boost.myAnswerDays7d).toBe(1);
    expect(boost.state).toBe('active');
  });
  it('reports none and answered states', () => {
    expect(summarizeQuestionBoost({ now: NOW, posts: [] }).state)
      .toBe('none');
    const mine = summarizeQuestionBoost({
      now: NOW, posts: [post({ mine: true, authorId: 'me' })],
    });
    expect(mine.state).toBe('answered');
    expect(mine.myAnswerDays7d).toBe(1);
  });
});

describe('category detail summary', () => {
  it('sums shown rows and names empty sections', () => {
    const summary = summarizeCategoryDetail({
      now: NOW,
      meetups: [
        { topic: 'running', startsAt: new Date(2026, 11, 20, 10).toISOString(), priceKrw: 0, goingCount: 4, capacity: 10 },
        { topic: 'running', startsAt: new Date(2026, 11, 18, 10).toISOString(), priceKrw: 5000, goingCount: 10, capacity: 10 },
        { topic: 'yoga', startsAt: new Date(2026, 11, 19, 10).toISOString(), priceKrw: 0, goingCount: 3, capacity: null, seed: true },
        { topic: 'yoga', startsAt: new Date(2026, 11, 10, 10).toISOString(), priceKrw: 0, goingCount: 3, capacity: null },
      ],
      groups: [
        { topic: 'running', memberCount: 12 },
        { topic: 'yoga', memberCount: null },
        { topic: 'yoga', memberCount: 99, sample: true },
      ],
      challenges: [
        { topic: 'running', phase: 'active', participantCount: 7 },
        { topic: 'yoga', phase: 'ended', participantCount: 50 },
      ],
      posts: [{ likeCount: 3, commentCount: 2 }, { likeCount: 9, commentCount: 9, sample: true }],
    });
    expect(summary.meetups).toBe(2);
    expect(summary.freeMeetups).toBe(1);
    expect(summary.goingTotal).toBe(14);
    expect(summary.seatsLeft).toBe(6);
    expect(summary.knownGroupMembers).toBe(12);
    expect(summary.groupsWithUnknownMembers).toBe(1);
    expect(summary.activeChallengeParticipants).toBe(7);
    expect(summary.postReactions).toBe(5);
    expect(summary.busiestTopic).toBe('running');
    expect(summary.emptySections).toEqual([]);
    expect(summary.quiet).toBe(false);
  });
  it('is quiet when everything is sample or past', () => {
    const summary = summarizeCategoryDetail({
      now: NOW, meetups: [], groups: [], challenges: [], posts: [],
    });
    expect(summary.quiet).toBe(true);
    expect(summary.emptySections).toHaveLength(4);
    expect(summary.busiestTopic).toBeNull();
  });
});

describe('greeting starters', () => {
  it('ranks shared interests first and excludes me and duplicates', () => {
    const rows = rankGreetingCandidates({
      myUserId: 'me',
      myInterests: ['running', 'books'],
      meetupTopic: 'running',
      attendees: [
        { userId: 'me', displayName: '나', username: 'me', interests: ['running'] },
        { userId: 'u1', displayName: '가', username: 'a', interests: [] },
        { userId: 'u2', displayName: '나나', username: 'b', interests: ['books'] },
        { userId: 'u3', displayName: '다', username: 'c', interests: ['running', 'books'] },
        { userId: 'u3', displayName: '다', username: 'c', interests: ['running'] },
      ],
    });
    expect(rows.map((row) => row.userId)).toEqual(['u3', 'u2', 'u1']);
    expect(rows[0].sharedTopics).toEqual(['running', 'books']);
    expect(rows[0].topicMatch).toBe(true);
  });
  it('round-trips the device opened record with caps', () => {
    expect(parseGreetingOpened('not json')).toEqual({});
    expect(parseGreetingOpened('{"m1":["u1","u1",3]}'))
      .toEqual({ m1: ['u1'] });
    let record = recordGreetingOpened({}, 'm1', 'u1');
    record = recordGreetingOpened(record, 'm1', 'u2');
    expect(record).toEqual({ m1: ['u1', 'u2'] });
    for (let i = 0; i < 40; i += 1) {
      record = recordGreetingOpened(record, `x${i}`, 'u9');
    }
    expect(Object.keys(record).length).toBeLessThanOrEqual(30);
    expect(record.x39).toEqual(['u9']);
  });
});

describe('ranking breadth', () => {
  it('measures author share, quiet members, and my rank', () => {
    const members = [
      { userId: 'me', status: 'active', mine: true, joinedAt: new Date(2026, 11, 1).toISOString() },
      { userId: 'u1', status: 'active', joinedAt: new Date(2026, 10, 1).toISOString() },
      { userId: 'u2', status: 'active' },
      { userId: 'u3', status: 'active' },
      { userId: 'u4', status: 'pending' },
    ];
    const at = new Date(2026, 11, 15, 10).toISOString();
    const posts = [
      { userId: 'u1', kind: 'post' as const, photoUrl: 'x', createdAt: at },
      { userId: 'u1', kind: 'post' as const, photoUrl: null, createdAt: at },
      { userId: 'me', kind: 'post' as const, photoUrl: null, createdAt: at },
      { userId: 'u1', kind: 'announcement' as const, photoUrl: null, createdAt: at },
      { userId: 'u2', kind: 'post' as const, photoUrl: null, createdAt: new Date(2026, 9, 1).toISOString() },
    ];
    const breadth = summarizeRankingBreadth({ members, posts, now: NOW });
    expect(breadth.activeMembers).toBe(4);
    expect(breadth.authors30d).toBe(2);
    expect(breadth.authorSharePercent).toBe(50);
    expect(breadth.boardPosts30d).toBe(3);
    expect(breadth.announcements30d).toBe(1);
    expect(breadth.photoPosts30d).toBe(1);
    expect(breadth.topAuthorSharePercent).toBe(67);
    expect(breadth.newMembers30d).toBe(1);
    expect(breadth.quietMembers).toBe(2);
    expect(breadth.myPostRank).toBe(2);
    expect(breadth.level).toBe('narrow');
  });
  it('is quiet with no board posts', () => {
    const breadth = summarizeRankingBreadth({
      members: [{ userId: 'me', status: 'active', mine: true }],
      posts: [], now: NOW,
    });
    expect(breadth.level).toBe('quiet');
    expect(breadth.myPostRank).toBeNull();
  });
});

describe('calendar pace', () => {
  it('computes rate, 80% need, projection, best weekday', () => {
    // 2026-12-07 (Mon) .. 2026-12-20 (Sun), today Wed 12-16.
    const pace = summarizeCalendarPace({
      startsOn: '2026-12-07', endsOn: '2026-12-20',
      today: '2026-12-16',
      checkedDates: [
        '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-14',
        '2026-12-14', '2026-12-15', '2026-12-25',
      ],
    });
    expect(pace.totalDays).toBe(14);
    expect(pace.elapsedDays).toBe(10);
    expect(pace.checkedDays).toBe(5);
    expect(pace.ratePercent).toBe(50);
    expect(pace.neededFor80).toBe(7); // ceil(11.2)=12, 12-5
    expect(pace.daysAfterToday).toBe(4);
    expect(pace.canReach80).toBe(false);
    expect(pace.projectedTotal).toBe(7);
    expect(pace.weekdayCounts).toEqual([2, 2, 1, 0, 0, 0, 0]);
    expect(pace.bestWeekday).toBe(0);
    expect(pace.state).toBe('active');
  });
  it('handles not started, ended, and complete', () => {
    const future = summarizeCalendarPace({
      startsOn: '2027-01-01', endsOn: '2027-01-07',
      today: '2026-12-16', checkedDates: [],
    });
    expect(future.state).toBe('notStarted');
    expect(future.bestWeekday).toBeNull();
    const done = summarizeCalendarPace({
      startsOn: '2026-12-01', endsOn: '2026-12-03',
      today: '2026-12-16',
      checkedDates: ['2026-12-01', '2026-12-02', '2026-12-03'],
    });
    expect(done.state).toBe('complete');
    const ended = summarizeCalendarPace({
      startsOn: '2026-12-01', endsOn: '2026-12-03',
      today: '2026-12-16', checkedDates: ['2026-12-01'],
    });
    expect(ended.state).toBe('ended');
    expect(ended.canReach80).toBe(false);
  });
});

describe('weekly boost', () => {
  it('compares this week with last week', () => {
    // Week of Mon 2026-12-14; last week from Mon 2026-12-07.
    const post = (day: number, likes: number) => ({
      mine: true, createdAt: new Date(2026, 11, day, 10).toISOString(),
      likeCount: likes, commentCount: 0,
    });
    const boost = summarizeWeeklyBoost({
      now: NOW,
      posts: [post(14, 3), post(15, 5), post(8, 10),
        { ...post(15, 99), mine: false }],
      meetups: [
        { mine: false, rsvpedByMe: true, startsAt: new Date(2026, 11, 22, 10).toISOString() },
        { mine: true, rsvpedByMe: false, startsAt: new Date(2026, 11, 17, 10).toISOString() },
      ],
      challenges: [
        { joined: true, mine: false, phase: 'active', checkedInToday: false },
        { joined: true, mine: false, phase: 'active', checkedInToday: true },
        { joined: false, mine: false, phase: 'active', checkedInToday: false },
      ],
    });
    expect(boost.myPostsThisWeek).toBe(2);
    expect(boost.myPostsLastWeek).toBe(1);
    expect(boost.postsTrend).toBe(1);
    expect(boost.reactionsThisWeek).toBe(8);
    expect(boost.reactionsLastWeek).toBe(10);
    expect(boost.activeDaysThisWeek).toBe(2);
    expect(boost.bestPostReactions).toBe(5);
    expect(boost.meetupsNextWeek).toBe(1);
    expect(boost.checkinsWaitingToday).toBe(1);
    expect(boost.quiet).toBe(false);
  });
});

describe('batch52 admin metrics', () => {
  it('aggregates counts only across the six units', () => {
    const metrics = summarizeBatch52AdminMetrics({
      now: NOW,
      posts: [
        { authorId: 'u1', body: '답 #오늘의질문', createdAt: new Date(2026, 11, 15).toISOString(), reactions: 4 },
        { authorId: 'u2', body: '일반 글', createdAt: new Date(2026, 11, 15).toISOString(), reactions: 2 },
        { authorId: 'u1', body: '옛 글 #오늘의질문', createdAt: new Date(2026, 10, 1).toISOString(), reactions: 9 },
      ],
      events: [
        { id: 'e1', topic: 'running', startsAt: new Date(2026, 11, 18).toISOString() },
        { id: 'e2', topic: 'yoga', startsAt: new Date(2027, 0, 20).toISOString() },
        { id: 'e3', topic: 'yoga', startsAt: new Date(2026, 11, 18).toISOString(), seed: true },
      ],
      groups: [{ topic: 'running' }, { topic: 'books' }, { topic: 'books', seed: true }],
      challenges: [
        { topic: 'running', startsOn: '2026-12-01', endsOn: '2026-12-31' },
        { topic: 'yoga', startsOn: '2026-11-01', endsOn: '2026-11-30' },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going' },
        { eventId: 'e1', userId: 'u2', status: 'going' },
        { eventId: 'e2', userId: 'u1', status: 'going' },
        { eventId: 'e2', userId: 'u3', status: 'waitlisted' },
      ],
      boardPosts: [
        { communityId: 'g1', userId: 'u1', kind: 'post', createdAt: new Date(2026, 11, 15).toISOString() },
        { communityId: 'g1', userId: 'u2', kind: 'post', createdAt: new Date(2026, 11, 15).toISOString() },
        { communityId: 'g1', userId: 'u3', kind: 'post', createdAt: new Date(2026, 11, 15).toISOString() },
        { communityId: 'g1', userId: 'u1', kind: 'announcement', createdAt: new Date(2026, 11, 15).toISOString() },
      ],
      checkins: [
        { userId: 'u1', challengeId: 'c1', checkinDate: '2026-12-15', reviewStatus: 'approved' },
        { userId: 'u2', challengeId: 'c1', checkinDate: '2026-12-15', reviewStatus: null },
        { userId: 'u3', challengeId: 'c2', checkinDate: '2026-12-15', reviewStatus: 'rejected' },
      ],
    });
    expect(metrics.questionBoostAnswers7d).toBe(1);
    expect(metrics.questionBoostAuthors7d).toBe(1);
    expect(metrics.questionBoostReactions7d).toBe(4);
    expect(metrics.categoryMeetupTopicsUpcoming).toBe(2);
    expect(metrics.categoryGroupTopics).toBe(2);
    expect(metrics.categoryChallengeTopicsActive).toBe(1);
    expect(metrics.greetingMeetupsUpcoming).toBe(1);
    expect(metrics.greetingGoingMembersUpcoming).toBe(2);
    expect(metrics.greetingMeetupsSoon7d).toBe(1);
    expect(metrics.rankingBoardAuthors30d).toBe(3);
    expect(metrics.rankingGroups3PlusAuthors30d).toBe(1);
    expect(metrics.rankingBoardPosts30d).toBe(3);
    expect(metrics.calendarCheckins7d).toBe(2);
    expect(metrics.calendarMembers7d).toBe(2);
    expect(metrics.calendarChallenges7d).toBe(1);
    expect(metrics.weeklyBoostPosts7d).toBe(2);
    expect(metrics.weeklyBoostAuthors7d).toBe(2);
    expect(metrics.weeklyBoostReactions7d).toBe(6);
  });
  it('keeps null inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch52AdminMetrics({
      now: NOW, posts: null, events: null, groups: null,
      challenges: null, rsvps: null, boardPosts: null, checkins: null,
    });
    expect(metrics).toEqual(BATCH52_ADMIN_UNAVAILABLE);
    const noReactions = summarizeBatch52AdminMetrics({
      now: NOW,
      posts: [{ authorId: 'u1', body: '#오늘의질문', createdAt: NOW.toISOString(), reactions: null }],
      events: null, groups: null, challenges: null, rsvps: null,
      boardPosts: null, checkins: null,
    });
    expect(noReactions.questionBoostAnswers7d).toBe(1);
    expect(noReactions.questionBoostReactions7d).toBeNull();
    expect(noReactions.weeklyBoostReactions7d).toBeNull();
  });
});
