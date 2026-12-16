import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeBatch88AdminMetrics, summarizeBcrt, summarizeCrrt,
  summarizeGtrt, summarizeHn, summarizeNwr, summarizeRirt,
} from './batch88Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();
const daysAhead = (days: number) =>
  new Date(NOW.getTime() + days * 86_400_000).toISOString();

describe('batch88 i18n', () => {
  it('EN/KO batch88 keys match', () => {
    expect(Object.keys(en.batch88Tools).sort())
      .toEqual(Object.keys(ko.batch88Tools).sort());
    expect(ko.batch88Tools.hnT).toBeTruthy();
  });
});

describe('batch88 home notifications', () => {
  it('counts last 7 days by kind with unread, today and actors', () => {
    const summary = summarizeHn({
      notifications: [
        { id: 'n1', type: 'like', actorId: 'a', read: false, createdAt: daysAgo(0.5) },
        { id: 'n2', type: 'like', actorId: 'b', read: true, createdAt: daysAgo(2) },
        { id: 'n3', type: 'comment', actorId: 'a', read: false, createdAt: daysAgo(3) },
        { id: 'n4', type: 'follow', actorId: 'c', read: true, createdAt: daysAgo(10) },
        { id: 'n4', type: 'follow', actorId: 'c', read: true, createdAt: daysAgo(10) },
        { id: 'n5', type: 'like', actorId: 'd', read: true, createdAt: daysAgo(20) },
      ],
      now: NOW,
    });
    expect(summary.total7d).toBe(3);
    expect(summary.prior7d).toBe(1);
    expect(summary.unread7d).toBe(2);
    expect(summary.today).toBe(1);
    expect(summary.actors7d).toBe(2);
    expect(summary.kinds7d).toBe(2);
    expect(summary.rows[0].kind).toBe('like');
    expect(summary.rows[0].count7d).toBe(2);
    expect(summary.quiet).toBe(false);
  });
});

describe('batch88 group topic region rank trend', () => {
  it('ranks pairs by next 28 days with following rank movement', () => {
    const summary = summarizeGtrt({
      groups: [
        { id: 'g1', name: 'Readers', topic: 'Books', joinPolicy: 'open', member: true, sample: false },
        { id: 'g2', name: 'Runners', topic: 'Running', joinPolicy: 'approval', member: false, sample: false },
        { id: 'g3', name: '[Sample] Old', topic: 'Books', joinPolicy: 'open', member: false, sample: true },
        { id: 'g4', name: 'Archived', topic: 'Books', joinPolicy: 'open', member: false, sample: false, status: 'archived' },
      ],
      meetups: [
        { id: 'm1', communityId: 'g1', startsAt: daysAhead(3), location: '서울 연남', goingCount: 5, sample: false },
        { id: 'm2', communityId: 'g1', startsAt: daysAhead(10), location: '서울 합정', goingCount: 3, sample: false },
        { id: 'm3', communityId: 'g2', startsAt: daysAhead(5), location: '서울 한강', goingCount: 9, sample: false },
        { id: 'm4', communityId: 'g2', startsAt: daysAhead(40), location: '서울 한강', goingCount: 9, sample: false },
        { id: 'm5', communityId: 'g2', startsAt: daysAhead(45), location: '서울 여의도', goingCount: 9, sample: false },
        { id: 'm6', communityId: 'g1', startsAt: daysAhead(6), location: null, goingCount: 1, sample: false },
        { id: 'm7', communityId: 'g3', startsAt: daysAhead(6), location: '서울 연남', goingCount: 1, sample: false },
        { id: 'm8', communityId: 'g1', startsAt: daysAhead(6), location: '서울 연남', goingCount: 1, sample: false, seed: true },
      ],
      now: NOW,
    });
    expect(summary.next28d).toBe(3);
    expect(summary.following28d).toBe(2);
    expect(summary.unplaced).toBe(2);
    expect(summary.rows[0].topic).toBe('books');
    expect(summary.rows[0].rank).toBe(1);
    expect(summary.rows[0].priorRank).toBeNull();
    expect(summary.rows[0].movement).toBe('new');
    expect(summary.rows[0].going).toBe(8);
    expect(summary.rows[0].openJoin).toBe(1);
    expect(summary.rows[0].myGroups).toBe(1);
    expect(summary.rows[1].topic).toBe('running');
    expect(summary.rows[1].priorRank).toBe(1);
    expect(summary.rows[1].movement).toBe('down');
  });
});

