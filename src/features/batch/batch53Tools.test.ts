import { describe, expect, it } from 'vitest';
import {
  announcementKind, parsePrepChecks, rankSearchTopics,
  sortUnreadOldestFirst, summarizeAnnouncementCollection,
  summarizeBatch53AdminMetrics, summarizeMeetupPrep,
  summarizeNewPosts, summarizeParticipantCheers,
  summarizeUnreadCleanup, togglePrepCheck,
} from './batch53Tools';

const NOW = new Date(2026, 11, 16, 12, 0, 0);
const hoursAgo = (hours: number) =>
  new Date(NOW.getTime() - hours * 3_600_000).toISOString();
const daysAgo = (days: number) => hoursAgo(days * 24);
const inDays = (days: number) =>
  new Date(NOW.getTime() + days * 86_400_000).toISOString();

describe('batch53 new posts', () => {
  const post = (over: Record<string, unknown>) => ({
    id: 'p1', authorId: 'a', displayName: 'A', username: 'a',
    body: 'hello\nmore', createdAt: hoursAgo(2), topics: ['Books'],
    photoCount: 0, mine: false, ...over,
  });

  it('first visit only sets a baseline', () => {
    const summary = summarizeNewPosts({
      posts: [post({})], lastVisitAt: null,
      myInterests: ['Books'], now: NOW,
    });
    expect(summary.firstVisit).toBe(true);
    expect(summary.newCount).toBe(0);
  });

  it('counts fresh posts, excludes mine/sample/scheduled/old', () => {
    const summary = summarizeNewPosts({
      posts: [
        post({ id: '1' }),
        post({ id: '2', authorId: 'b', topics: ['Running'], photoCount: 2 }),
        post({ id: '3', mine: true }),
        post({ id: '4', sample: true }),
        post({ id: '5', scheduledAt: inDays(1) }),
        post({ id: '6', createdAt: daysAgo(2) }),
      ],
      lastVisitAt: daysAgo(1), myInterests: ['Books'], now: NOW,
    });
    expect(summary.newCount).toBe(2);
    expect(summary.authorCount).toBe(2);
    expect(summary.interestCount).toBe(1);
    expect(summary.photoCount).toBe(1);
    expect(summary.latest[0].snippet).toBe('hello');
    expect(summary.capped).toBe(false);
  });

  it('caps the window at 14 days', () => {
    const summary = summarizeNewPosts({
      posts: [post({ createdAt: daysAgo(20) })],
      lastVisitAt: daysAgo(30), myInterests: [], now: NOW,
    });
    expect(summary.capped).toBe(true);
    expect(summary.newCount).toBe(0);
    expect(summary.quiet).toBe(true);
  });
});

describe('batch53 search topics', () => {
  it('ranks by soon meetups, challenges, groups; excludes seed/sample/past', () => {
    const rows = rankSearchTopics({
      meetups: [
        { topic: 'Books', startsAt: inDays(2) },
        { topic: 'Books', startsAt: inDays(20) },
        { topic: 'Running', startsAt: inDays(3) },
        { topic: 'Running', startsAt: daysAgo(1) },
        { topic: 'Cooking', startsAt: inDays(1), seed: true },
      ],
      groups: [{ topic: 'Running' }, { topic: 'Books', sample: true }],
      challenges: [
        { topic: 'Running', phase: 'active' },
        { topic: 'Books', phase: 'ended' },
      ],
      popularOrder: ['Books', 'Running'],
      now: NOW,
    });
    expect(rows.map((row) => row.topic)).toEqual(['Running', 'Books']);
    expect(rows[0].meetupsSoon7d).toBe(1);
    expect(rows[0].challengesActive).toBe(1);
    expect(rows[1].popularRank).toBe(1);
    expect(rows[1].groups).toBe(0);
  });
});

