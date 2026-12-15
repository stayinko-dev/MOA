import { describe, expect, it } from 'vitest';
import {
  BATCH7_ADMIN_UNAVAILABLE, canGreetAttendee, discoverMembers,
  discoveryReady, rankPopularHashtags, summarizeBatch7AdminMetrics,
} from './batch7Tools';
import type { ExploreMember } from '../explore/exploreApi';

const NOW = new Date(2026, 11, 16, 12, 0, 0);
const iso = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * 24 * 3600_000).toISOString();

function member(overrides: Partial<ExploreMember>): ExploreMember {
  return {
    id: 'm1', username: 'mina', displayName: 'Mina', avatarUrl: null,
    bio: '', city: 'Seoul', interests: ['Running'], mine: false,
    ...overrides,
  };
}

describe('popular hashtags', () => {
  it('ranks by posts, merges case, counts a tag once per post', () => {
    const ranked = rankPopularHashtags([
      { body: '#Run #run morning', createdAt: iso(1), authorId: 'a' },
      { body: '#RUN again #cafe', createdAt: iso(2), authorId: 'b' },
      { body: '#cafe #카페', createdAt: iso(3), authorId: 'a' },
      { body: 'no tags here', createdAt: iso(1), authorId: 'c' },
    ], NOW);
    expect(ranked.map((entry) => [entry.tag, entry.postCount])).toEqual([
      ['Run', 2], ['cafe', 2], ['카페', 1],
    ]);
    expect(ranked[0].authorCount).toBe(2);
  });

  it('drops stale and future posts and respects the limit', () => {
    const ranked = rankPopularHashtags([
      { body: '#old', createdAt: iso(31), authorId: 'a' },
      { body: '#future', createdAt: iso(-1), authorId: 'a' },
      { body: '#fresh', createdAt: iso(0), authorId: null },
      { body: '#also', createdAt: iso(1), authorId: null },
    ], NOW, 1);
    expect(ranked).toHaveLength(1);
    expect(ranked[0].tag).toBe('fresh');
    expect(ranked[0].authorCount).toBe(0);
  });
});

describe('member discovery', () => {
  const mine = { interests: ['Running', 'Books'], city: ' Seoul ' };
  const members = [
    member({ id: 'me', mine: true }),
    member({ id: 'both', displayName: 'Both', interests: ['Running', 'Books'] }),
    member({ id: 'city', displayName: 'City', city: 'seoul', interests: ['Art'] }),
    member({ id: 'interest', displayName: 'Interest', city: 'Busan', interests: ['Books'] }),
    member({ id: 'none', displayName: 'None', city: 'Busan', interests: ['Art'] }),
  ];

  it('annotates overlap, hides myself, ranks matches first', () => {
    const found = discoverMembers(members, mine, {
      sharedInterestsOnly: false, sameCityOnly: false,
    });
    expect(found.map((entry) => entry.member.id))
      .toEqual(['both', 'city', 'interest', 'none']);
    expect(found[0].sharedInterests).toEqual(['Running', 'Books']);
    expect(found[0].sameCity).toBe(true);
    expect(found[3].score).toBe(0);
  });

  it('filters by shared interests and same city together', () => {
    expect(discoverMembers(members, mine, {
      sharedInterestsOnly: true, sameCityOnly: false,
    }).map((entry) => entry.member.id)).toEqual(['both', 'interest']);
    expect(discoverMembers(members, mine, {
      sharedInterestsOnly: true, sameCityOnly: true,
    }).map((entry) => entry.member.id)).toEqual(['both']);
  });

  it('blank cities never match each other', () => {
    const found = discoverMembers(
      [member({ id: 'blank', city: '' })],
      { interests: [], city: '' },
      { sharedInterestsOnly: false, sameCityOnly: true },
    );
    expect(found).toEqual([]);
    expect(discoveryReady(null)).toEqual({ interests: false, city: false });
    expect(discoveryReady(mine)).toEqual({ interests: true, city: true });
  });
});

describe('attendee greeting', () => {
  const base = {
    iAmParticipant: true,
    group: 'going' as const,
    personUserId: 'other',
    myUserId: 'me',
  };
  it('allows fellow participants only', () => {
    expect(canGreetAttendee(base)).toBe(true);
    expect(canGreetAttendee({ ...base, group: 'host' })).toBe(true);
    expect(canGreetAttendee({ ...base, group: 'waitlisted' })).toBe(false);
    expect(canGreetAttendee({ ...base, iAmParticipant: false })).toBe(false);
    expect(canGreetAttendee({ ...base, personUserId: 'me' })).toBe(false);
    expect(canGreetAttendee({ ...base, sample: true })).toBe(false);
    expect(canGreetAttendee({ ...base, seed: true })).toBe(false);
    expect(canGreetAttendee({ ...base, personUserId: '' })).toBe(false);
  });
});

describe('batch7 admin metrics', () => {
  it('aggregates counts only from core rows', () => {
    const metrics = summarizeBatch7AdminMetrics({
      posts: [
        { body: '#run day', createdAt: iso(1), authorId: 'a' },
        { body: '#run #cafe', createdAt: iso(2), authorId: 'b' },
        { body: 'plain', createdAt: iso(1), authorId: 'a' },
        { body: '#old', createdAt: iso(40), authorId: 'a' },
      ],
      profiles: [
        { visibility: 'public', interests: ['Running'], city: 'Seoul' },
        { visibility: 'public', interests: [], city: 'seoul' },
        { visibility: 'public', interests: ['Books'], city: '' },
        { visibility: 'private', interests: ['Art'], city: 'Busan' },
      ],
      events: [
        { id: 'e1', startsAt: iso(-2) },
        { id: 'e2', startsAt: iso(-3) },
        { id: 'past', startsAt: iso(2) },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'a', status: 'going' },
        { eventId: 'e1', userId: 'b', status: 'going' },
        { eventId: 'e1', userId: 'c', status: 'waitlisted' },
        { eventId: 'e2', userId: 'a', status: 'going' },
        { eventId: 'past', userId: 'd', status: 'going' },
      ],
      now: NOW,
    });
    expect(metrics).toEqual({
      hashtagPosts30d: 2,
      distinctHashtags30d: 2,
      topHashtagPosts30d: 2,
      discoverableMembers: 3,
      discoverableWithInterests: 2,
      discoverableWithCity: 2,
      discoverableCities: 1,
      greetableMeetupsUpcoming: 1,
      goingMembersUpcoming: 2,
    });
  });

  it('keeps unreadable input null and top hashtag null when none', () => {
    expect(summarizeBatch7AdminMetrics({
      posts: null, profiles: null, events: null, rsvps: null, now: NOW,
    })).toEqual(BATCH7_ADMIN_UNAVAILABLE);
    const empty = summarizeBatch7AdminMetrics({
      posts: [], profiles: [], events: [], rsvps: [], now: NOW,
    });
    expect(empty.hashtagPosts30d).toBe(0);
    expect(empty.topHashtagPosts30d).toBeNull();
    expect(empty.greetableMeetupsUpcoming).toBe(0);
  });
});
