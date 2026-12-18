import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeBatch90AdminMetrics, summarizeCtrt, summarizeFwt,
  summarizeHm, summarizePifs,
} from './batch90Tools';

/**
 * Batch unit 90: launch checklist + admin launch panel
 * refreshed to PR #173, home my messages this week,
 * explore challenge topic-region rank trend, participant
 * interest follow summary, my follower weekly trend.
 * No migration.
 */

const NOW = new Date('2026-12-16T12:00:00Z');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();

describe('batch90 launch refresh', () => {
  it('launch panel copy points at PR #173 with matching keys', () => {
    expect(en.batch21Tools.body).toContain('PR #207');
    expect(ko.batch21Tools.body).toContain('PR #207');
    expect(Object.keys(en.batch90Tools).sort())
      .toEqual(Object.keys(ko.batch90Tools).sort());
  });
});

describe('batch90 home messages this week', () => {
  it('counts last-message activity 7d vs prior, unread and today', () => {
    const summary = summarizeHm({
      now: NOW,
      conversations: [
        { id: 'c1', kind: 'direct', title: 'A', lastMessageAt: daysAgo(0.2), lastMessageMine: false, unreadCount: 3 },
        { id: 'c2', kind: 'community', title: 'G', lastMessageAt: daysAgo(3), lastMessageMine: true, unreadCount: 0 },
        { id: 'c3', kind: 'direct', title: 'B', lastMessageAt: daysAgo(10), lastMessageMine: false, unreadCount: 1 },
        { id: 'c4', kind: 'direct', title: 'C', lastMessageAt: daysAgo(30), lastMessageMine: false, unreadCount: 0 },
        { id: 'c1', kind: 'direct', title: 'A', lastMessageAt: daysAgo(0.2), lastMessageMine: false, unreadCount: 3 },
        { id: 'c5', kind: 'direct', title: 'D', lastMessageAt: null, lastMessageMine: false, unreadCount: 0 },
      ],
    });
    expect(summary.active7d).toBe(2);
    expect(summary.prior7d).toBe(1);
    expect(summary.direct7d).toBe(1);
    expect(summary.group7d).toBe(1);
    expect(summary.unread).toBe(4);
    expect(summary.mineLast7d).toBe(1);
    expect(summary.rows[0].conversationId).toBe('c1');
    expect(summary.quiet).toBe(false);
  });
});

describe('batch90 challenge topic region rank trend', () => {
  it('ranks pairs by 14d check-ins, unknown and rejected excluded', () => {
    const summary = summarizeCtrt({
      now: NOW,
      challenges: [
        { id: 'ch1', title: 'Run', topic: 'Running' },
        { id: 'ch2', title: 'Read', topic: 'books' },
        { id: 'ch3', title: 'Seed', topic: 'running', seed: true },
      ],
      cities: { u1: '서울', u2: '서울', u3: '부산', u4: '' },
      myCity: '서울',
      checkins: [
        { challengeId: 'ch1', userId: 'u1', createdAt: daysAgo(1) },
        { challengeId: 'ch1', userId: 'u2', createdAt: daysAgo(2) },
        { challengeId: 'ch1', userId: 'u1', createdAt: daysAgo(3) },
        { challengeId: 'ch2', userId: 'u3', createdAt: daysAgo(2) },
        { challengeId: 'ch2', userId: 'u3', createdAt: daysAgo(20) },
        { challengeId: 'ch2', userId: 'u3', createdAt: daysAgo(21) },
        { challengeId: 'ch1', userId: 'u4', createdAt: daysAgo(1) },
        { challengeId: 'ch1', userId: 'u1', createdAt: daysAgo(1), reviewStatus: 'rejected' },
        { challengeId: 'ch3', userId: 'u1', createdAt: daysAgo(1) },
      ],
    });
    expect(summary.checkins14d).toBe(4);
    expect(summary.prior14d).toBe(2);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0].topic).toBe('running');
    expect(summary.rows[0].checkins).toBe(3);
    expect(summary.rows[0].members).toBe(2);
    expect(summary.rows[0].mine).toBe(true);
    expect(summary.rows[0].movement).toBe('new');
    expect(summary.rows[1].movement).toBe('down');
  });
});

