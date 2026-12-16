import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeBatch86AdminMetrics, summarizeBar,
  summarizeFw, summarizeMtr,
  summarizeMcw, summarizePfr,
  summarizeRrr,
} from './batch86Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();
const daysAhead = (days: number) =>
  new Date(NOW.getTime() + days * 86_400_000).toISOString();

describe('batch86 i18n', () => {
  it('EN/KO batch86 keys match', () => {
    expect(Object.keys(en.batch86Tools).sort())
      .toEqual(Object.keys(ko.batch86Tools).sort());
  });
});

describe('batch86 home follower week', () => {
  it('counts new, prior, mutual and pending separately', () => {
    const summary = summarizeFw({
      followers: [
        { followerId: 'a', displayName: 'A', status: 'active', createdAt: daysAgo(0) },
        { followerId: 'b', status: 'active', createdAt: daysAgo(3) },
        { followerId: 'b', status: 'active', createdAt: daysAgo(3) },
        { followerId: 'c', status: 'active', createdAt: daysAgo(10) },
        { followerId: 'd', status: 'pending', createdAt: daysAgo(1) },
        { followerId: 'e', status: 'active', createdAt: daysAgo(30) },
      ],
      followingIds: ['a'],
      now: NOW,
    });
    expect(summary.new7d).toBe(2);
    expect(summary.prior7d).toBe(1);
    expect(summary.total).toBe(4);
    expect(summary.today).toBe(1);
    expect(summary.mutualNew7d).toBe(1);
    expect(summary.pending).toBe(1);
    expect(summary.rows[0].followerId).toBe('a');
    expect(summary.quiet).toBe(false);
  });

  it('stays quiet when followers are unreadable', () => {
    expect(summarizeFw({
      followers: null, followingIds: null, now: NOW,
    }).quiet).toBe(true);
  });
});

describe('batch86 meetup topic region ranking', () => {
  it('ranks by demand and leaves unplaced meetups unplaced', () => {
    const summary = summarizeMtr({
      meetups: [
        { id: 'm1', communityId: 'g1', topic: 'Books', title: 'One', startsAt: daysAhead(3), location: 'Seoul Yeonnam', goingCount: 5, waitlistCount: 2, priceKrw: 0 },
        { id: 'm2', communityId: 'g2', topic: 'books', title: 'Two', startsAt: daysAhead(10), location: 'Seoul Mapo', goingCount: 3, priceKrw: 1000 },
        { id: 'm3', communityId: 'g3', topic: 'Running', title: 'Three', startsAt: daysAhead(5), location: 'Busan Haeundae', goingCount: 20, priceKrw: 0 },
        { id: 'm4', communityId: 'g4', topic: 'Books', title: 'No place', startsAt: daysAhead(5), location: null, goingCount: 99 },
        { id: 'm5', communityId: 'g5', topic: 'Books', title: 'Seed', startsAt: daysAhead(5), location: 'Seoul', goingCount: 99, seed: true },
        { id: 'm6', communityId: 'g6', topic: 'Books', title: 'Later', startsAt: daysAhead(40), location: 'Seoul', goingCount: 99 },
      ],
      now: NOW,
    });
    expect(summary.meetups).toBe(3);
    expect(summary.unplaced).toBe(1);
    expect(summary.rows[0].topic).toBe('running');
    expect(summary.rows[0].rank).toBe(1);
    expect(summary.rows[1].demand).toBe(10);
    expect(summary.rows[1].groups).toBe(2);
    expect(summary.rows[1].nextMeetupId).toBe('m1');
  });
});

describe('batch86 review region rank trend', () => {
  it('ranks recent reviews with prior rank movement', () => {
    const review = (id: string, userId: string, days: number, rating = 5) => ({
      id, userId, rating, createdAt: daysAgo(days),
    });
    const summary = summarizeRrr({
      reviews: [
        review('r1', 'a', 2), review('r2', 'b', 3, 4),
        review('r3', 'c', 40), review('r4', 'd', 41),
        review('r5', 'e', 42), review('r6', 'f', 5),
        review('r7', 'g', 6),
      ],
      cities: { a: 'Seoul', b: 'Seoul', c: 'Seoul', d: 'Busan', e: 'Busan', f: 'Busan' },
      now: NOW,
    });
    expect(summary.knownRecent).toBe(3);
    expect(summary.knownPrior).toBe(3);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0].city).toBe('seoul');
    expect(summary.rows[0].rank).toBe(1);
    expect(summary.rows[0].priorRank).toBe(2);
    expect(summary.rows[0].movement).toBe('up');
    expect(summary.rows[0].averageRating).toBe(4.5);
  });
});

