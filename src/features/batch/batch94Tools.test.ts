import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeBatch94AdminMetrics, summarizeBchs, summarizeCcps,
  summarizeGtri, summarizeHcw, summarizeMchhs, summarizeRirs,
} from './batch94Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();
const daysAhead = (days: number) =>
  new Date(NOW.getTime() + days * 86_400_000).toISOString();
const dateOnly = (iso: string) => iso.slice(0, 10);

describe('batch94 i18n', () => {
  it('keeps EN and KO batch94 keys in step', () => {
    expect(Object.keys(ko.batch94Tools).sort())
      .toEqual(Object.keys(en.batch94Tools).sort());
  });
});

describe('summarizeHcw', () => {
  it('compares 7d with prior 7d and tags from comment or post', () => {
    const summary = summarizeHcw({
      now: NOW,
      comments: [
        { id: 'c1', postId: 'p1', parentId: null,
          body: 'nice #River #MOAseed', postBody: 'walk',
          createdAt: daysAgo(0) },
        { id: 'c2', postId: 'p1', parentId: 'c0',
          body: 'again', postBody: 'walk #river',
          createdAt: daysAgo(2) },
        { id: 'c3', postId: 'p2', parentId: null,
          body: 'old #river', createdAt: daysAgo(10) },
        { id: 'c4', postId: 'p3', parentId: null,
          body: 'older', createdAt: daysAgo(20) },
        { id: 'c1', postId: 'p9', parentId: null,
          body: 'dupe #river', createdAt: daysAgo(1) },
      ],
    });
    expect(summary.comments7d).toBe(2);
    expect(summary.prior7d).toBe(1);
    expect(summary.direction).toBe('up');
    expect(summary.replies7d).toBe(1);
    expect(summary.posts7d).toBe(1);
    expect(summary.today).toBe(1);
    expect(summary.rows).toHaveLength(1);
    expect(summary.rows[0].tag.toLowerCase()).toBe('river');
    expect(summary.rows[0].comments).toBe(2);
    expect(summary.quiet).toBe(false);
  });

  it('is quiet with no recent comments', () => {
    expect(summarizeHcw({ now: NOW, comments: [] }).quiet).toBe(true);
  });
});

describe('summarizeGtri', () => {
  const groups = [
    { id: 'g1', name: 'River Walkers', topic: 'outdoor',
      member: true, sample: false },
    { id: 'g2', name: '[Sample] Fake', topic: 'outdoor',
      member: false, sample: true },
    { id: 'g3', name: 'Far Group', topic: 'food',
      member: false, sample: false },
  ];
  const meetups = [
    { id: 'm1', communityId: 'g1', startsAt: daysAhead(3),
      location: 'Seoul Mapo', goingCount: 5, sample: false },
    { id: 'm2', communityId: 'g2', startsAt: daysAhead(3),
      location: 'Seoul Mapo', goingCount: 9, sample: false },
    { id: 'm3', communityId: 'g1', startsAt: daysAhead(40),
      location: 'Busan', goingCount: 9, sample: false },
  ];

  it('crosses topic, region and declared member interests', () => {
    const summary = summarizeGtri({
      now: NOW, groups, meetups,
      members: [
        { communityId: 'g1', userId: 'u1', interests: ['hiking'] },
        { communityId: 'g1', userId: 'u2',
          interests: ['hiking', 'photo'] },
        { communityId: 'g1', userId: 'u3', interests: [] },
        { communityId: 'g3', userId: 'u4', interests: ['food'] },
      ],
      myInterests: ['hiking'],
    });
    expect(summary.groups).toBe(1);
    expect(summary.meetups28d).toBe(1);
    expect(summary.members).toBe(2);
    expect(summary.unknown).toBe(1);
    expect(summary.unplaced).toBe(1);
    expect(summary.triples).toBe(2);
    expect(summary.rows[0].interest).toBe('hiking');
    expect(summary.rows[0].members).toBe(2);
    expect(summary.rows[0].myInterest).toBe(true);
    expect(summary.rows[0].myGroups).toBe(1);
    expect(summary.rows[0].representativeGroupId).toBe('g1');
  });

  it('hides when members are unreadable', () => {
    const summary = summarizeGtri({
      now: NOW, groups, meetups, members: null, myInterests: [],
    });
    expect(summary.quiet).toBe(true);
    expect(summary.rows).toHaveLength(0);
  });
});

