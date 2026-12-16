import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeBatch82AdminMetrics, summarizeBoardCategoryRank,
  summarizeGroupTopicRegionRank, summarizeHomeGroupMonth,
  summarizeMyMessageMonth, summarizeParticipantRegionRankTrend,
  summarizeReviewFollowSummary,
} from './batch82Tools';

/**
 * Batch unit 82: home my groups this month, group topic x
 * region ranking, review follow summary, board category
 * ranking, participant region rank trend, my message month.
 * No migration.
 */

const NOW = new Date(2026, 11, 16, 12, 0, 0);
const day = (offset: number) =>
  new Date(NOW.getTime() + offset * 86_400_000).toISOString();
const at = (year: number, month: number, date: number) =>
  new Date(year, month, date, 12, 0, 0).toISOString();

describe('batch82 i18n', () => {
  it('EN/KO batch82 keys match', () => {
    expect(Object.keys(en.batch82Tools).sort())
      .toEqual(Object.keys(ko.batch82Tools).sort());
  });
});

describe('batch82 home my groups this month', () => {
  it('counts calendar month vs last, excludes sample/seed/archived/non-member', () => {
    const group = {
      topic: 'running', member: true, sample: false,
    };
    const meetup = {
      title: 'Run', goingCount: 3, rsvpedByMe: false,
      mine: false, sample: false,
    };
    const summary = summarizeHomeGroupMonth({
      now: NOW,
      groups: [
        { ...group, id: 'g1', name: 'A' },
        { ...group, id: 'g2', name: 'B' },
        { ...group, id: 'g3', name: 'C', seed: true },
        { ...group, id: 'g4', name: 'D', status: 'archived' },
        { ...group, id: 'g5', name: 'E', member: false },
      ],
      meetups: [
        { ...meetup, id: 'm1', communityId: 'g1',
          startsAt: at(2026, 11, 20), rsvpedByMe: true },
        { ...meetup, id: 'm2', communityId: 'g1',
          startsAt: at(2026, 11, 5), goingCount: 2 },
        { ...meetup, id: 'm3', communityId: 'g1',
          startsAt: at(2026, 10, 20) },
        { ...meetup, id: 'm4', communityId: 'g2',
          startsAt: at(2026, 10, 10) },
        { ...meetup, id: 'm5', communityId: 'g3',
          startsAt: at(2026, 11, 20) },
        { ...meetup, id: 'm6', communityId: 'g1',
          startsAt: at(2026, 11, 22), sample: true },
      ],
    });
    expect(summary.myGroups).toBe(2);
    expect(summary.activeGroups).toBe(1);
    expect(summary.quietGroups).toBe(1);
    expect(summary.meetupsMonth).toBe(2);
    expect(summary.meetupsPrior).toBe(2);
    expect(summary.goingMonth).toBe(5);
    expect(summary.myGoingMonth).toBe(1);
    expect(summary.upcomingMonth).toBe(1);
    expect(summary.heldMonth).toBe(1);
    expect(summary.rows[0].communityId).toBe('g1');
    expect(summary.rows[0].nextMeetupId).toBe('m1');
  });
});