describe('batch86 board author rank trend', () => {
  it('excludes announcements and tracks prior rank', () => {
    const post = (id: string, userId: string, days: number, kind = 'post') => ({
      id, userId, displayName: userId.toUpperCase(),
      createdAt: daysAgo(days), kind, category: 'general',
      photoUrl: id === 'p1' ? 'photo' : null,
    });
    const summary = summarizeBar({
      posts: [
        post('p1', 'a', 1), post('p2', 'a', 2), post('p3', 'b', 3),
        post('p4', 'b', 40), post('p5', 'b', 41), post('p6', 'a', 42),
        post('p7', 'a', 1, 'announcement'),
      ],
      now: NOW,
    });
    expect(summary.posts28d).toBe(3);
    expect(summary.priorPosts28d).toBe(3);
    expect(summary.rows[0].userId).toBe('a');
    expect(summary.rows[0].movement).toBe('up');
    expect(summary.rows[0].photoPosts).toBe(1);
  });
});

describe('batch86 participant follow ranking', () => {
  it('ranks only my connections, mutual first', () => {
    const summary = summarizePfr({
      participants: [
        { userId: 'me', displayName: 'Me', mine: true },
        { userId: 'a', displayName: 'A', checkinCount: 2 },
        { userId: 'b', displayName: 'B', checkinCount: 9 },
        { userId: 'c', displayName: 'C', checkinCount: 5 },
        { userId: 'd', displayName: 'D', checkinCount: 7 },
      ],
      myUserId: 'me',
      links: [
        { followerId: 'me', followedId: 'a', status: 'active', createdAt: daysAgo(40) },
        { followerId: 'a', followedId: 'me', status: 'active', createdAt: daysAgo(2) },
        { followerId: 'me', followedId: 'b', status: 'active', createdAt: daysAgo(3) },
        { followerId: 'c', followedId: 'me', status: 'active', createdAt: daysAgo(4) },
        { followerId: 'b', followedId: 'c', status: 'active', createdAt: daysAgo(1) },
        { followerId: 'me', followedId: 'd', status: 'pending', createdAt: daysAgo(1) },
      ],
      now: NOW,
    });
    expect(summary.participants).toBe(4);
    expect(summary.connected).toBe(3);
    expect(summary.mutual).toBe(1);
    expect(summary.unconnected).toBe(1);
    expect(summary.rows.map((row) => row.userId)).toEqual(['a', 'b', 'c']);
    expect(summary.rows[0].relation).toBe('mutual');
    expect(summary.recentLinks28d).toBe(3);
  });

  it('stays quiet when links are unreadable', () => {
    expect(summarizePfr({
      participants: [{ userId: 'a', displayName: 'A' }],
      myUserId: 'me', links: null, now: NOW,
    }).quiet).toBe(true);
  });
});

describe('batch86 my challenge weekly trend', () => {
  it('buckets four weeks and excludes rejected and seed rows', () => {
    const summary = summarizeMcw({
      challenges: [
        { id: 'c1', title: 'Run', topic: 'Running', totalDays: 10 },
        { id: 'c2', title: 'Seed', topic: 'Books', totalDays: 10, seed: true },
      ],
      checkins: [
        { id: 'k1', challengeId: 'c1', createdAt: daysAgo(0), photoUrl: 'p' },
        { id: 'k2', challengeId: 'c1', createdAt: daysAgo(8) },
        { id: 'k3', challengeId: 'c1', createdAt: daysAgo(15) },
        { id: 'k4', challengeId: 'c1', createdAt: daysAgo(40) },
        { id: 'k5', challengeId: 'c1', createdAt: daysAgo(1), reviewStatus: 'rejected' },
        { id: 'k6', challengeId: 'c2', createdAt: daysAgo(1) },
      ],
      now: NOW,
    });
    expect(summary.checkins28d).toBe(3);
    expect(summary.priorCheckins28d).toBe(1);
    expect(summary.weeks.map((week) => week.checkins))
      .toEqual([1, 1, 1, 0]);
    expect(summary.today).toBe(1);
    expect(summary.rows[0].progress).toBe(40);
  });
});