describe('batch88 review interest rank trend', () => {
  it('ranks declared interests and keeps unknown separate', () => {
    const summary = summarizeRirt({
      reviews: [
        { id: 'r1', userId: 'a', rating: 5, createdAt: daysAgo(2) },
        { id: 'r2', userId: 'b', rating: 4, createdAt: daysAgo(5) },
        { id: 'r3', userId: 'c', rating: 3, createdAt: daysAgo(6) },
        { id: 'r4', userId: 'a', rating: 5, createdAt: daysAgo(40) },
        { id: 'r5', userId: 'd', rating: 5, createdAt: daysAgo(70) },
      ],
      interests: { a: ['Books', 'Cafes'], b: ['Books'], d: ['Books'] },
      myInterests: ['books'],
      now: NOW,
    });
    expect(summary.reviews28d).toBe(3);
    expect(summary.prior28d).toBe(1);
    expect(summary.unknown28d).toBe(1);
    expect(summary.rows[0].interest).toBe('books');
    expect(summary.rows[0].reviews28d).toBe(2);
    expect(summary.rows[0].priorScore).toBe(1);
    expect(summary.rows[0].authors28d).toBe(2);
    expect(summary.rows[0].averageRating).toBe(4.5);
    expect(summary.rows[0].positive28d).toBe(2);
    expect(summary.rows[0].mine).toBe(true);
  });
});

describe('batch88 board category rank trend', () => {
  it('excludes announcements from the ranking', () => {
    const summary = summarizeBcrt({
      posts: [
        { id: 'p1', userId: 'a', createdAt: daysAgo(1), kind: 'post', category: 'review', photoUrl: 'x', mine: true },
        { id: 'p2', userId: 'b', createdAt: daysAgo(3), kind: 'post', category: 'review' },
        { id: 'p3', userId: 'a', createdAt: daysAgo(4), kind: 'post', category: 'question' },
        { id: 'p4', userId: 'c', createdAt: daysAgo(2), kind: 'announcement', category: 'general' },
        { id: 'p5', userId: 'b', createdAt: daysAgo(40), kind: 'post', category: 'question' },
        { id: 'p6', userId: 'b', createdAt: daysAgo(41), kind: 'post', category: 'question' },
      ],
      now: NOW,
    });
    expect(summary.posts28d).toBe(3);
    expect(summary.prior28d).toBe(2);
    expect(summary.announcements28d).toBe(1);
    expect(summary.rows[0].category).toBe('review');
    expect(summary.rows[0].photoPosts28d).toBe(1);
    expect(summary.rows[0].myPosts28d).toBe(1);
    expect(summary.rows[0].latestPostId).toBe('p1');
    expect(summary.rows[1].category).toBe('question');
    expect(summary.rows[1].priorRank).toBe(1);
  });
});

describe('batch88 cheers received rank trend', () => {
  it('ranks receivers and excludes rejected and self cheers', () => {
    const summary = summarizeCrrt({
      checkins: [
        { id: 'c1', userId: 'a', displayName: 'A', mine: true },
        { id: 'c2', userId: 'b', displayName: 'B' },
        { id: 'c3', userId: 'b', displayName: 'B', reviewStatus: 'rejected' },
      ],
      cheers: [
        { id: 'h1', checkinId: 'c1', userId: 'b', createdAt: daysAgo(1) },
        { id: 'h2', checkinId: 'c1', userId: 'c', createdAt: daysAgo(2) },
        { id: 'h3', checkinId: 'c2', userId: 'a', createdAt: daysAgo(3), mine: true },
        { id: 'h4', checkinId: 'c2', userId: 'c', createdAt: daysAgo(20) },
        { id: 'h5', checkinId: 'c2', userId: 'd', createdAt: daysAgo(21) },
        { id: 'h6', checkinId: 'c3', userId: 'a', createdAt: daysAgo(1) },
        { id: 'h7', checkinId: 'c1', userId: 'a', createdAt: daysAgo(1), mine: true },
      ],
      now: NOW,
    });
    expect(summary.cheers14d).toBe(3);
    expect(summary.prior14d).toBe(2);
    expect(summary.members14d).toBe(2);
    expect(summary.myReceived14d).toBe(2);
    expect(summary.rows[0].userId).toBe('a');
    expect(summary.rows[0].received14d).toBe(2);
    expect(summary.rows[0].senders14d).toBe(2);
    expect(summary.rows[0].mine).toBe(true);
    expect(summary.rows[1].priorRank).toBe(1);
    expect(summary.rows[1].movement).toBe('down');
  });
});

describe('batch88 notification weekly ranking', () => {
  it('ranks kinds by last 7 days with prior movement', () => {
    const summary = summarizeNwr({
      notifications: [
        { id: 'n1', type: 'comment', actorId: 'a', read: false, createdAt: daysAgo(1) },
        { id: 'n2', type: 'mention', actorId: 'b', read: true, createdAt: daysAgo(2) },
        { id: 'n3', type: 'like', actorId: 'a', read: true, createdAt: daysAgo(3) },
        { id: 'n4', type: 'like', actorId: 'c', read: true, createdAt: daysAgo(9) },
        { id: 'n5', type: 'like', actorId: 'd', read: true, createdAt: daysAgo(10) },
      ],
      now: NOW,
    });
    expect(summary.total7d).toBe(3);
    expect(summary.prior7d).toBe(2);
    expect(summary.unread7d).toBe(1);
    expect(summary.rows[0].kind).toBe('comment');
    expect(summary.rows[0].count7d).toBe(2);
    expect(summary.rows[0].actors7d).toBe(2);
    expect(summary.rows[0].movement).toBe('new');
    expect(summary.rows[1].kind).toBe('like');
    expect(summary.rows[1].priorRank).toBe(1);
  });
});

