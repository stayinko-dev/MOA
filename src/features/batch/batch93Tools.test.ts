import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeAirs, summarizeBatch93AdminMetrics, summarizeCtrfs,
  summarizeMirs, summarizeMmhs, summarizePirs, summarizePths,
} from './batch93Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();
const daysAhead = (days: number) =>
  new Date(NOW.getTime() + days * 86_400_000).toISOString();

describe('batch93 i18n', () => {
  it('keeps EN and KO batch93 keys in step', () => {
    expect(Object.keys(ko.batch93Tools).sort())
      .toEqual(Object.keys(en.batch93Tools).sort());
  });
});

describe('summarizePths', () => {
  it('pairs photo topics with hashtags, excludes sample/scheduled/text', () => {
    const summary = summarizePths({
      now: NOW,
      posts: [
        { id: 'p1', authorId: 'u1', body: 'walk #River #MOAseed',
          createdAt: daysAgo(1), topics: ['photo'],
          imageUrls: ['a', 'b'], likeCount: 3, commentCount: 1 },
        { id: 'p2', authorId: 'u2', body: 'again #river',
          createdAt: daysAgo(2), topics: ['photo', 'life'],
          imageUrls: ['a'], likeCount: 1, commentCount: 0 },
        { id: 'p3', authorId: 'u3', body: 'text #river',
          createdAt: daysAgo(1), topics: ['photo'],
          imageUrls: [], likeCount: 9, commentCount: 9 },
        { id: 'p4', authorId: 'u4', body: 'sample #river',
          createdAt: daysAgo(1), topics: ['photo'],
          imageUrls: ['a'], likeCount: 9, commentCount: 9,
          sample: true },
        { id: 'p5', authorId: 'u5', body: 'no tag',
          createdAt: daysAgo(1), topics: ['photo'],
          imageUrls: ['a'], likeCount: 0, commentCount: 0 },
        { id: 'p6', authorId: 'u6', body: 'old #river',
          createdAt: daysAgo(40), topics: ['photo'],
          imageUrls: ['a'], likeCount: 9, commentCount: 9 },
      ],
    });
    expect(summary.photoPosts30d).toBe(2);
    expect(summary.photos30d).toBe(3);
    expect(summary.pairs).toBe(2);
    expect(summary.untagged30d).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      topic: 'photo', tag: 'River', posts: 2, photos: 3,
      authors: 2, reactions: 5, multiPhoto: 1, sharePercent: 100,
      latestPostId: 'p1',
    });
  });
});