describe('batch90 participant interest follow', () => {
  it('groups by declared interest with my connection tiers', () => {
    const summary = summarizePifs({
      participants: [
        { userId: 'me', checkinCount: 5, completed: false, mine: true },
        { userId: 'u1', checkinCount: 4, completed: true, mine: false },
        { userId: 'u2', checkinCount: 2, completed: false, mine: false },
        { userId: 'u3', checkinCount: 1, completed: false, mine: false },
        { userId: 'u4', checkinCount: 1, completed: false, mine: false },
      ],
      interests: {
        me: ['running'], u1: ['Running', 'books'],
        u2: ['running'], u3: [], u4: ['books'],
      },
      myUserId: 'me',
      myInterests: ['running'],
      links: [
        { followerId: 'me', followedId: 'u1', status: 'active' },
        { followerId: 'u1', followedId: 'me', status: 'active' },
        { followerId: 'u2', followedId: 'me', status: 'active' },
        { followerId: 'me', followedId: 'u4', status: 'pending' },
      ],
    });
    expect(summary.participants).toBe(4);
    expect(summary.connected).toBe(2);
    expect(summary.mutual).toBe(1);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0].interest.toLowerCase()).toBe('running');
    expect(summary.rows[0].participants).toBe(2);
    expect(summary.rows[0].connected).toBe(2);
    expect(summary.rows[0].checkins).toBe(6);
    expect(summary.rows[0].mine).toBe(true);
    const books = summary.rows.find(
      (row) => row.interest.toLowerCase() === 'books');
    expect(books?.connected).toBe(1);
    expect(books?.completed).toBe(1);
  });

  it('hides when links are unreadable', () => {
    const summary = summarizePifs({
      participants: [
        { userId: 'u1', checkinCount: 1, completed: false, mine: false },
      ],
      interests: { u1: ['running'] },
      myUserId: 'me',
      myInterests: [],
      links: null,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('batch90 follower weekly trend', () => {
  it('buckets new followers by week, pending apart, mutual counted', () => {
    const summary = summarizeFwt({
      now: NOW,
      followers: [
        { followerId: 'a', status: 'active', createdAt: daysAgo(1) },
        { followerId: 'b', status: 'active', createdAt: daysAgo(3) },
        { followerId: 'c', status: 'active', createdAt: daysAgo(10) },
        { followerId: 'd', status: 'active', createdAt: daysAgo(40) },
        { followerId: 'e', status: 'active', createdAt: daysAgo(90) },
        { followerId: 'f', status: 'pending', createdAt: daysAgo(1) },
        { followerId: 'a', status: 'active', createdAt: daysAgo(1) },
      ],
      followingIds: ['a', 'c'],
    });
    expect(summary.new28d).toBe(3);
    expect(summary.prior28d).toBe(1);
    expect(summary.total).toBe(5);
    expect(summary.pending).toBe(1);
    expect(summary.mutual28d).toBe(2);
    expect(summary.weeks[3].followers).toBe(2);
    expect(summary.weeks[2].followers).toBe(1);
    expect(summary.busiest).toBe('w0');
  });

  it('is quiet when follower rows are unreadable', () => {
    expect(summarizeFwt({
      followers: null, followingIds: null, now: NOW,
    }).quiet).toBe(true);
  });
});

describe('batch90 admin metrics', () => {
  it('aggregates counts only and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch90AdminMetrics({
      now: NOW,
      messages: [
        { conversationId: 'c1', senderId: 'u1', createdAt: daysAgo(1) },
        { conversationId: 'c1', senderId: 'u2', createdAt: daysAgo(2) },
        { conversationId: 'c2', senderId: 'u1', createdAt: daysAgo(10) },
      ],
      challenges: [{ id: 'ch1', title: 'Run', topic: 'running' }],
      challengeTopicKnown: true,
      checkins: [
        { challengeId: 'ch1', userId: 'u1', createdAt: daysAgo(1) },
        { challengeId: 'ch1', userId: 'u2', createdAt: daysAgo(20) },
      ],
      profiles: [
        { id: 'u1', interests: ['running'], city: '서울', visibility: 'public' },
        { id: 'u2', interests: ['books'], city: '서울', visibility: 'private' },
      ],
      profileInterestsKnown: true,
      profileCityKnown: true,
      participants: [
        { challengeId: 'ch1', userId: 'u1' },
        { challengeId: 'ch1', userId: 'u2' },
      ],
      follows: [
        { followerId: 'u1', followedId: 'u2', status: 'active', createdAt: daysAgo(1) },
        { followerId: 'u3', followedId: 'u1', status: 'active', createdAt: daysAgo(40) },
        { followerId: 'u4', followedId: 'u1', status: 'pending', createdAt: daysAgo(1) },
      ],
    });
    expect(metrics.hmConversations7d).toBe(1);
    expect(metrics.hmPrior7d).toBe(1);
    expect(metrics.hmMembers7d).toBe(2);
    expect(metrics.ctrtCheckins14d).toBe(1);
    expect(metrics.ctrtPrior14d).toBe(0);
    expect(metrics.ctrtPairs28d).toBe(1);
    expect(metrics.pifsParticipants).toBe(2);
    expect(metrics.pifsKinds).toBe(1);
    expect(metrics.pifsPairs).toBe(1);
    expect(metrics.fwtNew28d).toBe(1);
    expect(metrics.fwtPrior28d).toBe(1);
    expect(metrics.fwtMembers28d).toBe(1);

    const unavailable = summarizeBatch90AdminMetrics({
      now: NOW,
      messages: null,
      challenges: null,
      challengeTopicKnown: false,
      checkins: null,
      profiles: null,
      profileInterestsKnown: false,
      profileCityKnown: false,
      participants: null,
      follows: null,
    });
    expect(Object.values(unavailable).every((v) => v === null))
      .toBe(true);
  });
});