describe('batch88 admin metrics', () => {
  it('aggregates counts and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch88AdminMetrics({
      notifications: [
        { id: 'n1', userId: 'me', actorId: 'a', type: 'like', readAt: null, createdAt: daysAgo(1) },
        { id: 'n2', userId: 'you', actorId: 'b', type: 'comment', readAt: daysAgo(1), createdAt: daysAgo(2) },
        { id: 'n3', userId: 'me', actorId: 'a', type: 'like', readAt: daysAgo(9), createdAt: daysAgo(10) },
      ],
      groups: [
        { id: 'g1', name: 'Readers', topic: 'Books', status: 'active' },
      ],
      groupTopicKnown: true,
      meetups: [
        { id: 'm1', communityId: 'g1', startsAt: daysAhead(3), location: '서울 연남' },
        { id: 'm2', communityId: 'g1', startsAt: daysAhead(40), location: '서울 연남' },
      ],
      reviews: [
        { id: 'r1', userId: 'a', rating: 5, createdAt: daysAgo(2) },
        { id: 'r2', userId: 'b', rating: 4, createdAt: daysAgo(40) },
      ],
      profiles: [
        { id: 'a', interests: ['Books'], visibility: 'public' },
        { id: 'b', interests: ['Books'], visibility: 'private' },
      ],
      profileInterestsKnown: true,
      boardPosts: [
        { id: 'p1', communityId: 'g1', userId: 'a', createdAt: daysAgo(1), kind: 'post', category: 'review' },
        { id: 'p2', communityId: 'g1', userId: 'b', createdAt: daysAgo(40), kind: 'post', category: 'review' },
        { id: 'p3', communityId: 'g1', userId: 'c', createdAt: daysAgo(1), kind: 'announcement', category: 'general' },
      ],
      boardCategoryKnown: true,
      boardKindKnown: true,
      cheers: [
        { id: 'h1', checkinId: 'c1', userId: 'b', createdAt: daysAgo(1) },
        { id: 'h2', checkinId: 'c1', userId: 'c', createdAt: daysAgo(20) },
      ],
      checkins: [{ id: 'c1', userId: 'a' }],
      now: NOW,
    });
    expect(metrics.hnNotifications7d).toBe(2);
    expect(metrics.hnPrior7d).toBe(1);
    expect(metrics.hnMembers7d).toBe(2);
    expect(metrics.nwrKinds7d).toBe(2);
    expect(metrics.nwrUnread7d).toBe(1);
    expect(metrics.nwrActors7d).toBe(2);
    expect(metrics.gtrtNext28d).toBe(1);
    expect(metrics.gtrtFollowing28d).toBe(1);
    expect(metrics.gtrtPairs56d).toBe(1);
    expect(metrics.rirtReviews28d).toBe(1);
    expect(metrics.rirtPrior28d).toBe(1);
    expect(metrics.rirtKinds28d).toBe(1);
    expect(metrics.bcrtPosts28d).toBe(1);
    expect(metrics.bcrtPrior28d).toBe(1);
    expect(metrics.bcrtGroups28d).toBe(1);
    expect(metrics.crrtCheers14d).toBe(1);
    expect(metrics.crrtPrior14d).toBe(1);
    expect(metrics.crrtMembers14d).toBe(1);

    const unavailable = summarizeBatch88AdminMetrics({
      notifications: null,
      groups: null,
      groupTopicKnown: false,
      meetups: null,
      reviews: null,
      profiles: null,
      profileInterestsKnown: false,
      boardPosts: null,
      boardCategoryKnown: false,
      boardKindKnown: false,
      cheers: null,
      checkins: null,
      now: NOW,
    });
    expect(Object.values(unavailable).every((v) => v === null))
      .toBe(true);
  });

  it('keeps kinds null when interests column is unknown', () => {
    const metrics = summarizeBatch88AdminMetrics({
      notifications: null,
      groups: null,
      groupTopicKnown: false,
      meetups: null,
      reviews: [
        { id: 'r1', userId: 'a', rating: 5, createdAt: daysAgo(2) },
      ],
      profiles: [{ id: 'a', interests: [] }],
      profileInterestsKnown: false,
      boardPosts: null,
      boardCategoryKnown: false,
      boardKindKnown: false,
      cheers: null,
      checkins: null,
      now: NOW,
    });
    expect(metrics.rirtReviews28d).toBe(1);
    expect(metrics.rirtKinds28d).toBeNull();
  });
});
