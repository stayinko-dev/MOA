import { describe, expect, it } from 'vitest';
import {
  summarizeAttendeeRoles, summarizeBatch61AdminMetrics,
  summarizeBoardPhotoCollection, summarizeCheerHighlights,
  summarizeFollowingFresh, summarizeMyPostReactions,
  summarizeWeekendChallenges, weekendWindow,
} from './batch61Tools';

// Wednesday 2026-12-16 local noon.
const NOW = new Date(2026, 11, 16, 12, 0, 0);
const iso = (daysAgo: number, hour = 10) => {
  const date = new Date(2026, 11, 16 - daysAgo, hour, 0, 0);
  return date.toISOString();
};

describe('following fresh posts', () => {
  const post = (over: Record<string, unknown> = {}) => ({
    id: 'p1', authorId: 'a', displayName: 'A', body: 'hello',
    createdAt: iso(0), likeCount: 2, commentCount: 1,
    imageUrls: [] as string[], mine: false, sample: false,
    scheduledAt: null as string | null, ...over,
  });

  it('counts followed authors only, today and previous week', () => {
    const summary = summarizeFollowingFresh({
      posts: [
        post(),
        post({ id: 'p2', authorId: 'b', createdAt: iso(2),
          imageUrls: ['x'] }),
        post({ id: 'p3', authorId: 'c', createdAt: iso(1) }),
        post({ id: 'p4', createdAt: iso(9) }),
        post({ id: 'p5', mine: true }),
        post({ id: 'p6', sample: true }),
        post({ id: 'p7', scheduledAt: iso(-1) }),
      ],
      followingIds: ['a', 'b'],
      now: NOW,
    });
    expect(summary.total7d).toBe(2);
    expect(summary.today).toBe(1);
    expect(summary.authors7d).toBe(2);
    expect(summary.photo7d).toBe(1);
    expect(summary.reactions7d).toBe(6);
    expect(summary.previous7d).toBe(1);
    expect(summary.rows.map((row) => row.id)).toEqual(['p1', 'p2']);
    expect(summary.quiet).toBe(false);
  });

  it('is quiet with no followed posts', () => {
    const summary = summarizeFollowingFresh({
      posts: [post()], followingIds: [], now: NOW,
    });
    expect(summary.quiet).toBe(true);
    expect(summary.rows).toEqual([]);
  });
});

describe('weekend challenges', () => {
  it('finds the upcoming weekend from a Wednesday', () => {
    const { start, end } = weekendWindow(NOW);
    expect(end - start).toBe(1);
    // 2026-12-19 is the Saturday.
    expect(new Date(start * 86_400_000).toISOString().slice(0, 10))
      .toBe('2026-12-19');
  });

  it('keeps the rest of the weekend on Saturday and Sunday', () => {
    const sat = weekendWindow(new Date(2026, 11, 19, 12));
    expect(sat.end - sat.start).toBe(1);
    const sun = weekendWindow(new Date(2026, 11, 20, 12));
    expect(sun.end - sun.start).toBe(0);
  });

  it('classifies starting, ending and running, seeds excluded', () => {
    const challenge = (over: Record<string, unknown> = {}) => ({
      id: 'c1', title: 'Run', topic: 'fitness',
      startsOn: '2026-12-19', endsOn: '2026-12-26',
      participantCount: 5, joined: false, ...over,
    });
    const summary = summarizeWeekendChallenges({
      challenges: [
        challenge(),
        challenge({ id: 'c2', startsOn: '2026-12-12',
          endsOn: '2026-12-20', participantCount: 9, joined: true }),
        challenge({ id: 'c3', startsOn: '2026-12-01',
          endsOn: '2026-12-31', participantCount: 3 }),
        challenge({ id: 'c4', startsOn: '2026-12-21',
          endsOn: '2026-12-28' }),
        challenge({ id: 'c5', seed: true }),
      ],
      now: NOW,
    });
    expect(summary.total).toBe(3);
    expect(summary.starting).toBe(1);
    expect(summary.ending).toBe(1);
    expect(summary.running).toBe(1);
    expect(summary.participants).toBe(17);
    expect(summary.joined).toBe(1);
    expect(summary.rows[0].id).toBe('c2');
  });
});

describe('attendee roles', () => {
  it('splits going by roster role, unknown stays unknown', () => {
    const summary = summarizeAttendeeRoles({
      attendees: [
        { userId: 'h' }, { userId: 'm' }, { userId: 'a' },
        { userId: 'x' }, { userId: 'a' },
      ],
      members: [
        { userId: 'h', role: 'host', status: 'active' },
        { userId: 'm', role: 'moderator', status: 'active' },
        { userId: 'a', role: 'member', status: 'active' },
        { userId: 'x', role: 'member', status: 'pending' },
      ],
      waitlistCount: 2,
    });
    expect(summary.going).toBe(4);
    expect(summary.hosts).toBe(1);
    expect(summary.moderators).toBe(1);
    expect(summary.members).toBe(1);
    expect(summary.unknown).toBe(1);
    expect(summary.managers).toBe(2);
    expect(summary.managerSharePercent).toBe(50);
    expect(summary.waitlisted).toBe(2);
  });

  it('without a roster every role is unknown', () => {
    const summary = summarizeAttendeeRoles({
      attendees: [{ userId: 'a' }], members: null, waitlistCount: 0,
    });
    expect(summary.unknown).toBe(1);
    expect(summary.managers).toBe(0);
  });
});

