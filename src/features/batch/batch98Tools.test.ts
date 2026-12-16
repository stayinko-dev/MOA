import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeBatch98AdminMetrics, summarizeBchr, summarizeCcpr,
  summarizeHchtw, summarizeMfhs, summarizeMtrif, summarizeRirr,
} from './batch98Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();
const daysAhead = (days: number) =>
  new Date(NOW.getTime() + days * 86_400_000).toISOString();

describe('batch98 i18n', () => {
  it('keeps EN and KO batch98 keys in step', () => {
    expect(Object.keys(ko.batch98Tools).sort())
      .toEqual(Object.keys(en.batch98Tools).sort());
  });
});

describe('summarizeHchtw', () => {
  it('counts hashtags of my challenges overlapping 7 days', () => {
    const summary = summarizeHchtw({
      now: NOW,
      challenges: [
        { id: 'c1', title: '#Run daily', description: '',
          startsOn: daysAgo(3), endsOn: daysAhead(4),
          joined: true, mine: false },
        { id: 'c2', title: 'Mine #run', description: '#MOAseed',
          startsOn: daysAhead(2), endsOn: daysAhead(9),
          joined: false, mine: true },
        { id: 'c3', title: '#Run later', description: '',
          startsOn: daysAhead(20), endsOn: daysAhead(27),
          joined: true, mine: false },
        { id: 'c4', title: '#Run seed', description: '',
          startsOn: daysAgo(1), endsOn: daysAhead(6),
          joined: true, mine: false, seed: true },
        { id: 'c5', title: 'No tag', description: '',
          startsOn: daysAgo(1), endsOn: daysAhead(6),
          joined: true, mine: false },
        { id: 'c6', title: '#Run other', description: '',
          startsOn: daysAgo(1), endsOn: daysAhead(6),
          joined: false, mine: false },
      ],
    });
    expect(summary.myChallenges7d).toBe(3);
    expect(summary.taggedChallenges).toBe(2);
    expect(summary.untagged).toBe(1);
    expect(summary.rows[0].tag.toLowerCase()).toBe('run');
    expect(summary.rows[0].challenges).toBe(2);
    expect(summary.rows[0].hosting).toBe(1);
    expect(summary.rows[0].joined).toBe(1);
    expect(summary.rows[0].nextChallengeId).toBe('c1');
  });
});

