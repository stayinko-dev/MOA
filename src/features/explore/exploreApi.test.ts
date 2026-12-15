import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addRecentSearch, EXPLORE_CATEGORIES, filterMeetups, filterTopics,
  getPopularTopics, parseRecentSearches, rankTopics, sanitizeSearchTerm,
  searchMembers, searchMeetups, searchPosts, sortMeetups, sortPosts,
} from './exploreApi';
import type { FeedPost } from '../feed/feedApi';
import type { Meetup } from '../meetups/meetupsApi';

const state = vi.hoisted(() => ({
  calls: [] as string[],
  results: new Map<string, { data: unknown; error: unknown; count?: number | null }>(),
}));

vi.mock('../../lib/supabase/client', () => ({
  getSupabaseClient: () => fakeClient,
}));

function resultFor(key: string) {
  return state.results.get(key) ?? { data: null, error: null };
}

function builder(table: string) {
  const b: Record<string, unknown> = {};
  let eqTopic: string | null = null;
  const chain = (name: string) => (...args: unknown[]) => {
    state.calls.push(`${table}.${name}${args.length ? `:${JSON.stringify(args)}` : ''}`);
    return b;
  };
  for (const name of ['select', 'eq', 'ilike', 'or', 'in', 'contains', 'overlaps', 'gte', 'order', 'limit']) {
    b[name] = chain(name);
  }
  const origEq = b.eq as (...args: unknown[]) => unknown;
  b.eq = (...args: unknown[]) => { if (args[0] === 'topic') eqTopic = String(args[1]); return origEq(...args); };
  b.then = (resolve: (v: unknown) => unknown) => {
    const base = resultFor(`${table}.select`);
    if (table === 'post_topics' && eqTopic && Array.isArray(base.data)) {
      const count = (base.data as { topic?: string }[]).filter((r) => r.topic === eqTopic).length;
      return Promise.resolve({ data: null, error: base.error, count }).then(resolve);
    }
    return Promise.resolve(base).then(resolve);
  };
  return b;
}

const fakeClient = {
  auth: {
    getSession: () => Promise.resolve({ data: { session: { user: { id: 'me' } } } }),
    getUser: () => Promise.resolve({ data: { user: { id: 'me' } }, error: null }),
  },
  from: (table: string) => builder(table),
  storage: {
    from: () => ({
      createSignedUrl: (path: string) =>
        Promise.resolve({ data: { signedUrl: `https://signed/${path}` } }),
    }),
  },
};

function postRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'post-1', user_id: 'author-1', body: 'quiet cafe reading',
    visibility: 'public',
    created_at: '2026-12-14T00:00:00Z', updated_at: '2026-12-14T00:00:00Z',
    profiles: { username: 'doyun', display_name: 'Doyun' },
    likes: [], comments: [], post_topics: [{ topic: 'Books' }],
    post_media: [], saved_posts: [],
    ...overrides,
  };
}

function feedPost(overrides: Partial<FeedPost> = {}): FeedPost {
  return {
    id: 'p1', authorId: 'a1', mine: false, displayName: 'A', username: 'a',
    body: 'hello', createdAt: '2026-12-14T00:00:00Z', likeCount: 0,
    likedByMe: false, commentCount: 0, topics: [], imageUrls: [],
    sample: false, visibility: 'public', savedByMe: false, edited: false, pinned: false, locationTag: null, scheduledAt: null,
    ...overrides,
  };
}

function meetup(overrides: Partial<Meetup> = {}): Meetup {
  return {
    id: 'm1', communityId: 'c1', communityName: 'Readers', topic: 'Books',
    title: 'Reading', description: '', startsAt: '2026-12-20T01:00:00Z',
    timezone: 'Asia/Seoul', location: 'Yeonnam, Seoul', capacity: 8, priceKrw: 0,
    goingCount: 1, waitlistCount: 0, waitlistedByMe: false, rsvpedByMe: false, mine: false, member: false,
    joinPolicy: 'open', visibility: 'public', coverUrl: null, myRole: null, myStatus: null, past: false, sample: false, ...overrides,
  };
}

