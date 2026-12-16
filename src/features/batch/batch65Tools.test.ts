import { describe, expect, it } from 'vitest';
import {
  BATCH65_ADMIN_UNAVAILABLE, summarizeBatch65AdminMetrics,
  summarizeGroupsByCategory, summarizeMemberFollowPicks,
  summarizeMessageWeek, summarizeParticipantInterests,
  summarizePlaceRegions, summarizePopularTopicsWeek,
} from './batch65Tools';

const NOW = new Date('2026-12-16T12:00:00');
const DAY = 86_400_000;
const at = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * DAY).toISOString();
const ahead = (days: number) =>
  new Date(NOW.getTime() + days * DAY).toISOString();

describe('batch65 popular topics week', () => {
  it('ranks this week against last week and skips samples', () => {
    const summary = summarizePopularTopicsWeek({
      posts: [
        { id: 'p1', authorId: 'a', displayName: 'A', topics: ['food'], createdAt: at(1), likeCount: 2, commentCount: 1, sample: false },
        { id: 'p2', authorId: 'b', displayName: 'B', topics: ['food', 'travel'], createdAt: at(2), likeCount: 0, commentCount: 0, sample: false },
        { id: 'p3', authorId: 'a', displayName: 'A', topics: ['travel'], createdAt: at(9), likeCount: 5, commentCount: 0, sample: false },
        { id: 'p4', authorId: 'c', displayName: 'C', topics: ['food'], createdAt: at(1), likeCount: 9, commentCount: 9, sample: true },
        { id: 'p5', authorId: 'c', displayName: 'C', topics: ['food'], createdAt: at(1), likeCount: 9, commentCount: 9, sample: false, scheduledAt: ahead(2) },
      ],
      interests: ['food'],
      now: NOW,
    });
    expect(summary.posts).toBe(2);
    expect(summary.previousPosts).toBe(1);
    expect(summary.kinds).toBe(2);
    expect(summary.rows[0]).toMatchObject({
      topic: 'food', posts: 2, previousPosts: 0, authors: 2,
      reactions: 3, mine: true, rising: true, latestPostId: 'p1',
    });
    expect(summary.rows[1]).toMatchObject({
      topic: 'travel', posts: 1, previousPosts: 1, rising: false,
    });
    expect(summary.quiet).toBe(false);
  });

  it('is quiet without tagged posts this week', () => {
    const summary = summarizePopularTopicsWeek({
      posts: [], interests: [], now: NOW,
    });
    expect(summary.quiet).toBe(true);
    expect(summary.rows).toEqual([]);
  });
});

describe('batch65 groups by category', () => {
  it('groups real groups and excludes seed and archived', () => {
    const summary = summarizeGroupsByCategory({
      groups: [
        { id: 'g1', name: '맛집', topic: 'food', joinPolicy: 'open', memberCount: 10, upcomingCount: 2, member: true, sample: false, createdAt: at(5) },
        { id: 'g2', name: '카페', topic: 'food', joinPolicy: 'approval', memberCount: null, upcomingCount: 5, member: false, sample: false, createdAt: at(90) },
        { id: 'g3', name: '샘플', topic: 'food', joinPolicy: 'open', memberCount: 99, upcomingCount: 9, member: false, sample: true },
        { id: 'g4', name: '시드', topic: 'travel', joinPolicy: 'open', memberCount: 3, upcomingCount: 1, member: false, sample: false, seed: true },
        { id: 'g5', name: '보관', topic: 'travel', joinPolicy: 'open', memberCount: 3, upcomingCount: 1, member: false, sample: false, status: 'archived' },
      ],
      now: NOW,
    });
    expect(summary.groups).toBe(2);
    expect(summary.kinds).toBe(1);
    expect(summary.openJoin).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      topic: 'food', groups: 2, openJoin: 1, upcoming: 7,
      membersKnown: 10, new30d: 1, joined: 1, topGroupId: 'g2',
    });
  });
});

