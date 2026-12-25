import { describe, expect, it } from 'vitest';
import {
  communitySubCounts, myGroups, myMeetups, newGroupRecommendations,
  parseCommunitySub, popularPosts, summarizeCommunityAdminMetrics,
} from './communityTools';
import type { FeedPost } from './feedApi';
import type { Group, Meetup } from '../meetups/meetupsApi';

const NOW = new Date('2026-12-15T12:00:00Z');
const iso = (daysFromNow: number) =>
  new Date(NOW.getTime() + daysFromNow * 24 * 3600_000).toISOString();

function group(overrides: Partial<Group> = {}): Group {
  return {
    id: 'g1', name: 'Group', description: '', topic: 'Books',
    coverUrl: null, joinPolicy: 'open', visibility: 'public',
    memberCount: null, upcomingCount: 0, pastCount: 0,
    nextStartsAt: null, member: false, mine: false,
    myRole: null, myStatus: null, sample: false,
    createdAt: iso(-2), status: 'active', coverPath: null,
    ...overrides,
  };
}

function meetup(overrides: Partial<Meetup> = {}): Meetup {
  return {
    id: 'm1', communityId: 'g1', communityName: 'Group', topic: 'Books',
    title: 'Meetup', description: '', startsAt: iso(1), timezone: 'Asia/Seoul',
    location: null, capacity: null, priceKrw: 0, goingCount: 0,
    waitlistCount: 0, waitlistedByMe: false, rsvpedByMe: false,
    mine: false, member: false, joinPolicy: 'open', visibility: 'public',
    coverUrl: null, myRole: null, myStatus: null, past: false,
    sample: false, ...overrides,
  };
}

function post(overrides: Partial<FeedPost> = {}): FeedPost {
  return {
    id: 'p1', authorId: 'u1', mine: false, displayName: 'Mina',
    username: 'mina', body: 'hello', createdAt: iso(-1),
    likeCount: 0, likedByMe: false, commentCount: 0, topics: [],
    imageUrls: [], sample: false, visibility: 'public',
    savedByMe: false, edited: false, pinned: false,
    locationTag: null, scheduledAt: null, ...overrides,
  };
}

describe('parseCommunitySub', () => {
  it('restores a remembered subtab and defaults unknown values', () => {
    expect(parseCommunitySub('groups')).toBe('groups');
    expect(parseCommunitySub('meetups')).toBe('meetups');
    expect(parseCommunitySub('nope')).toBe('groups');
    expect(parseCommunitySub(null)).toBe('groups');
  });
});

describe('myGroups / myMeetups shortcuts', () => {
  it('keeps active memberships and hosted groups, soonest meetup first', () => {
    const groups = [
      group({ id: 'later', member: true, myStatus: 'active', nextStartsAt: iso(5) }),
      group({ id: 'soon', mine: true, nextStartsAt: iso(1) }),
      group({ id: 'pending', member: true, myStatus: 'pending' }),
      group({ id: 'archived', mine: true, status: 'archived' }),
      group({ id: 'sample', mine: true, sample: true }),
      group({ id: 'stranger' }),
    ];
    expect(myGroups(groups).map((g) => g.id)).toEqual(['soon', 'later']);
  });

  it('keeps upcoming hosted/attending/waitlisted meetups only', () => {
    const meetups = [
      meetup({ id: 'wait', waitlistedByMe: true, startsAt: iso(3) }),
      meetup({ id: 'going', rsvpedByMe: true, startsAt: iso(1) }),
      meetup({ id: 'past', mine: true, startsAt: iso(-1) }),
      meetup({ id: 'sample', mine: true, sample: true }),
      meetup({ id: 'other', startsAt: iso(1) }),
    ];
    expect(myMeetups(meetups, NOW).map((m) => m.id)).toEqual(['going', 'wait']);
  });
});

describe('popularPosts', () => {
  it('ranks real engagement with age decay and hides quiet/sample posts', () => {
    const posts = [
      post({ id: 'old-hit', likeCount: 20, createdAt: iso(-30) }),
      post({ id: 'fresh', likeCount: 3, commentCount: 2, createdAt: iso(0) }),
      post({ id: 'quiet', createdAt: iso(0) }),
      post({ id: 'sample', likeCount: 99, sample: true }),
      post({ id: 'scheduled', likeCount: 99, scheduledAt: iso(2) }),
    ];
    expect(popularPosts(posts, NOW).map((p) => p.id))
      .toEqual(['fresh', 'old-hit']);
  });
});

describe('newGroupRecommendations', () => {
  it('recommends recent unjoined groups with honest reasons', () => {
    const groups = [
      group({ id: 'interest', topic: 'Books', upcomingCount: 1 }),
      group({ id: 'plain', topic: 'Food', createdAt: iso(-1) }),
      group({ id: 'joined', member: true, myStatus: 'active' }),
      group({ id: 'old', createdAt: iso(-40) }),
      group({ id: 'seed', seed: true }),
      group({ id: 'archived', status: 'archived' }),
    ];
    const picks = newGroupRecommendations(groups, ['Books'], NOW);
    expect(picks.map((pick) => pick.group.id)).toEqual(['interest', 'plain']);
    expect(picks[0].reasons).toEqual(['interest', 'new', 'upcoming']);
    expect(picks[1].reasons).toEqual(['new']);
  });

  it('uses activity weight when the topic is not a declared interest', () => {
    const picks = newGroupRecommendations(
      [group({ id: 'active-topic', topic: 'Running' })],
      [], NOW, new Map([['Running', 2]]),
    );
    expect(picks[0].reasons).toContain('activity');
  });
});

describe('communitySubCounts', () => {
  it('counts only loaded my-activity and omits zero/unknown tabs', () => {
    const counts = communitySubCounts({
      meetups: [meetup({ rsvpedByMe: true })],
      groups: [group({ mine: true })],
      joinedChallenges: 0,
      now: NOW,
    });
    expect(counts).toEqual({ meetups: 1, groups: 1 });
    expect(communitySubCounts({
      meetups: null, groups: null, joinedChallenges: null, now: NOW,
    })).toEqual({});
  });
});

describe('summarizeCommunityAdminMetrics', () => {
  it('derives active/new groups and recent reactions from core rows', () => {
    const metrics = summarizeCommunityAdminMetrics({
      now: NOW,
      communities: [
        { status: 'active', createdAt: iso(-3) },
        { status: 'archived', createdAt: iso(-3) },
        { status: null, createdAt: iso(-60) },
      ],
      posts: [
        { createdAt: iso(-2), likeCount: 4, commentCount: 1 },
        { createdAt: iso(-20), likeCount: 9, commentCount: 9 },
      ],
      boardPosts: [{ createdAt: iso(-1) }, { createdAt: iso(-9) }],
    });
    expect(metrics).toEqual({
      activeGroups: 2,
      newGroups30d: 2,
      popularReactions7d: 5,
      boardPosts7d: 1,
    });
  });
});