describe('batch53 meetup prep', () => {
  it('summarizes facts and manual checks', () => {
    const prep = summarizeMeetupPrep({
      startsAt: new Date(NOW.getTime() + 10 * 3_600_000).toISOString(),
      location: 'Seoul', capacity: 10, goingCount: 7,
      waitlistCount: 2, priceKrw: 0, rsvpedByMe: true, mine: false,
      checked: ['route', 'weather'], now: NOW,
    });
    expect(prep.hoursUntil).toBe(10);
    expect(prep.startsSoon24h).toBe(true);
    expect(prep.seatsLeft).toBe(3);
    expect(prep.percent).toBe(50);
    expect(prep.ready).toBe(false);
  });

  it('device checks parse, toggle, and drop unknown ids', () => {
    expect(parsePrepChecks('{"m1":["route","bogus","route"]}'))
      .toEqual({ m1: ['route'] });
    expect(parsePrepChecks('nope')).toEqual({});
    const next = togglePrepCheck({ m1: ['route'] }, 'm1', 'route');
    expect(next).toEqual({});
    expect(togglePrepCheck({}, 'm1', 'calendar'))
      .toEqual({ m1: ['calendar'] });
  });
});

describe('batch53 announcement collection', () => {
  it('counts pinned/unread/recent and marker kinds', () => {
    const summary = summarizeAnnouncementCollection({
      announcements: [
        { id: '1', userId: 'a', body: 'rules #MOARules', createdAt: daysAgo(2), pinnedAt: daysAgo(2), photoUrl: null },
        { id: '2', userId: 'b', body: 'bring water #MOASupplies', createdAt: daysAgo(5), pinnedAt: null, photoUrl: 'x' },
        { id: '3', userId: 'a', body: 'plain', createdAt: daysAgo(60), pinnedAt: null, photoUrl: null },
      ],
      unreadIds: ['2', '3'],
      now: NOW,
    });
    expect(summary.total).toBe(3);
    expect(summary.pinned).toBe(1);
    expect(summary.unread).toBe(2);
    expect(summary.recent30d).toBe(2);
    expect(summary.authors).toBe(2);
    expect(summary.byKind.rules).toBe(1);
    expect(summary.byKind.supplies).toBe(1);
    expect(summary.byKind.other).toBe(1);
    expect(summary.oldestUnreadAt).toBe(daysAgo(60));
    expect(announcementKind('#MOAWelcome hi')).toBe('welcome');
  });
});

describe('batch53 participant cheers', () => {
  it('finds uncheered participants and coverage, skips rejected', () => {
    const summary = summarizeParticipantCheers({
      checkins: [
        { id: 'c1', userId: 'a', displayName: 'A', mine: false, reviewStatus: 'approved' },
        { id: 'c2', userId: 'b', displayName: 'B', mine: false, reviewStatus: 'approved' },
        { id: 'c3', userId: 'me', displayName: 'Me', mine: true, reviewStatus: 'approved' },
        { id: 'c4', userId: 'b', displayName: 'B', mine: false, reviewStatus: 'rejected' },
      ],
      cheers: {
        c1: [{ userId: 'me', displayName: 'Me', mine: true }],
        c3: [{ userId: 'a', displayName: 'A', mine: false }],
      },
    });
    expect(summary.participants).toBe(3);
    expect(summary.totalCheers).toBe(2);
    expect(summary.coveredParticipants).toBe(2);
    expect(summary.coveragePercent).toBe(67);
    expect(summary.myCheersGiven).toBe(1);
    expect(summary.needsCheer.map((row) => row.userId)).toEqual(['b']);
    expect(summary.topGiver?.count).toBe(1);
  });
});

describe('batch53 unread cleanup', () => {
  const conversations = [
    { id: '1', kind: 'direct', title: 'A', unreadCount: 3, lastMessageAt: hoursAgo(2) },
    { id: '2', kind: 'community', title: 'G', unreadCount: 10, lastMessageAt: daysAgo(10) },
    { id: '3', kind: 'direct', title: 'B', unreadCount: 1, lastMessageAt: daysAgo(3) },
    { id: '4', kind: 'direct', title: 'C', unreadCount: 0, lastMessageAt: hoursAgo(1) },
    { id: '5', kind: 'direct', title: 'D', unreadCount: 2, lastMessageAt: null },
  ];

  it('buckets unread by age and finds oldest/biggest', () => {
    const summary = summarizeUnreadCleanup({
      conversations, pinnedIds: ['2'], now: NOW,
    });
    expect(summary.unreadConversations).toBe(4);
    expect(summary.unreadMessages).toBe(16);
    expect(summary.directUnread).toBe(3);
    expect(summary.groupUnread).toBe(1);
    expect(summary.pinnedUnread).toBe(1);
    expect(summary.freshCount).toBe(1);
    expect(summary.weekCount).toBe(1);
    expect(summary.olderCount).toBe(1);
    expect(summary.unknownAgeCount).toBe(1);
    expect(summary.oldest?.id).toBe('2');
    expect(summary.oldest?.days).toBe(10);
    expect(summary.biggest?.id).toBe('2');
  });

  it('sorts oldest unread first, unknown age last', () => {
    const sorted = sortUnreadOldestFirst(
      conversations.filter((row) => row.unreadCount > 0));
    expect(sorted.map((row) => row.id)).toEqual(['2', '3', '1', '5']);
  });
});

