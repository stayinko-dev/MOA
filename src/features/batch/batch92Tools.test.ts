import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeBatch92AdminMetrics, summarizeBhrt, summarizeHpw,
  summarizeMchs, summarizeMtrfs, summarizePrrf, summarizeRrfs,
} from './batch92Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();
const daysAhead = (days: number) =>
  new Date(NOW.getTime() + days * 86_400_000).toISOString();

describe('batch92 i18n', () => {
  it('keeps EN and KO batch92 keys in step', () => {
    expect(Object.keys(ko.batch92Tools).sort())
      .toEqual(Object.keys(en.batch92Tools).sort());
  });
});

describe('summarizeHpw', () => {
  it('counts my posts this week and excludes others, sample, scheduled', () => {
    const summary = summarizeHpw({
      now: NOW,
      posts: [
        { id: 'p1', mine: true, body: 'a', createdAt: daysAgo(0.5),
          topics: ['reading'], likeCount: 3, commentCount: 1,
          imageUrls: ['x'] },
        { id: 'p2', mine: true, body: 'b', createdAt: daysAgo(3),
          topics: ['reading', 'life'], likeCount: 1,
          commentCount: 0, imageUrls: [] },
        { id: 'p3', mine: true, body: 'c', createdAt: daysAgo(10),
          topics: ['reading'], likeCount: 9, commentCount: 9,
          imageUrls: [] },
        { id: 'p4', mine: false, body: 'd', createdAt: daysAgo(1),
          topics: ['reading'], likeCount: 9, commentCount: 9,
          imageUrls: [] },
        { id: 'p5', mine: true, body: 'e', createdAt: daysAgo(1),
          topics: ['reading'], likeCount: 9, commentCount: 9,
          imageUrls: [], sample: true },
        { id: 'p6', mine: true, body: 'f', createdAt: daysAgo(1),
          topics: ['reading'], likeCount: 9, commentCount: 9,
          imageUrls: [], scheduledAt: daysAhead(1) },
      ],
    });
    expect(summary.posts7d).toBe(2);
    expect(summary.prior7d).toBe(1);
    expect(summary.reactions7d).toBe(5);
    expect(summary.photoPosts7d).toBe(1);
    expect(summary.today).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      topic: 'reading', posts: 2, reactions: 5,
    });
  });
});

describe('summarizeMtrfs', () => {
  it('places meetups by topic-region and counts my RSVPs', () => {
    const summary = summarizeMtrfs({
      now: NOW,
      meetups: [
        { id: 'e1', title: 'Read', topic: 'reading',
          startsAt: daysAhead(3), location: 'Seoul Mapo',
          goingCount: 5, priceKrw: 0, rsvpedByMe: true,
          mine: false, sample: false },
        { id: 'e2', title: 'Read 2', topic: 'reading',
          startsAt: daysAhead(5), location: 'Seoul Gangnam',
          goingCount: 2, priceKrw: 5000, rsvpedByMe: false,
          mine: false, sample: false },
        { id: 'e3', title: 'Seed', topic: 'food',
          startsAt: daysAhead(2), location: 'Seoul Mapo',
          goingCount: 9, priceKrw: 0, rsvpedByMe: true,
          mine: false, sample: false, seed: true },
        { id: 'e4', title: 'Online', topic: 'food',
          startsAt: daysAhead(4), location: null,
          goingCount: 1, priceKrw: 0, rsvpedByMe: false,
          mine: false, sample: false },
        { id: 'e5', title: 'Far', topic: 'food',
          startsAt: daysAhead(40), location: 'Busan Haeundae',
          goingCount: 1, priceKrw: 0, rsvpedByMe: false,
          mine: false, sample: false },
      ],
    });
    expect(summary.meetups28d).toBe(2);
    expect(summary.myMeetups).toBe(1);
    expect(summary.unplaced).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      topic: 'reading', meetups: 2, myMeetups: 1, free: 1,
      connectedSharePercent: 50,
    });
  });
});