describe('summarizeRirs', () => {
  it('places reviews by interest and city, unknown stays unknown', () => {
    const summary = summarizeRirs({
      now: NOW,
      reviews: [
        { id: 'r1', userId: 'u1', rating: 5, createdAt: daysAgo(1) },
        { id: 'r2', userId: 'u2', rating: 3, createdAt: daysAgo(2) },
        { id: 'r3', userId: 'u3', rating: 5, createdAt: daysAgo(1) },
        { id: 'r4', userId: 'u1', rating: 5, createdAt: daysAgo(100) },
      ],
      profiles: {
        u1: { interests: ['hiking'], city: 'Seoul' },
        u2: { interests: ['hiking'], city: 'Seoul' },
      },
      myInterests: ['hiking'],
      myCity: 'Seoul',
    });
    expect(summary.reviews90d).toBe(2);
    expect(summary.authors).toBe(2);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0].averageRating).toBe(4);
    expect(summary.rows[0].positive).toBe(1);
    expect(summary.rows[0].myInterest).toBe(true);
    expect(summary.rows[0].myCity).toBe(true);
  });
});

describe('summarizeBchs', () => {
  it('pairs category with hashtag, announcements excluded', () => {
    const summary = summarizeBchs({
      now: NOW,
      posts: [
        { id: 'b1', userId: 'u1', body: 'trail #River',
          createdAt: daysAgo(1), kind: 'post', category: 'review',
          photoUrl: 'x' },
        { id: 'b2', userId: 'u2', body: 'again #river #MOAmark',
          createdAt: daysAgo(2), kind: 'post', category: 'review' },
        { id: 'b3', userId: 'u3', body: 'notice #river',
          createdAt: daysAgo(1), kind: 'announcement',
          category: 'general' },
        { id: 'b4', userId: 'u4', body: 'no tag',
          createdAt: daysAgo(1), kind: 'post', category: 'question' },
        { id: 'b5', userId: 'u5', body: 'old #river',
          createdAt: daysAgo(40), kind: 'post', category: 'review' },
      ],
    });
    expect(summary.tagged30d).toBe(2);
    expect(summary.posts30d).toBe(3);
    expect(summary.untagged30d).toBe(1);
    expect(summary.pairs).toBe(1);
    expect(summary.rows[0].posts).toBe(2);
    expect(summary.rows[0].photoPosts).toBe(1);
    expect(summary.rows[0].latestPostId).toBe('b1');
  });
});

describe('summarizeCcps', () => {
  it('splits cheers by photo, rejected and self-cheer excluded', () => {
    const summary = summarizeCcps({
      now: NOW,
      checkins: [
        { id: 'k1', userId: 'u1', displayName: 'Ana',
          photoUrl: 'x', reviewStatus: 'approved' },
        { id: 'k2', userId: 'u1', displayName: 'Ana',
          photoUrl: null, reviewStatus: 'pending' },
        { id: 'k3', userId: 'u2', displayName: 'Ben',
          photoUrl: 'y', reviewStatus: 'rejected' },
        { id: 'k4', userId: 'me', displayName: 'Me',
          photoUrl: 'z', mine: true },
      ],
      cheers: [
        { id: 'h1', checkinId: 'k1', userId: 'u9',
          createdAt: daysAgo(1) },
        { id: 'h2', checkinId: 'k2', userId: 'u9',
          createdAt: daysAgo(1) },
        { id: 'h3', checkinId: 'k3', userId: 'u9',
          createdAt: daysAgo(1) },
        { id: 'h4', checkinId: 'k4', userId: 'me',
          createdAt: daysAgo(1), mine: true },
        { id: 'h5', checkinId: 'k1', userId: 'u8',
          createdAt: daysAgo(40) },
      ],
    });
    expect(summary.cheers28d).toBe(2);
    expect(summary.photoCheers28d).toBe(1);
    expect(summary.textCheers28d).toBe(1);
    expect(summary.photoSharePercent).toBe(50);
    expect(summary.cheeredCheckins).toBe(2);
    expect(summary.rows[0].userId).toBe('u1');
    expect(summary.rows[0].photoCheckins).toBe(1);
  });
});