describe('batch53 admin metrics', () => {
  it('aggregates counts and keeps unavailable inputs null', () => {
    const metrics = summarizeBatch53AdminMetrics({
      posts: [
        { authorId: 'a', createdAt: hoursAgo(1), photoCount: 1 },
        { authorId: 'a', createdAt: hoursAgo(2), photoCount: 0 },
        { authorId: 'b', createdAt: daysAgo(3), photoCount: 0 },
      ],
      events: [
        { id: 'e1', startsAt: inDays(2), location: 'Seoul' },
        { id: 'e2', startsAt: inDays(3), location: null, seed: true },
      ],
      groups: [{}, { seed: true }],
      challenges: [
        { startsOn: '2026-12-01', endsOn: '2026-12-31' },
        { startsOn: '2026-11-01', endsOn: '2026-11-30' },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'a', status: 'going' },
        { eventId: 'e1', userId: 'b', status: 'waitlist' },
      ],
      announcements: [
        { communityId: 'g1', createdAt: daysAgo(1), pinnedAt: daysAgo(1) },
        { communityId: 'g1', createdAt: daysAgo(40), pinnedAt: null },
      ],
      cheers: [
        { userId: 'a', checkinId: 'c1', createdAt: daysAgo(1) },
        { userId: 'a', checkinId: 'c2', createdAt: daysAgo(2) },
      ],
      messages: [
        { senderId: 'a', conversationId: 'v1', createdAt: daysAgo(1) },
        { senderId: 'b', conversationId: 'v1', createdAt: daysAgo(1) },
      ],
      now: NOW,
    });
    expect(metrics.newPosts24h).toBe(2);
    expect(metrics.newPostAuthors24h).toBe(1);
    expect(metrics.newPhotoPosts24h).toBe(1);
    expect(metrics.searchMeetupsSoon7d).toBe(1);
    expect(metrics.searchGroupsReal).toBe(1);
    expect(metrics.searchChallengesActive).toBe(1);
    expect(metrics.prepGoingMembersSoon7d).toBe(1);
    expect(metrics.prepMeetupsWithLocationSoon7d).toBe(1);
    expect(metrics.announcementPosts30d).toBe(1);
    expect(metrics.announcementPinned).toBe(1);
    expect(metrics.participantCheerComments7d).toBe(2);
    expect(metrics.participantCheerCheckins7d).toBe(2);
    expect(metrics.cleanupMessages7d).toBe(2);
    expect(metrics.cleanupMessageConversations7d).toBe(1);

    const unavailable = summarizeBatch53AdminMetrics({
      posts: null, events: null, groups: null, challenges: null,
      rsvps: null, announcements: null, cheers: null, messages: null,
      now: NOW,
    });
    expect(Object.values(unavailable).every((value) => value === null))
      .toBe(true);
  });

  it('photo/pinned/sender joins unavailable read null, not 0', () => {
    const metrics = summarizeBatch53AdminMetrics({
      posts: [{ authorId: 'a', createdAt: hoursAgo(1), photoCount: null }],
      events: [], groups: [], challenges: [], rsvps: [],
      announcements: [
        { communityId: 'g1', createdAt: daysAgo(1), pinnedAt: undefined },
      ],
      cheers: [],
      messages: [{ senderId: null, conversationId: null, createdAt: daysAgo(1) }],
      now: NOW,
    });
    expect(metrics.newPhotoPosts24h).toBeNull();
    expect(metrics.announcementPinned).toBeNull();
    expect(metrics.cleanupMessageSenders7d).toBeNull();
    expect(metrics.cleanupMessageConversations7d).toBeNull();
    expect(metrics.cleanupMessages7d).toBe(1);
  });
});