describe('summarizeRrfs', () => {
  const links = [
    { followerId: 'me', followedId: 'a', status: 'active' },
    { followerId: 'a', followedId: 'me', status: 'active' },
    { followerId: 'me', followedId: 'b', status: 'pending' },
  ];
  it('summarizes review cities with my connections only', () => {
    const summary = summarizeRrfs({
      reviews: [
        { id: 'r1', userId: 'a', rating: 5, createdAt: daysAgo(2) },
        { id: 'r2', userId: 'b', rating: 3, createdAt: daysAgo(3) },
        { id: 'r3', userId: 'c', rating: 4, createdAt: daysAgo(4) },
        { id: 'r4', userId: 'me', rating: 5, createdAt: daysAgo(1) },
      ],
      cities: { a: 'Seoul', b: 'Seoul', c: '' },
      myUserId: 'me',
      myCity: 'Seoul',
      links,
    });
    expect(summary.reviews).toBe(3);
    expect(summary.authors).toBe(3);
    expect(summary.connected).toBe(1);
    expect(summary.mutual).toBe(1);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      city: 'Seoul', reviews: 2, connected: 1,
      averageRating: 4, mine: true,
    });
  });
  it('hides when links are unreadable', () => {
    const summary = summarizeRrfs({
      reviews: [
        { id: 'r1', userId: 'a', rating: 5, createdAt: daysAgo(2) },
      ],
      cities: { a: 'Seoul' },
      myUserId: 'me',
      myCity: 'Seoul',
      links: null,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('summarizeBhrt', () => {
  it('ranks board hashtags and excludes announcements and markers', () => {
    const summary = summarizeBhrt({
      now: NOW,
      posts: [
        { id: 'b1', userId: 'a', body: 'hi #Books #MOAnote',
          createdAt: daysAgo(1), kind: 'post', photoUrl: 'x' },
        { id: 'b2', userId: 'b', body: 'more #books',
          createdAt: daysAgo(2), kind: 'post' },
        { id: 'b3', userId: 'c', body: '#Walk',
          createdAt: daysAgo(3), kind: 'post' },
        { id: 'b4', userId: 'c', body: '#Walk again',
          createdAt: daysAgo(20), kind: 'post' },
        { id: 'b5', userId: 'd', body: '#Walk notice',
          createdAt: daysAgo(1), kind: 'announcement' },
      ],
    });
    expect(summary.tagged14d).toBe(3);
    expect(summary.prior14d).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      posts: 2, authors: 2, photoPosts: 1, movement: 'new',
    });
    expect(summary.rows[1]).toMatchObject({
      posts: 1, priorScore: 1, movement: 'down',
    });
  });
});

describe('summarizePrrf', () => {
  it('ranks cities by check-ins with my connections, rejected excluded', () => {
    const summary = summarizePrrf({
      now: NOW,
      participants: [
        { userId: 'a' }, { userId: 'b' }, { userId: 'c' },
        { userId: 'me', mine: true },
      ],
      checkins: [
        { id: 'c1', userId: 'a', createdAt: daysAgo(1) },
        { id: 'c2', userId: 'a', createdAt: daysAgo(2) },
        { id: 'c3', userId: 'b', createdAt: daysAgo(3) },
        { id: 'c4', userId: 'b', createdAt: daysAgo(20) },
        { id: 'c5', userId: 'b', createdAt: daysAgo(21) },
        { id: 'c6', userId: 'a', createdAt: daysAgo(1),
          reviewStatus: 'rejected' },
        { id: 'c7', userId: 'c', createdAt: daysAgo(1) },
      ],
      cities: { a: 'Seoul', b: 'Busan', c: '', me: 'Seoul' },
      myUserId: 'me',
      myCity: 'Seoul',
      links: [
        { followerId: 'me', followedId: 'a', status: 'active' },
      ],
    });
    expect(summary.checkins14d).toBe(4);
    expect(summary.prior14d).toBe(2);
    expect(summary.participants).toBe(3);
    expect(summary.connected).toBe(1);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      city: 'Seoul', checkins: 2, participants: 1,
      connected: 1, movement: 'new', mine: true,
    });
    expect(summary.rows[1]).toMatchObject({
      city: 'Busan', checkins: 1, priorScore: 2,
      movement: 'down',
    });
  });
});