describe('summarizeMchhs', () => {
  it('counts hashtags of joined or created challenges only', () => {
    const summary = summarizeMchhs({
      now: NOW,
      challenges: [
        { id: 'c1', title: 'Run #Morning',
          description: 'daily #MOAseed',
          startsOn: dateOnly(daysAgo(5)),
          endsOn: dateOnly(daysAhead(20)),
          joined: true, mine: false },
        { id: 'c2', title: 'Again #morning', description: '',
          startsOn: dateOnly(daysAhead(10)),
          endsOn: dateOnly(daysAhead(40)),
          joined: false, mine: true },
        { id: 'c3', title: 'Seed #morning', description: '',
          startsOn: dateOnly(daysAgo(1)),
          endsOn: dateOnly(daysAhead(9)),
          joined: true, mine: false, seed: true },
        { id: 'c4', title: 'Other #morning', description: '',
          startsOn: dateOnly(daysAgo(1)),
          endsOn: dateOnly(daysAhead(9)),
          joined: false, mine: false },
        { id: 'c5', title: 'Plain', description: 'no tags',
          startsOn: dateOnly(daysAgo(1)),
          endsOn: dateOnly(daysAhead(9)),
          joined: true, mine: false },
      ],
    });
    expect(summary.myChallenges).toBe(3);
    expect(summary.taggedChallenges).toBe(2);
    expect(summary.untagged).toBe(1);
    expect(summary.rows[0].challenges).toBe(2);
    expect(summary.rows[0].created).toBe(1);
    expect(summary.rows[0].joined).toBe(1);
    expect(summary.rows[0].active).toBe(1);
  });
});

describe('summarizeBatch94AdminMetrics', () => {
  it('counts only, null inputs stay null', () => {
    const metrics = summarizeBatch94AdminMetrics({
      now: NOW,
      comments: [
        { id: 'c1', userId: 'u1', createdAt: daysAgo(1) },
        { id: 'c2', userId: 'u2', createdAt: daysAgo(10) },
      ],
      groups: [
        { id: 'g1', name: 'River Walkers', topic: 'outdoor' },
      ],
      groupTopicKnown: true,
      meetups: [
        { id: 'm1', communityId: 'g1', startsAt: daysAhead(3),
          location: 'Seoul Mapo' },
      ],
      members: [
        { communityId: 'g1', userId: 'u1', status: 'active' },
      ],
      profiles: [
        { id: 'u1', city: 'Seoul', interests: ['hiking'] },
        { id: 'u2', city: 'Seoul', interests: ['hiking'],
          visibility: 'private' },
      ],
      profileCityKnown: true,
      profileInterestsKnown: true,
      reviews: [
        { id: 'r1', userId: 'u1', rating: 5, createdAt: daysAgo(1) },
        { id: 'r2', userId: 'u2', rating: 5, createdAt: daysAgo(1) },
      ],
      boardPosts: [
        { id: 'b1', communityId: 'g1', userId: 'u1',
          body: 'trail #river', createdAt: daysAgo(1),
          kind: 'post', category: 'review', photoPath: null },
      ],
      boardCategoryKnown: true,
      boardKindKnown: true,
      checkins: [
        { id: 'k1', userId: 'u1', photoPath: 'x',
          reviewStatus: 'approved' },
      ],
      checkinPhotoKnown: true,
      cheers: [
        { id: 'h1', checkinId: 'k1', userId: 'u9',
          createdAt: daysAgo(1) },
      ],
      challenges: [
        { id: 'c1', title: 'Run #morning', description: '',
          startsOn: dateOnly(daysAgo(5)),
          endsOn: dateOnly(daysAhead(20)), createdBy: 'u1' },
      ],
      challengeDescriptionKnown: true,
      participants: [{ challengeId: 'c1', userId: 'u2' }],
    });
    expect(metrics.hcwComments7d).toBe(1);
    expect(metrics.hcwPrior7d).toBe(1);
    expect(metrics.hcwMembers7d).toBe(1);
    expect(metrics.gtriGroups).toBe(1);
    expect(metrics.gtriTriples).toBe(1);
    expect(metrics.rirsReviews90d).toBe(1);
    expect(metrics.rirsPairs90d).toBe(1);
    expect(metrics.bchsPosts30d).toBe(1);
    expect(metrics.ccpsCheers28d).toBe(1);
    expect(metrics.ccpsPhotoCheered28d).toBe(1);
    expect(metrics.mchhsChallenges90d).toBe(1);
    expect(metrics.mchhsMembers90d).toBe(2);
  });

  it('keeps metrics null when inputs are unreadable', () => {
    const metrics = summarizeBatch94AdminMetrics({
      now: NOW,
      comments: null, groups: null, groupTopicKnown: false,
      meetups: null, members: null, profiles: null,
      profileCityKnown: false, profileInterestsKnown: false,
      reviews: null, boardPosts: null, boardCategoryKnown: false,
      boardKindKnown: false, checkins: null,
      checkinPhotoKnown: false, cheers: null, challenges: null,
      challengeDescriptionKnown: false, participants: null,
    });
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
  });
});