describe('batch65 place regions', () => {
  it('reads regions from place text and leaves unknown unlocated', () => {
    const summary = summarizePlaceRegions({
      meetups: [
        { id: 'm1', title: '홍대 모임', startsAt: ahead(2), location: '서울 마포구 홍대', goingCount: 4, sample: false },
        { id: 'm2', title: '강남 모임', startsAt: ahead(1), location: '서울 강남구', goingCount: 6, sample: false },
        { id: 'm3', title: '장소 없음', startsAt: ahead(3), location: null, goingCount: 2, sample: false },
        { id: 'm4', title: '지난 모임', startsAt: at(1), location: '부산 해운대', goingCount: 9, sample: false },
        { id: 'm5', title: '샘플', startsAt: ahead(1), location: '서울 중구', goingCount: 9, sample: true },
      ],
      thisLocation: '서울 마포구 연남동',
      now: NOW,
    });
    expect(summary.meetups).toBe(3);
    expect(summary.located).toBe(2);
    expect(summary.unlocated).toBe(1);
    expect(summary.thisRegion).toBe('서울');
    expect(summary.rows[0]).toMatchObject({
      region: '서울', meetups: 2, going: 10, places: 2,
      mine: true, nextMeetupId: 'm2',
    });
  });
});

describe('batch65 member follow picks', () => {
  it('ranks shared interests and never picks private or followed', () => {
    const summary = summarizeMemberFollowPicks({
      members: [
        { userId: 'me', displayName: '나', role: 'member', status: 'active', mine: true, interests: ['food'] },
        { userId: 'a', displayName: 'A', role: 'moderator', status: 'active', interests: ['food', 'travel'], city: '서울', visibility: 'public' },
        { userId: 'b', displayName: 'B', role: 'member', status: 'active', interests: ['music'], visibility: 'public' },
        { userId: 'c', displayName: 'C', role: 'member', status: 'active', interests: ['food'], visibility: 'private' },
        { userId: 'd', displayName: 'D', role: 'member', status: 'active', interests: ['food'], visibility: 'public' },
        { userId: 'e', displayName: 'E', role: 'member', status: 'pending', interests: ['food'], visibility: 'public' },
      ],
      myInterests: ['food'],
      followingIds: ['d'],
    });
    expect(summary.members).toBe(4);
    expect(summary.alreadyFollowing).toBe(1);
    expect(summary.candidates).toBe(2);
    expect(summary.rows[0]).toMatchObject({
      userId: 'a', sharedInterests: ['food'], city: '서울',
    });
    expect(summary.withShared).toBe(1);
  });
});

describe('batch65 participant interests', () => {
  it('aggregates declared interests and keeps unknown unknown', () => {
    const summary = summarizeParticipantInterests({
      participants: [
        { userId: 'me', mine: true, checkinCount: 5, completed: false },
        { userId: 'a', mine: false, checkinCount: 7, completed: true },
        { userId: 'b', mine: false, checkinCount: 1, completed: false },
        { userId: 'c', mine: false, checkinCount: 2, completed: false },
      ],
      interests: {
        me: ['running'], a: ['running', 'food'], b: ['food'],
      },
      myInterests: ['running'],
    });
    expect(summary.participants).toBe(4);
    expect(summary.known).toBe(3);
    expect(summary.kinds).toBe(2);
    expect(summary.sharedWithMe).toBe(1);
    expect(summary.rows[0]).toMatchObject({
      topic: 'running', participants: 2, sharePercent: 67,
      checkins: 12, completed: 1, mine: true,
    });
  });
});