describe('summarizeMchs', () => {
  it('summarizes my comment hashtags over 90 days', () => {
    const summary = summarizeMchs({
      now: NOW,
      comments: [
        { id: 'c1', postId: 'p1', parentId: null,
          body: 'nice #Books #MOAnote', createdAt: daysAgo(5) },
        { id: 'c2', postId: 'p2', parentId: 'c0',
          body: 'again #books', createdAt: daysAgo(50) },
        { id: 'c3', postId: 'p3', parentId: null,
          body: 'plain', createdAt: daysAgo(2) },
        { id: 'c4', postId: 'p4', parentId: null,
          body: '#Ancient', createdAt: daysAgo(120) },
      ],
    });
    expect(summary.tagged90d).toBe(2);
    expect(summary.comments90d).toBe(3);
    expect(summary.untagged90d).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      comments: 2, replies: 1, posts: 2, recent30d: 1,
    });
  });
});

describe('summarizeBatch92AdminMetrics', () => {
  it('counts only and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch92AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', authorId: 'a', createdAt: daysAgo(2) },
        { id: 'p2', authorId: 'b', createdAt: daysAgo(10) },
      ],
      meetups: [
        { id: 'e1', topic: 'reading', startsAt: daysAhead(3),
          location: 'Seoul Mapo' },
      ],
      meetupTopicKnown: true,
      rsvps: [
        { eventId: 'e1', userId: 'a', status: 'going' },
        { eventId: 'e1', userId: 'b', status: 'waitlisted' },
      ],
      reviews: [
        { id: 'r1', eventId: 'e0', userId: 'a',
          createdAt: daysAgo(2) },
        { id: 'r2', eventId: 'e0', userId: 'b',
          createdAt: daysAgo(3) },
      ],
      profiles: [
        { id: 'a', city: 'Seoul' },
        { id: 'b', city: 'Busan', visibility: 'private' },
      ],
      profileCityKnown: true,
      follows: [
        { followerId: 'a', followedId: 'b', status: 'active' },
      ],
      boardPosts: [
        { id: 'b1', body: '#Books', createdAt: daysAgo(1),
          kind: 'post' },
        { id: 'b2', body: '#Books', createdAt: daysAgo(20),
          kind: 'post' },
      ],
      boardKindKnown: true,
      checkins: [
        { id: 'c1', userId: 'a', createdAt: daysAgo(1) },
        { id: 'c2', userId: 'a', createdAt: daysAgo(20) },
      ],
      comments: [
        { id: 'm1', authorId: 'a', body: '#Books',
          createdAt: daysAgo(2) },
      ],
    });
    expect(metrics.hpwPosts7d).toBe(1);
    expect(metrics.hpwPrior7d).toBe(1);
    expect(metrics.hpwAuthors7d).toBe(1);
    expect(metrics.mtrfsMeetups28d).toBe(1);
    expect(metrics.mtrfsPairs28d).toBe(1);
    expect(metrics.mtrfsGoing28d).toBe(1);
    expect(metrics.rrfsReviews90d).toBe(2);
    expect(metrics.rrfsKinds90d).toBe(1);
    expect(metrics.rrfsPairs90d).toBe(1);
    expect(metrics.bhrtPosts14d).toBe(1);
    expect(metrics.bhrtPrior14d).toBe(1);
    expect(metrics.bhrtTags14d).toBe(1);
    expect(metrics.prrfCheckins14d).toBe(1);
    expect(metrics.prrfPrior14d).toBe(1);
    expect(metrics.prrfKinds14d).toBe(1);
    expect(metrics.mchsComments90d).toBe(1);
    expect(metrics.mchsTags90d).toBe(1);
    expect(metrics.mchsAuthors90d).toBe(1);

    const unreadable = summarizeBatch92AdminMetrics({
      now: NOW,
      posts: null,
      meetups: null,
      meetupTopicKnown: false,
      rsvps: null,
      reviews: null,
      profiles: null,
      profileCityKnown: false,
      follows: null,
      boardPosts: null,
      boardKindKnown: false,
      checkins: null,
      comments: null,
    });
    expect(Object.values(unreadable).every((v) => v === null))
      .toBe(true);
  });
});