describe('batch82 group topic x region ranking', () => {
  it('places by next located meetup, unplaced stays honest', () => {
    const group = {
      topic: 'running', joinPolicy: 'open', member: false,
      sample: false,
    };
    const meetup = { goingCount: 2, sample: false };
    const summary = summarizeGroupTopicRegionRank({
      now: NOW,
      groups: [
        { ...group, id: 'g1', name: 'A', member: true },
        { ...group, id: 'g2', name: 'B' },
        { ...group, id: 'g3', name: 'C', topic: 'food' },
        { ...group, id: 'g4', name: 'D', seed: true },
      ],
      meetups: [
        { ...meetup, id: 'm1', communityId: 'g1',
          startsAt: day(2), location: '서울 한강' },
        { ...meetup, id: 'm2', communityId: 'g1',
          startsAt: day(5), location: '서울 잠실' },
        { ...meetup, id: 'm3', communityId: 'g1',
          startsAt: day(6), location: '부산 해운대' },
        { ...meetup, id: 'm4', communityId: 'g2',
          startsAt: day(3), location: 'Seoul park' },
        { ...meetup, id: 'm5', communityId: 'g3',
          startsAt: day(1), location: null },
        { ...meetup, id: 'm6', communityId: 'g4',
          startsAt: day(1), location: '서울' },
        { ...meetup, id: 'm7', communityId: 'g3',
          startsAt: day(-1), location: '부산' },
      ],
    });
    expect(summary.placed).toBe(2);
    expect(summary.unplaced).toBe(1);
    expect(summary.pairs).toBe(1);
    expect(summary.meetups).toBe(3);
    expect(summary.rows[0]).toMatchObject({
      rank: 1, topic: 'running', region: '서울', groups: 2,
      meetups: 3, going: 6, openJoin: 2, myGroups: 1,
      sharePercent: 100, topGroupId: 'g1',
    });
  });
});

describe('batch82 review follow summary', () => {
  it('splits relations and averages, excludes my review', () => {
    const review = {
      displayName: 'A', username: 'a', createdAt: day(-1),
      mine: false,
    };
    const summary = summarizeReviewFollowSummary({
      myUserId: 'me',
      followingIds: ['u1', 'u2'],
      followerIds: ['u1', 'u3'],
      reviews: [
        { ...review, id: 'r1', userId: 'u1', rating: 5 },
        { ...review, id: 'r2', userId: 'u1', rating: 3 },
        { ...review, id: 'r3', userId: 'u2', rating: 4 },
        { ...review, id: 'r4', userId: 'u3', rating: 2 },
        { ...review, id: 'r5', userId: 'u4', rating: 1 },
        { ...review, id: 'r6', userId: 'me', rating: 5, mine: true },
        { ...review, id: 'r7', userId: 'u5', rating: 9 },
      ],
    });
    expect(summary.reviews).toBe(5);
    expect(summary.authors).toBe(4);
    expect(summary.mutual).toBe(1);
    expect(summary.following).toBe(1);
    expect(summary.followers).toBe(1);
    expect(summary.unconnected).toBe(1);
    expect(summary.connectedSharePercent).toBe(75);
    expect(summary.connectedAverage).toBe(3.5);
    expect(summary.unconnectedAverage).toBe(1);
    expect(summary.myReview).toBe(true);
    expect(summary.rows[0]).toMatchObject({
      userId: 'u1', relation: 'mutual', reviews: 2, average: 4,
    });
  });
});

describe('batch82 board category ranking', () => {
  it('ranks last 30 days with ties, announcements separate', () => {
    const post = {
      kind: 'post', photoUrl: null, mine: false,
    };
    const summary = summarizeBoardCategoryRank({
      now: NOW,
      posts: [
        { ...post, id: 'p1', userId: 'u1', category: 'question',
          createdAt: day(-1), mine: true },
        { ...post, id: 'p2', userId: 'u2', category: 'question',
          createdAt: day(-2), photoUrl: 'x' },
        { ...post, id: 'p3', userId: 'u1', category: 'photo',
          createdAt: day(-1), photoUrl: 'y' },
        { ...post, id: 'p4', userId: 'u3', category: 'photo',
          createdAt: day(-3), photoUrl: 'z' },
        { ...post, id: 'p5', userId: 'u1', category: 'general',
          createdAt: day(-40) },
        { ...post, id: 'p6', userId: 'u1', category: 'general',
          kind: 'announcement', createdAt: day(-1) },
        { ...post, id: 'p7', userId: 'u1', category: 'general',
          createdAt: day(-90) },
      ],
    });
    expect(summary.posts30d).toBe(4);
    expect(summary.postsPrior30d).toBe(1);
    expect(summary.authors30d).toBe(3);
    expect(summary.kinds30d).toBe(2);
    expect(summary.announcements30d).toBe(1);
    expect(summary.rows.map((row) => row.rank)).toEqual([1, 1]);
    const question = summary.rows.find(
      (row) => row.category === 'question')!;
    const photo = summary.rows.find(
      (row) => row.category === 'photo')!;
    expect(question.myPosts30d).toBe(1);
    expect(photo.photo30d).toBe(2);
  });
});