describe('batch65 message week', () => {
  it('counts conversations by last message, not messages', () => {
    const summary = summarizeMessageWeek({
      conversations: [
        { id: 'c1', kind: 'direct', lastMessageAt: at(0), lastMessageMine: true, unreadCount: 2 },
        { id: 'c2', kind: 'community', lastMessageAt: at(3), lastMessageMine: false, unreadCount: 0 },
        { id: 'c3', kind: 'direct', lastMessageAt: at(10), lastMessageMine: false, unreadCount: 1 },
        { id: 'c4', kind: 'direct', lastMessageAt: null, lastMessageMine: false, unreadCount: 0 },
      ],
      now: NOW,
    });
    expect(summary).toMatchObject({
      active7d: 2, previous7d: 1, direct7d: 1, group7d: 1,
      unread: 3, unreadConversations: 2, today: 1, mineLast7d: 1,
      quiet: false,
    });
  });
});

describe('batch65 admin metrics', () => {
  it('counts aggregates and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch65AdminMetrics({
      posts: [
        { id: 'p1', createdAt: at(1) },
        { id: 'p2', createdAt: at(9) },
      ],
      postTopics: [
        { postId: 'p1', topic: 'food' },
        { postId: 'p2', topic: 'food' },
        { postId: 'p1', topic: 'travel' },
      ],
      communities: [
        { id: 'g1', topic: 'food', joinPolicy: 'open', seed: false, status: 'active' },
        { id: 'g2', topic: 'food', joinPolicy: 'approval', seed: true, status: 'active' },
      ],
      communityTopicKnown: true,
      events: [
        { id: 'm1', startsAt: ahead(2), location: '서울 마포구', seed: false },
        { id: 'm2', startsAt: ahead(2), location: null, seed: false },
      ],
      eventLocationKnown: true,
      rsvps: [
        { eventId: 'm1', userId: 'a', status: 'going' },
        { eventId: 'm1', userId: 'b', status: 'going' },
        { eventId: 'm1', userId: 'c', status: 'waitlist' },
      ],
      memberships: [
        { communityId: 'g1', userId: 'a', status: 'active' },
        { communityId: 'g1', userId: 'b', status: 'active' },
        { communityId: 'g1', userId: 'c', status: 'pending' },
      ],
      follows: [
        { followerId: 'a', followedId: 'b', status: 'active' },
        { followerId: 'a', followedId: 'a', status: 'active' },
      ],
      challengeParticipants: [
        { challengeId: 'ch1', userId: 'a' },
        { challengeId: 'ch1', userId: 'b' },
        { challengeId: 'ch2', userId: 'a' },
      ],
      profiles: [
        { id: 'a', interests: ['running'], visibility: 'public' },
        { id: 'b', interests: ['running'], visibility: 'private' },
      ],
      profileInterestsKnown: true,
      messages: [
        { conversationId: 'c1', senderId: 'a', createdAt: at(1) },
        { conversationId: 'c1', senderId: 'b', createdAt: at(2) },
        { conversationId: 'c2', senderId: 'a', createdAt: at(20) },
      ],
      now: NOW,
    });
    expect(metrics).toMatchObject({
      topicWeekPosts7d: 1, topicWeekKinds7d: 2, topicWeekRising7d: 1,
      groupCategoryGroups: 1, groupCategoryKinds: 1,
      groupCategoryOpen: 1,
      placeRegionMeetupsUpcoming: 1, placeRegionKindsUpcoming: 1,
      placeRegionGoingUpcoming: 2,
      memberFollowMembershipsActive: 2, memberFollowMembersActive: 2,
      memberFollowPairsActive: 1,
      participantInterestParticipants: 2,
      participantInterestKnown: 1, participantInterestKinds: 1,
      messageWeek7d: 2, messageWeekSenders7d: 2,
      messageWeekConversations7d: 1,
    });
    const unavailable = summarizeBatch65AdminMetrics({
      posts: null, postTopics: null, communities: null,
      communityTopicKnown: false, events: null,
      eventLocationKnown: false, rsvps: null, memberships: null,
      follows: null, challengeParticipants: null, profiles: null,
      profileInterestsKnown: false, messages: null, now: NOW,
    });
    expect(unavailable).toEqual(BATCH65_ADMIN_UNAVAILABLE);
  });
});