describe('summarizeMtrif', () => {
  const meetups = [
    { id: 'm1', topic: 'Fitness', title: 'Run',
      startsAt: daysAhead(3), location: 'Seoul, Han River',
      sample: false },
    { id: 'm2', topic: 'Fitness', title: 'Run far',
      startsAt: daysAhead(40), location: 'Seoul',
      sample: false },
    { id: 'm3', topic: 'Food', title: 'Eat',
      startsAt: daysAhead(2), location: '',
      sample: false },
  ];
  const attendees = [
    { eventId: 'm1', userId: 'u1', interests: ['Running'] },
    { eventId: 'm1', userId: 'u2', interests: ['Running'] },
    { eventId: 'm1', userId: 'u3', interests: [] },
    { eventId: 'm1', userId: 'me', interests: ['Running'] },
    { eventId: 'm2', userId: 'u1', interests: ['Running'] },
  ];
  const links = [
    { followerId: 'me', followedId: 'u1', status: 'active',
      createdAt: daysAgo(1) },
    { followerId: 'u1', followedId: 'me', status: 'active',
      createdAt: daysAgo(1) },
    { followerId: 'u2', followedId: 'me', status: 'pending',
      createdAt: daysAgo(1) },
  ];

  it('splits placed triples by my follow tier only', () => {
    const summary = summarizeMtrif({
      now: NOW, meetups, attendees,
      myUserId: 'me', myInterests: ['Running'], links,
    });
    expect(summary.meetups28d).toBe(1);
    expect(summary.unplaced).toBe(1);
    expect(summary.attendees).toBe(2);
    expect(summary.unknown).toBe(1);
    expect(summary.connected).toBe(1);
    const row = summary.rows[0];
    expect(row.mutual).toBe(1);
    expect(row.none).toBe(1);
    expect(row.myInterest).toBe(true);
    expect(row.representativeMeetupId).toBe('m1');
  });

  it('stays quiet when links are unreadable', () => {
    const summary = summarizeMtrif({
      now: NOW, meetups, attendees,
      myUserId: 'me', myInterests: [], links: null,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('summarizeRirr', () => {
  it('ranks interest-city pairs with tied ranks and movement', () => {
    const review = (id: string, userId: string, rating: number,
      days: number) => ({
      id, userId, rating, createdAt: daysAgo(days),
    });
    const summary = summarizeRirr({
      now: NOW,
      reviews: [
        review('r1', 'u1', 5, 1),
        review('r2', 'u2', 4, 2),
        review('r3', 'u3', 3, 1),
        review('r4', 'u3', 5, 40),
        review('r5', 'u4', 5, 41),
        review('r6', 'me', 5, 1),
        review('r7', 'u9', 5, 1),
      ],
      profiles: {
        u1: { city: 'Seoul', interests: ['Running'] },
        u2: { city: 'Seoul', interests: ['Running'] },
        u3: { city: 'Busan', interests: ['Food'] },
        u4: { city: 'Busan', interests: ['Food'] },
      },
      myUserId: 'me',
      myInterests: ['Running'],
      myCity: 'Seoul',
    });
    expect(summary.reviews28d).toBe(4);
    expect(summary.prior28d).toBe(2);
    expect(summary.unknown).toBe(1);
    const run = summary.rows.find((row) => row.city === 'Seoul');
    const food = summary.rows.find((row) => row.city === 'Busan');
    expect(run?.rank).toBe(1);
    expect(run?.movement).toBeNull();
    expect(run?.averageRating).toBe(4.5);
    expect(run?.myInterest).toBe(true);
    expect(run?.myCity).toBe(true);
    expect(food?.rank).toBe(2);
    expect(food?.priorRank).toBe(1);
    expect(food?.movement).toBe(-1);
  });
});

describe('summarizeBchr', () => {
  it('ranks category-hashtag pairs and skips announcements', () => {
    const post = (id: string, body: string, category: string,
      days: number, extra: object = {}) => ({
      id, userId: `u-${id}`, body, category,
      createdAt: daysAgo(days), kind: 'post', ...extra,
    });
    const summary = summarizeBchr({
      now: NOW,
      posts: [
        post('p1', '#Run morning', 'general', 1,
          { photoPath: 'a.jpg' }),
        post('p2', '#run evening', 'general', 2),
        post('p3', '#Food night', 'food', 1),
        post('p4', '#Food prior', 'food', 20),
        post('p5', '#Food prior 2', 'food', 21),
        post('p6', '#Run notice', 'general', 1,
          { kind: 'announcement' }),
        post('p7', 'no tag', 'general', 1),
      ],
    });
    expect(summary.tagged14d).toBe(3);
    expect(summary.prior14d).toBe(2);
    expect(summary.untagged14d).toBe(1);
    const run = summary.rows.find((row) => row.category === 'general');
    expect(run?.rank).toBe(1);
    expect(run?.photoPosts).toBe(1);
    expect(run?.movement).toBeNull();
    const food = summary.rows.find((row) => row.category === 'food');
    expect(food?.priorRank).toBe(1);
    expect(food?.movement).toBe(-1);
  });
});

describe('summarizeCcpr', () => {
  it('ranks members by cheers on photo check-ins only', () => {
    const summary = summarizeCcpr({
      now: NOW,
      checkins: [
        { id: 'k1', userId: 'u1', displayName: 'One',
          photoPath: 'a.jpg', reviewStatus: 'approved' },
        { id: 'k2', userId: 'u2', displayName: 'Two',
          photoPath: 'b.jpg', reviewStatus: 'approved' },
        { id: 'k3', userId: 'u1', displayName: 'One',
          photoPath: null, reviewStatus: 'approved' },
        { id: 'k4', userId: 'u2', displayName: 'Two',
          photoPath: 'c.jpg', reviewStatus: 'rejected' },
      ],
      cheers: [
        { id: 'h1', checkinId: 'k1', userId: 'u2',
          createdAt: daysAgo(1) },
        { id: 'h2', checkinId: 'k1', userId: 'u3',
          createdAt: daysAgo(2) },
        { id: 'h3', checkinId: 'k2', userId: 'u1',
          createdAt: daysAgo(1) },
        { id: 'h4', checkinId: 'k3', userId: 'u2',
          createdAt: daysAgo(1) },
        { id: 'h5', checkinId: 'k4', userId: 'u1',
          createdAt: daysAgo(1) },
        { id: 'h6', checkinId: 'k1', userId: 'u1',
          createdAt: daysAgo(1) },
        { id: 'h7', checkinId: 'k2', userId: 'u3',
          createdAt: daysAgo(20) },
        { id: 'h8', checkinId: 'k2', userId: 'u4',
          createdAt: daysAgo(21) },
      ],
    });
    expect(summary.cheers14d).toBe(3);
    expect(summary.prior14d).toBe(2);
    expect(summary.members).toBe(2);
    expect(summary.rows[0].userId).toBe('u1');
    expect(summary.rows[0].rank).toBe(1);
    expect(summary.rows[0].movement).toBeNull();
    expect(summary.rows[1].priorRank).toBe(1);
    expect(summary.rows[1].movement).toBe(-1);
  });
});

describe('summarizeMfhs', () => {
  it('counts hashtags in follower posts of 90 days', () => {
    const summary = summarizeMfhs({
      now: NOW,
      posts: [
        { id: 'p1', authorId: 'u1', body: '#Run #Food',
          createdAt: daysAgo(1) },
        { id: 'p2', authorId: 'u2', body: '#run again',
          createdAt: daysAgo(40) },
        { id: 'p3', authorId: 'u1', body: 'plain',
          createdAt: daysAgo(2) },
        { id: 'p4', authorId: 'u3', body: '#Run old',
          createdAt: daysAgo(100) },
        { id: 'p5', authorId: 'u3', body: '#MOAseed',
          createdAt: daysAgo(1) },
      ],
    });
    expect(summary.posts90d).toBe(4);
    expect(summary.tagged90d).toBe(2);
    expect(summary.untagged90d).toBe(2);
    expect(summary.authors).toBe(3);
    const run = summary.rows.find(
      (row) => row.tag.toLowerCase() === 'run');
    expect(run?.posts).toBe(2);
    expect(run?.authors).toBe(2);
    expect(run?.recent30d).toBe(1);
  });
});

describe('summarizeBatch98AdminMetrics', () => {
  const base = {
    challenges: [{
      id: 'c1', title: '#Run', description: '',
      startsOn: daysAgo(1), endsOn: daysAhead(5),
    }],
    challengeDatesKnown: true,
    participants: [
      { challengeId: 'c1', userId: 'u1' },
      { challengeId: 'c1', userId: 'u2' },
    ],
    meetups: [{
      id: 'm1', topic: 'Fitness', title: 'Run',
      startsAt: daysAhead(3), location: 'Seoul',
    }],
    meetupTopicKnown: true,
    rsvps: [
      { eventId: 'm1', userId: 'u1', status: 'going' },
      { eventId: 'm1', userId: 'u2', status: 'going' },
    ],
    profiles: [
      { id: 'u1', city: 'Seoul', interests: ['Running'] },
      { id: 'u2', city: 'Seoul', interests: ['Running'] },
    ],
    profileCityKnown: true,
    profileInterestsKnown: true,
    follows: [
      { followerId: 'u1', followedId: 'u2', status: 'active' },
    ],
    reviews: [{
      id: 'r1', userId: 'u1', rating: 5, createdAt: daysAgo(1),
    }],
    boardPosts: [{
      id: 'b1', userId: 'u1', body: '#Run',
      createdAt: daysAgo(1), kind: 'post', category: 'general',
    }],
    boardCategoryKnown: true,
    checkins: [{
      id: 'k1', userId: 'u1', photoPath: 'a.jpg',
      reviewStatus: 'approved',
    }],
    cheers: [{
      id: 'h1', checkinId: 'k1', userId: 'u2',
      createdAt: daysAgo(1),
    }],
    posts: [{
      id: 'p1', authorId: 'u2', body: '#Run',
      createdAt: daysAgo(1),
    }],
    now: NOW,
  };

  it('aggregates counts only', () => {
    const metrics = summarizeBatch98AdminMetrics(base);
    expect(metrics.hchtwChallenges7d).toBe(1);
    expect(metrics.hchtwTags7d).toBe(1);
    expect(metrics.hchtwMembers7d).toBe(2);
    expect(metrics.mtrifMeetups28d).toBe(1);
    expect(metrics.mtrifTriples28d).toBe(1);
    expect(metrics.mtrifFollowPairs28d).toBe(1);
    expect(metrics.rirrAuthors28d).toBe(1);
    expect(metrics.rirrPairs28d).toBe(1);
    expect(metrics.bchrPosts14d).toBe(1);
    expect(metrics.ccprCheers14d).toBe(1);
    expect(metrics.ccprPhotoCheers14d).toBe(1);
    expect(metrics.ccprMembers14d).toBe(1);
    expect(metrics.mfhsPosts90d).toBe(1);
    expect(metrics.mfhsTags90d).toBe(1);
    expect(metrics.mfhsFollowers90d).toBe(1);
  });

  it('keeps unreadable inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch98AdminMetrics({
      ...base,
      challenges: null,
      meetups: null,
      reviews: null,
      boardPosts: null,
      checkins: null,
      posts: null,
    });
    expect(metrics.hchtwChallenges7d).toBeNull();
    expect(metrics.mtrifMeetups28d).toBeNull();
    expect(metrics.rirrAuthors28d).toBeNull();
    expect(metrics.bchrPosts14d).toBeNull();
    expect(metrics.ccprCheers14d).toBeNull();
    expect(metrics.mfhsPosts90d).toBeNull();
  });

  it('keeps metrics null when a needed column is unknown', () => {
    const metrics = summarizeBatch98AdminMetrics({
      ...base,
      challengeDatesKnown: false,
      meetupTopicKnown: false,
      profileInterestsKnown: false,
      boardCategoryKnown: false,
    });
    expect(metrics.hchtwChallenges7d).toBeNull();
    expect(metrics.mtrifMeetups28d).toBeNull();
    expect(metrics.rirrAuthors28d).toBeNull();
    expect(metrics.bchrPosts14d).toBeNull();
  });
});
