import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeArfs, summarizeBatch91AdminMetrics, summarizeCprt,
  summarizeGtrfs, summarizeMphs, summarizeMrfs, summarizeThs,
} from './batch91Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();
const daysAhead = (days: number) =>
  new Date(NOW.getTime() + days * 86_400_000).toISOString();

describe('batch91 i18n', () => {
  it('keeps EN and KO batch91 keys in step', () => {
    expect(Object.keys(ko.batch91Tools).sort())
      .toEqual(Object.keys(en.batch91Tools).sort());
  });
});

describe('summarizeThs', () => {
  it('counts topic-hashtag pairs and excludes sample, scheduled and markers', () => {
    const summary = summarizeThs({
      now: NOW,
      posts: [
        { id: 'p1', authorId: 'a', body: 'hi #Books #MOAsecret',
          createdAt: daysAgo(2), topics: ['reading', 'life'],
          likeCount: 3, commentCount: 1 },
        { id: 'p2', authorId: 'b', body: 'more #books',
          createdAt: daysAgo(3), topics: ['reading'],
          likeCount: 1, commentCount: 0 },
        { id: 'p3', authorId: 'c', body: '#Books sample',
          createdAt: daysAgo(1), topics: ['reading'],
          likeCount: 9, commentCount: 9, sample: true },
        { id: 'p4', authorId: 'd', body: '#Books later',
          createdAt: daysAgo(1), topics: ['reading'],
          likeCount: 9, commentCount: 9,
          scheduledAt: daysAhead(1) },
        { id: 'p5', authorId: 'e', body: 'no tag',
          createdAt: daysAgo(1), topics: ['reading'],
          likeCount: 0, commentCount: 0 },
        { id: 'p6', authorId: 'f', body: '#Old',
          createdAt: daysAgo(40), topics: ['reading'],
          likeCount: 0, commentCount: 0 },
      ],
    });
    expect(summary.taggedPosts30d).toBe(2);
    expect(summary.pairs).toBe(2);
    expect(summary.topics).toBe(2);
    expect(summary.tags).toBe(1);
    expect(summary.untagged30d).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      topic: 'reading', posts: 2, authors: 2, reactions: 5,
    });
  });
});

describe('summarizeGtrfs', () => {
  it('places groups by meetup region and counts my groups', () => {
    const summary = summarizeGtrfs({
      now: NOW,
      groups: [
        { id: 'g1', name: 'Readers', topic: 'reading',
          joinPolicy: 'open', member: true, sample: false },
        { id: 'g2', name: 'Walkers', topic: 'reading',
          joinPolicy: 'approval', member: false, sample: false },
        { id: 'g3', name: 'Far', topic: 'food',
          joinPolicy: 'open', member: false, sample: false },
        { id: 'g4', name: 'Seed', topic: 'food',
          joinPolicy: 'open', member: false, sample: false,
          seed: true },
      ],
      meetups: [
        { id: 'e1', communityId: 'g1', startsAt: daysAhead(3),
          location: 'Seoul Mapo', goingCount: 5, sample: false },
        { id: 'e2', communityId: 'g2', startsAt: daysAhead(5),
          location: 'Seoul Gangnam', goingCount: 2, sample: false },
        { id: 'e3', communityId: 'g4', startsAt: daysAhead(2),
          location: 'Seoul Mapo', goingCount: 9, sample: false },
        { id: 'e4', communityId: 'g3', startsAt: daysAhead(40),
          location: 'Busan Haeundae', goingCount: 1, sample: false },
      ],
    });
    expect(summary.groups).toBe(2);
    expect(summary.myGroups).toBe(1);
    expect(summary.unplaced).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      topic: 'reading', groups: 2, myGroups: 1, openJoin: 1,
      connectedSharePercent: 50,
    });
  });
});

describe('region follow summaries', () => {
  const links = [
    { followerId: 'me', followedId: 'a', status: 'active' },
    { followerId: 'a', followedId: 'me', status: 'active' },
    { followerId: 'me', followedId: 'b', status: 'pending' },
  ];
  it('summarizes attendee cities with my connections only', () => {
    const summary = summarizeArfs({
      attendees: [{ userId: 'a' }, { userId: 'b' },
        { userId: 'c' }, { userId: 'me' }],
      cities: { a: 'Seoul', b: 'Seoul', c: '' },
      myUserId: 'me',
      myCity: 'Seoul',
      links,
    });
    expect(summary.members).toBe(3);
    expect(summary.connected).toBe(1);
    expect(summary.mutual).toBe(1);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      city: 'Seoul', members: 2, connected: 1, mine: true,
    });
  });
  it('hides when links are unreadable and keeps private unknown', () => {
    const summary = summarizeMrfs({
      members: [
        { userId: 'a', status: 'active', city: 'Busan',
          visibility: 'private' },
        { userId: 'b', status: 'pending', city: 'Busan' },
      ],
      myUserId: 'me',
      myCity: 'Seoul',
      links: null,
    });
    expect(summary.quiet).toBe(true);
    expect(summary.members).toBe(1);
    expect(summary.unknown).toBe(1);
  });
});