const filters = { query: '', topic: 'all', region: '', sort: 'latest' as const };

beforeEach(() => {
  state.calls = [];
  state.results = new Map();
  state.results.set('blocks.select', { data: [], error: null });
});

describe('sanitizeSearchTerm', () => {
  it('strips wildcards and or() delimiters', () => {
    expect(sanitizeSearchTerm('  ca%fe_,(x)* ')).toBe('ca fe x');
    expect(sanitizeSearchTerm('%_%')).toBe('');
  });
});

describe('sorting', () => {
  it('sorts posts latest and popular', () => {
    const older = feedPost({ id: 'old', createdAt: '2026-12-10T00:00:00Z', likeCount: 9 });
    const newer = feedPost({ id: 'new', createdAt: '2026-12-14T00:00:00Z', likeCount: 1 });
    expect(sortPosts([older, newer], 'latest').map((p) => p.id)).toEqual(['new', 'old']);
    expect(sortPosts([newer, older], 'popular').map((p) => p.id)).toEqual(['old', 'new']);
  });

  it('sorts meetups soonest and by going count', () => {
    const soon = meetup({ id: 'soon', startsAt: '2026-12-15T00:00:00Z', goingCount: 1 });
    const big = meetup({ id: 'big', startsAt: '2026-12-25T00:00:00Z', goingCount: 9 });
    expect(sortMeetups([big, soon], 'latest').map((m) => m.id)).toEqual(['soon', 'big']);
    expect(sortMeetups([soon, big], 'popular').map((m) => m.id)).toEqual(['big', 'soon']);
  });
});

describe('popular topics', () => {
  it('ranks by real counts', () => {
    const counts = new Map([['Books', 2], ['Running', 5], ['Cooking', 5]]);
    expect(rankTopics(counts)).toEqual(['Running', 'Cooking', 'Books']);
  });

  it('labels the fallback as not from data', async () => {
    state.results.set('post_topics.select', { data: [], error: null });
    const result = await getPopularTopics();
    expect(result.fromData).toBe(false);
    expect(result.topics.length).toBeGreaterThan(0);
  });

  it('uses real post_topics counts when present', async () => {
    state.results.set('post_topics.select', {
      data: [{ topic: 'Running' }, { topic: 'Running' }, { topic: 'Books' }],
      error: null,
    });
    const result = await getPopularTopics();
    expect(result).toEqual({ topics: ['Running', 'Books'], fromData: true });
  });
});

describe('searchPosts', () => {
  it('searches body text and hides blocked authors', async () => {
    state.results.set('posts.select', {
      data: [
        postRow({ id: 'keep', user_id: 'author-1' }),
        postRow({ id: 'hide', user_id: 'blocked-1' }),
      ],
      error: null,
    });
    state.results.set('blocks.select', { data: [{ blocked_id: 'blocked-1' }], error: null });
    const result = await searchPosts({ ...filters, query: 'cafe' });
    expect(result.map((p) => p.id)).toEqual(['keep']);
    expect(state.calls.some((c) => c.startsWith('posts.ilike'))).toBe(true);
  });

  it('returns empty without querying posts when the topic has none', async () => {
    state.results.set('post_topics.select', { data: [], error: null });
    const result = await searchPosts({ ...filters, topic: 'Books' });
    expect(result).toEqual([]);
    expect(state.calls.some((c) => c.startsWith('posts.select'))).toBe(false);
  });
});

describe('searchMembers', () => {
  it('only queries public profiles and removes blocked members', async () => {
    state.results.set('profiles.select', {
      data: [
        {
          id: 'keep', username: 'mina', display_name: 'Mina', avatar_path: null,
          bio: 'runner', city: 'Seoul', interests: ['Running'], visibility: 'public',
        },
        {
          id: 'blocked-1', username: 'bad', display_name: 'Bad', avatar_path: null,
          bio: '', city: 'Seoul', interests: [], visibility: 'public',
        },
      ],
      error: null,
    });
    state.results.set('blocks.select', { data: [{ blocked_id: 'blocked-1' }], error: null });
    const result = await searchMembers({ ...filters, query: 'mina', topic: 'Running', region: 'Seoul' });
    expect(result.map((m) => m.id)).toEqual(['keep']);
    expect(state.calls).toContain('profiles.eq:["visibility","public"]');
    expect(state.calls.some((c) => c.startsWith('profiles.overlaps'))).toBe(true);
    expect(state.calls.some((c) => c.startsWith('profiles.ilike'))).toBe(true);
  });
});