describe('batch82 participant region rank trend', () => {
  it('ranks 28d check-ins with prior rank movement, rejected/unknown handled', () => {
    const participant = {
      progress: 50, completed: false, mine: false,
    };
    const checkin = { reviewStatus: 'approved' };
    const summary = summarizeParticipantRegionRankTrend({
      now: NOW,
      participants: [
        { ...participant, userId: 'u1', mine: true },
        { ...participant, userId: 'u2' },
        { ...participant, userId: 'u3', completed: true },
        { ...participant, userId: 'u4' },
      ],
      cities: { u1: '서울', u2: '서울', u3: '부산' },
      myCity: '서울',
      checkins: [
        { ...checkin, id: 'c1', userId: 'u1', createdAt: day(-1) },
        { ...checkin, id: 'c2', userId: 'u2', createdAt: day(-2) },
        { ...checkin, id: 'c3', userId: 'u1', createdAt: day(-3) },
        { ...checkin, id: 'c4', userId: 'u3', createdAt: day(-1) },
        { ...checkin, id: 'c5', userId: 'u3', createdAt: day(-40) },
        { ...checkin, id: 'c6', userId: 'u3', createdAt: day(-41) },
        { ...checkin, id: 'c7', userId: 'u1', createdAt: day(-42) },
        { ...checkin, id: 'c8', userId: 'u4', createdAt: day(-1) },
        { ...checkin, id: 'c9', userId: 'u1', createdAt: day(-1),
          reviewStatus: 'rejected' },
      ],
    });
    expect(summary.checkins28d).toBe(4);
    expect(summary.checkinsPrior28d).toBe(3);
    expect(summary.kinds).toBe(2);
    expect(summary.unknown28d).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      rank: 1, priorRank: 2, movement: 1, city: '서울',
      participants: 2, active28d: 2, checkins28d: 3, mine: true,
    });
    expect(summary.rows[1]).toMatchObject({
      rank: 2, priorRank: 1, movement: -1, city: '부산',
      completed: 1,
    });
  });
});

describe('batch82 my message month', () => {
  it('buckets by last message calendar month', () => {
    const conv = {
      kind: 'direct', title: 'A', lastMessageMine: false,
      unreadCount: 0,
    };
    const summary = summarizeMyMessageMonth({
      now: NOW,
      conversations: [
        { ...conv, id: 'c1', lastMessageAt: at(2026, 11, 16),
          unreadCount: 2 },
        { ...conv, id: 'c2', kind: 'community', title: 'G',
          lastMessageAt: at(2026, 11, 10), lastMessageMine: true },
        { ...conv, id: 'c3', lastMessageAt: at(2026, 10, 20) },
        { ...conv, id: 'c4', lastMessageAt: at(2026, 9, 20),
          unreadCount: 1 },
        { ...conv, id: 'c5', lastMessageAt: null },
      ],
    });
    expect(summary.activeMonth).toBe(2);
    expect(summary.activePrior).toBe(1);
    expect(summary.directMonth).toBe(1);
    expect(summary.groupMonth).toBe(1);
    expect(summary.unread).toBe(3);
    expect(summary.unreadConversations).toBe(2);
    expect(summary.today).toBe(1);
    expect(summary.mineLastMonth).toBe(1);
    expect(summary.activeDaysMonth).toBe(2);
    expect(summary.rows[0].conversationId).toBe('c1');
  });
});

