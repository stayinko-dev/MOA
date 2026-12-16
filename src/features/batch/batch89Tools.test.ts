import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeAifs, summarizeBatch89AdminMetrics, summarizeHcr,
  summarizeMifs, summarizeMtrt, summarizeMwt, summarizePrfs,
} from './batch89Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();
const daysAhead = (days: number) =>
  new Date(NOW.getTime() + days * 86_400_000).toISOString();

describe('batch89 i18n', () => {
  it('EN/KO batch89 keys match', () => {
    expect(Object.keys(en.batch89Tools).sort())
      .toEqual(Object.keys(ko.batch89Tools).sort());
    expect(ko.batch89Tools.hcrT).toBeTruthy();
  });
});

describe('batch89 hashtag comment ranking', () => {
  it('ranks tags by comments with prior rank, excluding sample/scheduled/markers', () => {
    const summary = summarizeHcr({
      posts: [
        { id: 'p1', authorId: 'a', body: 'hi #Books #MOAsecret', createdAt: daysAgo(2), commentCount: 10 },
        { id: 'p2', authorId: 'b', body: '#books again', createdAt: daysAgo(5), commentCount: 4 },
        { id: 'p3', authorId: 'c', body: '#Running', createdAt: daysAgo(3), commentCount: 9 },
        { id: 'p4', authorId: 'd', body: '#Running old', createdAt: daysAgo(20), commentCount: 20 },
        { id: 'p5', authorId: 'e', body: 'no tag', createdAt: daysAgo(1), commentCount: 3 },
        { id: 'p6', authorId: 'f', body: '#Books sample', createdAt: daysAgo(1), commentCount: 99, sample: true },
        { id: 'p7', authorId: 'g', body: '#Books later', createdAt: daysAgo(1), commentCount: 99, scheduledAt: daysAhead(1) },
      ],
      now: NOW,
    });
    expect(summary.comments14d).toBe(23);
    expect(summary.prior14d).toBe(20);
    expect(summary.untaggedPosts14d).toBe(1);
    expect(summary.rows[0].tag.toLowerCase()).toBe('books');
    expect(summary.rows[0].comments).toBe(14);
    expect(summary.rows[0].rank).toBe(1);
    expect(summary.rows[0].movement).toBe('new');
    expect(summary.rows[1].movement).toBe('down');
    expect(summary.kinds).toBe(2);
  });
});

describe('batch89 meetup topic region rank trend', () => {
  it('ranks pairs by demand with following-window movement and unplaced', () => {
    const summary = summarizeMtrt({
      meetups: [
        { id: 'm1', communityId: 'g1', topic: 'Books', title: 'Read', startsAt: daysAhead(3), location: '서울 연남', goingCount: 5, waitlistCount: 1, priceKrw: 0 },
        { id: 'm2', communityId: 'g2', topic: 'Running', title: 'Run', startsAt: daysAhead(5), location: '서울 한강', goingCount: 9, priceKrw: 5000 },
        { id: 'm3', communityId: 'g2', topic: 'Running', title: 'Run later', startsAt: daysAhead(40), location: '서울 한강', goingCount: 20 },
        { id: 'm4', communityId: 'g1', topic: 'Books', title: 'No place', startsAt: daysAhead(4), location: null, goingCount: 7 },
        { id: 'm5', communityId: 'g1', topic: 'Books', title: 'Seed', startsAt: daysAhead(4), location: '서울 연남', goingCount: 99, seed: true },
      ],
      now: NOW,
    });
    expect(summary.next28d).toBe(2);
    expect(summary.following28d).toBe(1);
    expect(summary.unplaced).toBe(1);
    expect(summary.rows[0].topic).toBe('running');
    expect(summary.rows[0].demand).toBe(9);
    expect(summary.rows[0].movement).toBe('same');
    expect(summary.rows[1].free).toBe(1);
  });
});

const LINKS = [
  { followerId: 'me', followedId: 'a', status: 'active' },
  { followerId: 'a', followedId: 'me', status: 'active' },
  { followerId: 'me', followedId: 'b', status: 'active' },
  { followerId: 'c', followedId: 'me', status: 'pending' },
];