describe('summarizeCtrfs', () => {
  it('places check-ins by topic and declared city with my connections', () => {
    const summary = summarizeCtrfs({
      now: NOW,
      challenges: [
        { id: 'c1', title: 'Run', topic: 'running' },
        { id: 'c2', title: 'Seed', topic: 'running', seed: true },
      ],
      checkins: [
        { challengeId: 'c1', userId: 'u1', createdAt: daysAgo(1) },
        { challengeId: 'c1', userId: 'u1', createdAt: daysAgo(2) },
        { challengeId: 'c1', userId: 'u2', createdAt: daysAgo(1) },
        { challengeId: 'c1', userId: 'u3', createdAt: daysAgo(1) },
        { challengeId: 'c1', userId: 'u4', createdAt: daysAgo(1),
          reviewStatus: 'rejected' },
        { challengeId: 'c2', userId: 'u1', createdAt: daysAgo(1) },
        { challengeId: 'c1', userId: 'me', createdAt: daysAgo(1) },
      ],
      cities: { u1: 'Seoul', u2: 'Seoul', u4: 'Seoul' },
      myUserId: 'me',
      myCity: 'Seoul',
      links: [
        { followerId: 'me', followedId: 'u1', status: 'active' },
        { followerId: 'u1', followedId: 'me', status: 'active' },
        { followerId: 'me', followedId: 'u2', status: 'pending' },
      ],
    });
    expect(summary.checkins28d).toBe(3);
    expect(summary.members).toBe(2);
    expect(summary.connected).toBe(1);
    expect(summary.mutual).toBe(1);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      topic: 'running', region: 'Seoul', checkins: 3, members: 2,
      connected: 1, mine: true,
      representativeChallengeId: 'c1',
    });
  });

  it('hides when links are unreadable', () => {
    const summary = summarizeCtrfs({
      now: NOW,
      challenges: [{ id: 'c1', title: 'Run', topic: 'running' }],
      checkins: [
        { challengeId: 'c1', userId: 'u1', createdAt: daysAgo(1) },
      ],
      cities: { u1: 'Seoul' },
      myUserId: 'me', myCity: '', links: null,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('interest x region summaries', () => {
  const links = [
    { followerId: 'me', followedId: 'u1', status: 'active' },
    { followerId: 'u1', followedId: 'me', status: 'active' },
    { followerId: 'u2', followedId: 'me', status: 'active' },
  ];

  it('summarizes attendees by interest and city', () => {
    const summary = summarizeAirs({
      attendees: [
        { userId: 'u1', interests: ['Reading'], city: 'Seoul' },
        { userId: 'u2', interests: ['reading', 'music'],
          city: 'Seoul' },
        { userId: 'u3', interests: [], city: 'Seoul' },
        { userId: 'u4', interests: ['reading'], city: '' },
        { userId: 'me', interests: ['reading'], city: 'Seoul' },
      ],
      myUserId: 'me', myInterests: ['reading'], myCity: 'Seoul',
      links,
    });
    expect(summary.members).toBe(4);
    expect(summary.connected).toBe(2);
    expect(summary.mutual).toBe(1);
    expect(summary.unknown).toBe(2);
    expect(summary.pairs).toBe(2);
    expect(summary.rows[0]).toMatchObject({
      interest: 'Reading', city: 'Seoul', members: 2,
      connected: 2, mutual: 1, myInterest: true, myCity: true,
    });
  });

  it('summarizes group members the same way', () => {
    const summary = summarizeMirs({
      members: [
        { userId: 'u1', interests: ['music'], city: 'Busan' },
        { userId: 'u2', interests: ['music'], city: 'Busan' },
      ],
      myUserId: 'me', myInterests: [], myCity: '', links,
    });
    expect(summary.rows[0]).toMatchObject({
      interest: 'music', city: 'Busan', members: 2, connected: 2,
    });
    expect(summary.quiet).toBe(false);
  });

  it('adds check-ins and completions for participants', () => {
    const summary = summarizePirs({
      participants: [
        { userId: 'u1', interests: ['running'], city: 'Seoul',
          checkinCount: 10, completed: true },
        { userId: 'u2', interests: ['running'], city: 'Seoul',
          checkinCount: 5, completed: false },
      ],
      myUserId: 'me', myInterests: ['running'], myCity: 'Seoul',
      links,
    });
    expect(summary.rows[0]).toMatchObject({
      interest: 'running', city: 'Seoul', members: 2,
      activity: 15, completed: 1,
    });
  });

  it('hides when links are unreadable', () => {
    const summary = summarizeAirs({
      attendees: [
        { userId: 'u1', interests: ['reading'], city: 'Seoul' },
      ],
      myUserId: 'me', myInterests: [], myCity: '', links: null,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('summarizeMmhs', () => {
  it('summarizes hashtags of my meetups within 90 days either way', () => {
    const summary = summarizeMmhs({
      now: NOW,
      meetups: [
        { id: 'e1', title: 'River walk #River',
          description: 'easy #river #MOAseed',
          startsAt: daysAhead(3), myStatus: 'going',
          hosting: false },
        { id: 'e2', title: 'River again',
          description: '#river club', startsAt: daysAgo(10),
          myStatus: '', hosting: true },
        { id: 'e3', title: 'No tag', description: '',
          startsAt: daysAhead(1), myStatus: 'waitlisted',
          hosting: false },
        { id: 'e4', title: 'Not mine #river', description: '',
          startsAt: daysAhead(1), myStatus: '', hosting: false },
        { id: 'e5', title: 'Seed #river', description: '',
          startsAt: daysAhead(1), myStatus: 'going',
          hosting: false, seed: true },
        { id: 'e6', title: 'Far #river', description: '',
          startsAt: daysAhead(120), myStatus: 'going',
          hosting: false },
      ],
    });
    expect(summary.myMeetups).toBe(3);
    expect(summary.taggedMeetups).toBe(2);
    expect(summary.kinds).toBe(1);
    expect(summary.untagged).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      tag: 'River', meetups: 2, hosting: 1, going: 1,
      upcoming: 1, sharePercent: 100,
    });
  });
});

describe('summarizeBatch93AdminMetrics', () => {
  it('counts only and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch93AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', authorId: 'u1', body: 'x #river',
          createdAt: daysAgo(1), topics: ['photo'], photoCount: 2 },
        { id: 'p2', authorId: 'u2', body: 'x #river',
          createdAt: daysAgo(1), topics: ['photo'], photoCount: 0 },
      ],
      postTopicsKnown: true,
      postMediaKnown: true,
      challenges: [{ id: 'c1', topic: 'running' }],
      challengeTopicKnown: true,
      checkins: [
        { challengeId: 'c1', userId: 'u1', createdAt: daysAgo(1) },
        { challengeId: 'c1', userId: 'u2', createdAt: daysAgo(1),
          reviewStatus: 'rejected' },
      ],
      profiles: [
        { id: 'u1', city: 'Seoul', interests: ['reading'] },
        { id: 'u2', city: 'Seoul', interests: ['reading'] },
        { id: 'u3', city: 'Seoul', interests: ['reading'],
          visibility: 'private' },
      ],
      profileCityKnown: true,
      profileInterestsKnown: true,
      follows: [
        { followerId: 'u1', followedId: 'u2', status: 'active' },
      ],
      meetups: [
        { id: 'e1', title: 'Walk #river', description: '',
          startsAt: daysAhead(2), createdBy: 'u1' },
      ],
      meetupDescriptionKnown: true,
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going' },
        { eventId: 'e1', userId: 'u2', status: 'going' },
      ],
      members: [
        { communityId: 'g1', userId: 'u1', status: 'active' },
        { communityId: 'g1', userId: 'u2', status: 'active' },
        { communityId: 'g1', userId: 'u3', status: 'pending' },
      ],
      participants: [
        { challengeId: 'c1', userId: 'u1' },
        { challengeId: 'c1', userId: 'u2' },
      ],
    });
    expect(metrics.pthsPosts30d).toBe(1);
    expect(metrics.pthsPairs30d).toBe(1);
    expect(metrics.pthsAuthors30d).toBe(1);
    expect(metrics.ctrfsCheckins28d).toBe(1);
    expect(metrics.ctrfsPairs28d).toBe(1);
    expect(metrics.ctrfsMembers28d).toBe(1);
    expect(metrics.airsAttendeesUpcoming).toBe(2);
    expect(metrics.airsPairsUpcoming).toBe(1);
    expect(metrics.airsFollowPairsUpcoming).toBe(1);
    expect(metrics.mirsMembersActive).toBe(2);
    expect(metrics.mirsPairsActive).toBe(1);
    expect(metrics.mirsFollowPairsActive).toBe(1);
    expect(metrics.pirsParticipantsActive).toBe(2);
    expect(metrics.pirsPairsActive).toBe(1);
    expect(metrics.pirsFollowPairsActive).toBe(1);
    expect(metrics.mmhsMeetups90d).toBe(1);
    expect(metrics.mmhsTags90d).toBe(1);
    expect(metrics.mmhsMembers90d).toBe(2);

    const unreadable = summarizeBatch93AdminMetrics({
      now: NOW,
      posts: null, postTopicsKnown: false, postMediaKnown: false,
      challenges: null, challengeTopicKnown: false,
      checkins: null, profiles: null,
      profileCityKnown: false, profileInterestsKnown: false,
      follows: null, meetups: null,
      meetupDescriptionKnown: false, rsvps: null,
      members: null, participants: null,
    });
    expect(Object.values(unreadable).every((v) => v === null))
      .toBe(true);
  });
});