describe('batch86 admin metrics', () => {
  it('aggregates counts and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch86AdminMetrics({
      follows: [
        { followerId: 'a', followedId: 'me', status: 'active', createdAt: daysAgo(1) },
        { followerId: 'b', followedId: 'me', status: 'active', createdAt: daysAgo(10) },
        { followerId: 'a', followedId: 'b', status: 'active', createdAt: daysAgo(2) },
      ],
      groups: [
        { id: 'g1', topic: 'Books', status: 'active', seed: false },
        { id: 'g2', topic: 'Books', status: 'active', seed: true },
      ],
      groupTopicKnown: true,
      events: [
        { id: 'e1', communityId: 'g1', startsAt: daysAhead(3), location: 'Seoul', seed: false },
        { id: 'e2', communityId: 'g2', startsAt: daysAhead(3), location: 'Seoul', seed: false },
      ],
      rsvps: [
        { eventId: 'e1', status: 'going' },
        { eventId: 'e1', status: 'going' },
        { eventId: 'e1', status: 'waitlisted' },
      ],
      reviews: [
        { id: 'r1', userId: 'a', createdAt: daysAgo(2), city: 'Seoul', visibility: 'public' },
        { id: 'r2', userId: 'b', createdAt: daysAgo(40), city: 'Busan', visibility: 'private' },
      ],
      reviewCityKnown: true,
      boardPosts: [
        { id: 'p1', communityId: 'g1', userId: 'a', createdAt: daysAgo(2), kind: 'post' },
        { id: 'p2', communityId: 'g1', userId: 'a', createdAt: daysAgo(40), kind: 'post' },
        { id: 'p3', communityId: 'g2', userId: 'b', createdAt: daysAgo(2), kind: 'post' },
        { id: 'p4', communityId: 'g1', userId: 'b', createdAt: daysAgo(2), kind: 'announcement' },
      ],
      boardKindKnown: true,
      participants: [
        { challengeId: 'c1', userId: 'a' },
        { challengeId: 'c1', userId: 'b' },
        { challengeId: 'c2', userId: 'a' },
        { challengeId: 'c2', userId: 'me' },
      ],
      challenges: [
        { id: 'c1', seed: false },
        { id: 'c2', seed: true },
      ],
      checkins: [
        { id: 'k1', userId: 'a', challengeId: 'c1', createdAt: daysAgo(1), reviewStatus: '' },
        { id: 'k2', userId: 'b', challengeId: 'c1', createdAt: daysAgo(40), reviewStatus: '' },
        { id: 'k3', userId: 'a', challengeId: 'c2', createdAt: daysAgo(1), reviewStatus: '' },
        { id: 'k4', userId: 'a', challengeId: 'c1', createdAt: daysAgo(1), reviewStatus: 'rejected' },
      ],
      now: NOW,
    });
    expect(metrics.fwNew7d).toBe(2);
    expect(metrics.fwPrior7d).toBe(1);
    expect(metrics.fwMembers7d).toBe(2);
    expect(metrics.mtrMeetups28d).toBe(1);
    expect(metrics.mtrGoing28d).toBe(2);
    expect(metrics.rrrRecent28d).toBe(1);
    expect(metrics.rrrPrior28d).toBe(0);
    expect(metrics.barPosts28d).toBe(1);
    expect(metrics.barPrior28d).toBe(1);
    expect(metrics.pfrPairsActive).toBe(1);
    expect(metrics.pfrChallengesActive).toBe(1);
    expect(metrics.mcwCheckins28d).toBe(1);
    expect(metrics.mcwPrior28d).toBe(1);

    const unavailable = summarizeBatch86AdminMetrics({
      follows: null, groups: null, groupTopicKnown: false,
      events: null, rsvps: null, reviews: null,
      reviewCityKnown: false, boardPosts: null,
      boardKindKnown: false, participants: null,
      challenges: null, checkins: null, now: NOW,
    });
    expect(Object.values(unavailable).every((value) => value === null))
      .toBe(true);
  });
});