describe('batch82 admin metrics', () => {
  it('counts supply and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch82AdminMetrics({
      now: NOW,
      groups: [
        { id: 'g1', topic: 'running', status: 'active', seed: false },
        { id: 'g2', topic: 'food', status: 'active', seed: true },
      ],
      groupTopicKnown: true,
      events: [
        { id: 'e1', communityId: 'g1', startsAt: at(2026, 11, 20),
          location: '서울 한강', seed: false },
        { id: 'e2', communityId: 'g2', startsAt: at(2026, 11, 20),
          location: '서울', seed: false },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going' },
        { eventId: 'e1', userId: 'u2', status: 'waitlisted' },
      ],
      reviews: [
        { id: 'r1', userId: 'u1', createdAt: day(-1) },
        { id: 'r2', userId: 'u2', createdAt: day(-2) },
        { id: 'r3', userId: 'u3', createdAt: day(-100) },
      ],
      follows: [
        { followerId: 'u1', followedId: 'u2', status: 'active' },
        { followerId: 'u1', followedId: 'u3', status: 'active' },
        { followerId: 'u2', followedId: 'u1', status: 'pending' },
      ],
      boardPosts: [
        { id: 'p1', communityId: 'g1', userId: 'u1', kind: 'post',
          category: 'question', createdAt: day(-1) },
        { id: 'p2', communityId: 'g1', userId: 'u1',
          kind: 'announcement', category: 'general',
          createdAt: day(-1) },
      ],
      boardCategoryKnown: true,
      participants: [
        { challengeId: 'ch1', userId: 'u1' },
        { challengeId: 'ch1', userId: 'u2' },
      ],
      profiles: [
        { id: 'u1', city: '서울', visibility: 'public' },
        { id: 'u2', city: '부산', visibility: 'private' },
      ],
      profileCityKnown: true,
      checkins: [
        { id: 'c1', userId: 'u1', createdAt: day(-1),
          reviewStatus: 'approved' },
        { id: 'c2', userId: 'u2', createdAt: day(-1),
          reviewStatus: 'approved' },
        { id: 'c3', userId: 'u1', createdAt: day(-40),
          reviewStatus: 'approved' },
      ],
      messages: [
        { id: 'm1', conversationId: 'cv1', senderId: 'u1',
          createdAt: at(2026, 11, 10) },
        { id: 'm2', conversationId: 'cv1', senderId: 'u2',
          createdAt: at(2026, 11, 11) },
        { id: 'm3', conversationId: 'cv2', senderId: 'u1',
          createdAt: at(2026, 10, 11) },
      ],
    });
    expect(metrics.homeGroupMonthMeetups).toBe(1);
    expect(metrics.homeGroupMonthGroups).toBe(1);
    expect(metrics.homeGroupMonthGoing).toBe(1);
    expect(metrics.groupTopicRegionPairs).toBe(1);
    expect(metrics.groupTopicRegionGroups).toBe(1);
    expect(metrics.groupTopicRegionMeetups).toBe(1);
    expect(metrics.reviewFollowReviews90d).toBe(2);
    expect(metrics.reviewFollowAuthors90d).toBe(2);
    expect(metrics.reviewFollowPairs90d).toBe(1);
    expect(metrics.boardCategoryRankPosts30d).toBe(1);
    expect(metrics.boardCategoryRankAuthors30d).toBe(1);
    expect(metrics.boardCategoryRankGroups30d).toBe(1);
    expect(metrics.participantRegionRankTrendCheckins28d).toBe(1);
    expect(metrics.participantRegionRankTrendPrior28d).toBe(1);
    expect(metrics.participantRegionRankTrendKinds28d).toBe(1);
    expect(metrics.messageMonthMessages).toBe(2);
    expect(metrics.messageMonthConversations).toBe(1);
    expect(metrics.messageMonthSenders).toBe(2);

    const unavailable = summarizeBatch82AdminMetrics({
      now: NOW,
      groups: null, groupTopicKnown: false,
      events: null, rsvps: null, reviews: null, follows: null,
      boardPosts: null, boardCategoryKnown: false,
      participants: null, profiles: null, profileCityKnown: false,
      checkins: null, messages: null,
    });
    expect(Object.values(unavailable).every((v) => v === null))
      .toBe(true);
  });
});