describe('batch89 attendee interest follow summary', () => {
  it('counts my connections per declared interest, unknown stays unknown', () => {
    const summary = summarizeAifs({
      attendees: [
        { userId: 'me', interests: ['Books'] },
        { userId: 'a', interests: ['Books', 'Running'] },
        { userId: 'b', interests: ['Books'] },
        { userId: 'c', interests: [] },
      ],
      myUserId: 'me',
      myInterests: ['Books'],
      links: LINKS,
    });
    expect(summary.members).toBe(3);
    expect(summary.connected).toBe(2);
    expect(summary.mutual).toBe(1);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0].interest).toBe('Books');
    expect(summary.rows[0].connected).toBe(2);
    expect(summary.rows[0].mine).toBe(true);
  });

  it('hides when links are unreadable', () => {
    const summary = summarizeAifs({
      attendees: [{ userId: 'a', interests: ['Books'] }],
      myUserId: 'me', myInterests: [], links: null,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('batch89 member interest follow summary', () => {
  it('active only, private profiles stay unknown', () => {
    const summary = summarizeMifs({
      members: [
        { userId: 'me', status: 'active', interests: ['Books'], mine: true },
        { userId: 'a', status: 'active', interests: ['Books'], visibility: 'public' },
        { userId: 'b', status: 'active', interests: ['Running'], visibility: 'private' },
        { userId: 'c', status: 'pending', interests: ['Books'] },
      ],
      myUserId: 'me',
      myInterests: ['Books'],
      links: LINKS,
    });
    expect(summary.members).toBe(2);
    expect(summary.unknown).toBe(1);
    expect(summary.kinds).toBe(1);
    expect(summary.rows[0].connected).toBe(1);
  });
});

describe('batch89 participant region follow summary', () => {
  it('counts my connections per declared city', () => {
    const summary = summarizePrfs({
      participants: [
        { userId: 'me', checkinCount: 5, completed: false, mine: true },
        { userId: 'a', checkinCount: 7, completed: true, mine: false },
        { userId: 'b', checkinCount: 3, completed: false, mine: false },
        { userId: 'c', checkinCount: 1, completed: false, mine: false },
      ],
      cities: { me: '서울', a: '서울', b: '서울' },
      myCity: '서울',
      myUserId: 'me',
      links: LINKS,
    });
    expect(summary.participants).toBe(3);
    expect(summary.connected).toBe(2);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0].city).toBe('서울');
    expect(summary.rows[0].mine).toBe(true);
    expect(summary.rows[0].completed).toBe(1);
    expect(summary.rows[0].checkins).toBe(10);
  });
});

describe('batch89 my message weekly trend', () => {
  it('buckets last-message activity by week against prior 28 days', () => {
    const summary = summarizeMwt({
      conversations: [
        { id: 'c1', kind: 'direct', title: 'A', lastMessageAt: daysAgo(1), lastMessageMine: true, unreadCount: 2 },
        { id: 'c2', kind: 'community', title: 'G', lastMessageAt: daysAgo(10), lastMessageMine: false, unreadCount: 0 },
        { id: 'c3', kind: 'direct', title: 'B', lastMessageAt: daysAgo(24), lastMessageMine: false, unreadCount: 0 },
        { id: 'c4', kind: 'direct', title: 'C', lastMessageAt: daysAgo(40), lastMessageMine: false, unreadCount: 0 },
        { id: 'c5', kind: 'direct', title: 'D', lastMessageAt: null, lastMessageMine: false, unreadCount: 1 },
      ],
      now: NOW,
    });
    expect(summary.active28d).toBe(3);
    expect(summary.prior28d).toBe(1);
    expect(summary.direct28d).toBe(2);
    expect(summary.group28d).toBe(1);
    expect(summary.unread).toBe(3);
    expect(summary.weeks.map((w) => w.conversations))
      .toEqual([1, 0, 1, 1]);
    expect(summary.rows[0].conversationId).toBe('c1');
  });
});

describe('batch89 admin metrics', () => {
  it('aggregates counts only and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch89AdminMetrics({
      posts: [
        { id: 'p1', authorId: 'a', body: '#Books', createdAt: daysAgo(2) },
        { id: 'p2', authorId: 'b', body: '#Books old', createdAt: daysAgo(20) },
      ],
      comments: [{ postId: 'p1' }, { postId: 'p1' }, { postId: 'p2' }],
      groups: [
        { id: 'g1', name: 'Readers', topic: 'Books', status: 'active' },
      ],
      groupTopicKnown: true,
      meetups: [
        { id: 'm1', communityId: 'g1', title: 'Read', startsAt: daysAhead(3), location: '서울 연남' },
        { id: 'm2', communityId: 'g1', title: 'Later', startsAt: daysAhead(40), location: '서울 연남' },
      ],
      rsvps: [
        { eventId: 'm1', userId: 'a', status: 'going' },
        { eventId: 'm1', userId: 'b', status: 'going' },
      ],
      profiles: [
        { id: 'a', interests: ['Books'], city: '서울', visibility: 'public' },
        { id: 'b', interests: ['Running'], city: '부산', visibility: 'private' },
      ],
      profileInterestsKnown: true,
      profileCityKnown: true,
      follows: [
        { followerId: 'a', followedId: 'b', status: 'active' },
      ],
      members: [
        { communityId: 'g1', userId: 'a', status: 'active' },
        { communityId: 'g1', userId: 'b', status: 'active' },
      ],
      participants: [
        { challengeId: 'ch1', userId: 'a' },
        { challengeId: 'ch1', userId: 'b' },
      ],
      messages: [
        { conversationId: 'c1', senderId: 'a', createdAt: daysAgo(1) },
        { conversationId: 'c2', senderId: 'b', createdAt: daysAgo(40) },
      ],
      now: NOW,
    });
    expect(metrics.hcrComments14d).toBe(2);
    expect(metrics.hcrPrior14d).toBe(1);
    expect(metrics.mtrtNext28d).toBe(1);
    expect(metrics.mtrtFollowing28d).toBe(1);
    expect(metrics.aifsAttendeesUpcoming).toBe(2);
    expect(metrics.aifsKindsUpcoming).toBe(1);
    expect(metrics.aifsPairsUpcoming).toBe(1);
    expect(metrics.mifsMembersActive).toBe(2);
    expect(metrics.mifsPairsActive).toBe(1);
    expect(metrics.prfsParticipants).toBe(2);
    expect(metrics.prfsCityKinds).toBe(1);
    expect(metrics.prfsPairs).toBe(1);
    expect(metrics.mwtConversations28d).toBe(1);
    expect(metrics.mwtPrior28d).toBe(1);
    expect(metrics.mwtMembers28d).toBe(1);
  });

  it('null inputs stay null, never fake 0', () => {
    const metrics = summarizeBatch89AdminMetrics({
      posts: null, comments: null, groups: null,
      groupTopicKnown: false, meetups: null, rsvps: null,
      profiles: null, profileInterestsKnown: false,
      profileCityKnown: false, follows: null, members: null,
      participants: null, messages: null, now: NOW,
    });
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
  });
});