describe('summarizeCprt', () => {
  it('ranks photo check-ins with movement and excludes rejected', () => {
    const summary = summarizeCprt({
      now: NOW,
      checkins: [
        { id: 'c1', userId: 'a', displayName: 'A',
          photoUrl: 'x', createdAt: daysAgo(1) },
        { id: 'c2', userId: 'a', displayName: 'A',
          photoUrl: 'x', createdAt: daysAgo(2) },
        { id: 'c3', userId: 'b', displayName: 'B',
          photoUrl: 'x', createdAt: daysAgo(3) },
        { id: 'c4', userId: 'b', displayName: 'B',
          photoUrl: 'x', createdAt: daysAgo(20) },
        { id: 'c5', userId: 'b', displayName: 'B',
          photoUrl: 'x', createdAt: daysAgo(21) },
        { id: 'c6', userId: 'a', displayName: 'A',
          photoUrl: 'x', createdAt: daysAgo(1),
          reviewStatus: 'rejected' },
        { id: 'c7', userId: 'a', displayName: 'A',
          photoUrl: null, createdAt: daysAgo(1), mine: true },
      ],
    });
    expect(summary.photo14d).toBe(3);
    expect(summary.prior14d).toBe(2);
    expect(summary.rows[0]).toMatchObject({
      userId: 'a', rank: 1, movement: 'new', mine: true,
    });
    expect(summary.rows[1]).toMatchObject({
      userId: 'b', rank: 2, priorRank: 1, movement: 'down',
    });
  });
});

describe('summarizeMphs', () => {
  it('summarizes my hashtags over 90 days', () => {
    const summary = summarizeMphs({
      now: NOW,
      posts: [
        { id: 'p1', body: 'run #Morning #MOAnote',
          createdAt: daysAgo(5), likeCount: 2, commentCount: 1,
          imageUrls: ['x'] },
        { id: 'p2', body: 'again #morning',
          createdAt: daysAgo(50), likeCount: 1, commentCount: 0,
          imageUrls: [] },
        { id: 'p3', body: 'plain', createdAt: daysAgo(2),
          likeCount: 0, commentCount: 0, imageUrls: [] },
        { id: 'p4', body: '#Ancient', createdAt: daysAgo(120),
          likeCount: 0, commentCount: 0, imageUrls: [] },
      ],
    });
    expect(summary.taggedPosts90d).toBe(2);
    expect(summary.posts90d).toBe(3);
    expect(summary.untagged90d).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      posts: 2, reactions: 4, photoPosts: 1, recent30d: 1,
    });
  });
});

describe('summarizeBatch91AdminMetrics', () => {
  it('counts only and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch91AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', authorId: 'a', body: '#Books',
          createdAt: daysAgo(2), topics: ['reading'] },
      ],
      postTopicsKnown: true,
      groups: null,
      groupTopicKnown: false,
      meetups: [
        { id: 'e1', communityId: 'g1', startsAt: daysAhead(3),
          location: 'Seoul Mapo' },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'a', status: 'going' },
        { eventId: 'e1', userId: 'b', status: 'going' },
      ],
      profiles: [
        { id: 'a', city: 'Seoul' },
        { id: 'b', city: 'Busan', visibility: 'private' },
      ],
      profileCityKnown: true,
      follows: [
        { followerId: 'a', followedId: 'b', status: 'active' },
      ],
      members: [
        { communityId: 'g1', userId: 'a', status: 'active' },
        { communityId: 'g1', userId: 'b', status: 'active' },
      ],
      checkins: [
        { id: 'c1', userId: 'a', createdAt: daysAgo(1),
          photoPath: 'x' },
      ],
      checkinPhotoKnown: true,
    });
    expect(metrics.thsPosts30d).toBe(1);
    expect(metrics.thsPairs30d).toBe(1);
    expect(metrics.gtrfsGroups).toBeNull();
    expect(metrics.arfsAttendeesUpcoming).toBe(2);
    expect(metrics.arfsCityKindsUpcoming).toBe(1);
    expect(metrics.arfsPairsUpcoming).toBe(1);
    expect(metrics.mrfsMembersActive).toBe(2);
    expect(metrics.mrfsPairsActive).toBe(1);
    expect(metrics.cprtPhoto14d).toBe(1);
    expect(metrics.mphsPosts90d).toBe(1);
    expect(metrics.mphsTags90d).toBe(1);
  });
});