describe('searchMeetups', () => {
  it('filters by query, topic, and region over the RLS-scoped set', async () => {
    state.results.set('community_events.select', {
      data: [
        {
          id: 'event-1', community_id: 'c1', created_by: 'host-1',
          title: 'Saturday reading', starts_at: '2026-12-20T01:00:00Z',
          timezone: 'Asia/Seoul', location: 'Yeonnam, Seoul', capacity: 8,
          communities: { name: 'Readers', description: 'Quiet', topic: 'Books', join_policy: 'open' },
          event_rsvps: [{ user_id: 'a', status: 'going' }],
        },
        {
          id: 'event-2', community_id: 'c2', created_by: 'host-2',
          title: 'Sunrise run', starts_at: '2026-12-21T01:00:00Z',
          timezone: 'Asia/Seoul', location: 'Yeouido, Seoul', capacity: 20,
          communities: { name: 'Runners', description: 'Run', topic: 'Running', join_policy: 'open' },
          event_rsvps: [],
        },
      ],
      error: null,
    });
    state.results.set('community_members.select', { data: [], error: null });
    const result = await searchMeetups({
      query: 'reading', topic: 'Books', region: 'Yeonnam', sort: 'latest',
    });
    expect(result.sample).toBe(false);
    expect(result.meetups.map((m) => m.id)).toEqual(['event-1']);
  });
});

describe('categories and recent searches', () => {
  it('maps the eight plan categories to topics', () => {
    expect(EXPLORE_CATEGORIES.map((c) => c.id)).toEqual([
      'sports', 'travel', 'food', 'culture', 'selfdev', 'hobby', 'pets', 'volunteer',
    ]);
    expect(filterTopics({ ...filters, category: 'food' })).toEqual(['Cafes', 'Cooking']);
    expect(filterTopics({ ...filters, topic: 'Books', category: 'food' })).toEqual(['Books']);
    expect(filterTopics(filters)).toBeNull();
  });

  it('keeps recent searches deduped and capped', () => {
    expect(addRecentSearch(['cafe', 'run'], 'Cafe')).toEqual(['Cafe', 'run']);
    expect(addRecentSearch([], '  ')).toEqual([]);
    expect(parseRecentSearches('["a", 1, "b"]')).toEqual(['a', 'b']);
    expect(parseRecentSearches('nope')).toEqual([]);
  });
});

describe('meetup filters', () => {
  const now = new Date('2026-12-15T00:00:00Z');
  const list = [
    meetup({ id: 'today-free-open', startsAt: '2026-12-15T10:00:00Z' }),
    meetup({ id: 'week-paid-approval', startsAt: '2026-12-20T10:00:00Z', priceKrw: 10000, joinPolicy: 'approval' }),
    meetup({ id: 'full', startsAt: '2026-12-16T10:00:00Z', capacity: 2, goingCount: 2 }),
    meetup({ id: 'past', startsAt: '2026-12-10T10:00:00Z', past: true }),
  ];
  it('filters by date, recruiting, price, and join policy', () => {
    expect(filterMeetups(list, { ...filters, when: 'today' }, now).map((m) => m.id))
      .toEqual(['today-free-open']);
    expect(filterMeetups(list, { ...filters, when: 'week', recruitingOnly: true }, now).map((m) => m.id))
      .toEqual(['today-free-open', 'week-paid-approval']);
    expect(filterMeetups(list, { ...filters, price: 'paid' }, now).map((m) => m.id))
      .toEqual(['week-paid-approval']);
    expect(filterMeetups(list, { ...filters, joinPolicy: 'approval' }, now).map((m) => m.id))
      .toEqual(['week-paid-approval']);
  });
});