describe('board photo collection', () => {
  const post = (over: Record<string, unknown> = {}) => ({
    id: 'b1', userId: 'a', displayName: 'A', createdAt: iso(1),
    kind: 'post', category: 'photo', photoUrl: 'u1', ...over,
  });

  it('counts photos, authors, categories and recency', () => {
    const summary = summarizeBoardPhotoCollection({
      posts: [
        post(),
        post({ id: 'b2', createdAt: iso(0), kind: 'announcement',
          category: 'general', photoUrl: 'u2' }),
        post({ id: 'b3', userId: 'b', createdAt: iso(40),
          photoUrl: 'u3' }),
        post({ id: 'b4', photoUrl: null }),
      ],
      now: NOW,
    });
    expect(summary.total).toBe(3);
    expect(summary.authors).toBe(2);
    expect(summary.last30d).toBe(2);
    expect(summary.announcements).toBe(1);
    expect(summary.categories[0]).toEqual(
      { category: 'photo', count: 2 });
    expect(summary.topAuthorSharePercent).toBe(67);
    expect(summary.rows.map((row) => row.postId))
      .toEqual(['b2', 'b1', 'b3']);
  });

  it('is quiet without photos', () => {
    const summary = summarizeBoardPhotoCollection({
      posts: [post({ photoUrl: null })], now: NOW,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('cheer highlights', () => {
  it('picks newest, most-cheered and detailed, rejected excluded', () => {
    const cheer = (over: Record<string, unknown> = {}) => ({
      id: 'ch1', userId: 'a', displayName: 'A', body: 'nice',
      createdAt: iso(0), ...over,
    });
    const summary = summarizeCheerHighlights({
      checkins: [
        { id: 'k1', reviewStatus: 'approved' },
        { id: 'k2', reviewStatus: 'approved' },
        { id: 'k3', reviewStatus: 'rejected' },
      ],
      cheers: {
        k1: [
          cheer(),
          cheer({ id: 'ch2', userId: 'b', createdAt: iso(1),
            body: 'x'.repeat(40) }),
        ],
        k2: [
          cheer({ id: 'ch3', userId: 'c', createdAt: iso(2) }),
          cheer({ id: 'ch5', userId: 'd', createdAt: iso(3),
            body: 'y'.repeat(35) }),
        ],
        k3: [cheer({ id: 'ch4', createdAt: iso(0) })],
      },
      now: NOW,
    });
    expect(summary.total).toBe(4);
    expect(summary.last7d).toBe(4);
    expect(summary.cheerers7d).toBe(4);
    expect(summary.cheeredCheckins).toBe(2);
    expect(summary.coveragePercent).toBe(100);
    expect(summary.rows.map((row) => row.kind))
      .toEqual(['newest', 'mostCheered', 'detailed']);
  });

  it('is quiet with fewer than two cheers', () => {
    const summary = summarizeCheerHighlights({
      checkins: [{ id: 'k1', reviewStatus: null }],
      cheers: { k1: [{
        id: 'ch1', userId: 'a', displayName: 'A', body: 'hi',
        createdAt: iso(0),
      }] },
      now: NOW,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('my post reactions', () => {
  const post = (over: Record<string, unknown> = {}) => ({
    id: 'p1', body: 'hello', createdAt: iso(1),
    likeCount: 4, commentCount: 2, imageUrls: [] as string[],
    ...over,
  });

  it('totals, averages, best post and 30-day windows', () => {
    const summary = summarizeMyPostReactions({
      posts: [
        post(),
        post({ id: 'p2', createdAt: iso(3), likeCount: 0,
          commentCount: 0, imageUrls: ['x'] }),
        post({ id: 'p3', createdAt: iso(40), likeCount: 10,
          commentCount: 0, imageUrls: ['y'] }),
      ],
      now: NOW,
    });
    expect(summary.posts).toBe(3);
    expect(summary.likes).toBe(14);
    expect(summary.comments).toBe(2);
    expect(summary.reactions).toBe(16);
    expect(summary.zeroReaction).toBe(1);
    expect(summary.last30dReactions).toBe(6);
    expect(summary.previous30dReactions).toBe(10);
    expect(summary.best?.id).toBe('p3');
    expect(summary.photoAverage).toBe(5);
    expect(summary.textAverage).toBe(6);
  });

  it('is quiet without posts', () => {
    const summary = summarizeMyPostReactions({ posts: [], now: NOW });
    expect(summary.quiet).toBe(true);
    expect(summary.best).toBeNull();
  });
});

describe('batch61 admin metrics', () => {
  const base = {
    posts: null, follows: null, mediaPostIds: null,
    challenges: null, participants: null, events: null,
    rsvps: null, members: null, memberRoleKnown: false,
    boardPosts: null, boardPhotoKnown: false, cheers: null,
    cheerAuthorKnown: false, likes: null, comments: null,
    now: NOW,
  };

  it('keeps every metric null without inputs', () => {
    const metrics = summarizeBatch61AdminMetrics(base);
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });

  it('counts supply, unreadable columns stay null', () => {
    const metrics = summarizeBatch61AdminMetrics({
      ...base,
      posts: [
        { id: 'p1', userId: 'a', createdAt: iso(1) },
        { id: 'p2', userId: 'b', createdAt: iso(1) },
        { id: 'p3', userId: 'a', createdAt: iso(20) },
      ],
      follows: [
        { followerId: 'me', followedId: 'a', status: 'active' },
        { followerId: 'me', followedId: 'b', status: 'pending' },
      ],
      mediaPostIds: ['p1'],
      challenges: [
        { id: 'c1', startsOn: '2026-12-19', endsOn: '2026-12-26' },
        { id: 'c2', startsOn: '2026-12-21', endsOn: '2026-12-28' },
      ],
      participants: [
        { challengeId: 'c1', userId: 'a' },
        { challengeId: 'c1', userId: 'b' },
        { challengeId: 'c2', userId: 'a' },
      ],
      events: [
        { id: 'e1', communityId: 'g1', startsAt: iso(-2) },
        { id: 'e2', communityId: 'g1', startsAt: iso(2) },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'h', status: 'going' },
        { eventId: 'e1', userId: 'a', status: 'going' },
        { eventId: 'e1', userId: 'w', status: 'waitlisted' },
        { eventId: 'e2', userId: 'a', status: 'going' },
      ],
      members: [
        { communityId: 'g1', userId: 'h', role: 'host',
          status: 'active' },
        { communityId: 'g1', userId: 'a', role: 'member',
          status: 'active' },
      ],
      memberRoleKnown: true,
      boardPosts: [
        { communityId: 'g1', userId: 'a', createdAt: iso(2),
          hasPhoto: true },
        { communityId: 'g2', userId: 'b', createdAt: iso(3),
          hasPhoto: true },
        { communityId: 'g1', userId: 'a', createdAt: iso(2),
          hasPhoto: false },
      ],
      boardPhotoKnown: true,
      cheers: [
        { checkinId: 'k1', userId: 'a', createdAt: iso(1) },
        { checkinId: 'k1', userId: 'b', createdAt: iso(1) },
        { checkinId: 'k2', userId: null, createdAt: iso(20) },
      ],
      cheerAuthorKnown: true,
      likes: [{ postId: 'p1', createdAt: iso(1) }],
      comments: [
        { postId: 'p1', createdAt: iso(1) },
        { postId: 'p1', createdAt: iso(40) },
      ],
    });
    expect(metrics.followingFreshPosts7d).toBe(1);
    expect(metrics.followingFreshAuthors7d).toBe(1);
    expect(metrics.followingFreshPhoto7d).toBe(1);
    expect(metrics.weekendChallenges).toBe(1);
    expect(metrics.weekendChallengeParticipants).toBe(2);
    expect(metrics.weekendChallengeStarting).toBe(1);
    expect(metrics.roleGoingUpcoming).toBe(2);
    expect(metrics.roleManagersGoingUpcoming).toBe(1);
    expect(metrics.roleWaitlistedUpcoming).toBe(1);
    expect(metrics.boardGalleryPhotos30d).toBe(2);
    expect(metrics.boardGalleryAuthors30d).toBe(2);
    expect(metrics.boardGalleryGroups30d).toBe(2);
    expect(metrics.cheerHighlightCheers7d).toBe(2);
    expect(metrics.cheerHighlightAuthors7d).toBe(2);
    expect(metrics.cheerHighlightCheckins7d).toBe(1);
    expect(metrics.reactionPosts30d).toBe(3);
    expect(metrics.reactionLikes30d).toBe(1);
    expect(metrics.reactionComments30d).toBe(1);
  });

  it('unreadable photo/role/author columns keep only those null', () => {
    const metrics = summarizeBatch61AdminMetrics({
      ...base,
      boardPosts: [{ communityId: 'g1', userId: 'a',
        createdAt: iso(1), hasPhoto: null }],
      boardPhotoKnown: false,
      cheers: [{ checkinId: 'k1', userId: null, createdAt: iso(1) }],
      cheerAuthorKnown: false,
    });
    expect(metrics.boardGalleryPhotos30d).toBeNull();
    expect(metrics.cheerHighlightCheers7d).toBe(1);
    expect(metrics.cheerHighlightAuthors7d).toBeNull();
  });
});
