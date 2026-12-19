import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  followMember, getFollowCounts, getFollowList, getMemberProfile, getMyFollowingIds, unfollowMember,
} from './followApi';

vi.mock('../../lib/supabase/client', () => ({ getSupabaseClient: vi.fn() }));

type Call = [string, ...unknown[]];
type Result = { data: unknown; error: unknown; count?: number };

/** Minimal chainable PostgREST builder; the resolver sees table + calls. */
function fakeClient(resolver: (table: string, calls: Call[]) => Result) {
  const recorded: { table: string; calls: Call[] }[] = [];
  const client = {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'me' } }, error: null }),
    },
    storage: {
      from: () => ({
        createSignedUrl: vi.fn().mockResolvedValue({ data: { signedUrl: 'https://img.test/a' }, error: null }),
      }),
    },
    from: (table: string) => {
      const calls: Call[] = [];
      recorded.push({ table, calls });
      const builder: Record<string, unknown> = {};
      for (const method of ['select', 'eq', 'neq', 'in', 'order', 'limit', 'is', 'insert', 'delete']) {
        builder[method] = (...args: unknown[]) => { calls.push([method, ...args]); return builder; };
      }
      builder.maybeSingle = () => Promise.resolve(resolver(table, calls));
      builder.then = (resolve: (value: Result) => void) => resolve(resolver(table, calls));
      return builder;
    },
  };
  vi.mocked(getSupabaseClient).mockReturnValue(client as never);
  return recorded;
}

const ok = (data: unknown = null): Result => ({ data, error: null });
const noBlock = (table: string) => (table === 'blocks' ? ok(null) : ok(null));

beforeEach(() => { vi.clearAllMocks(); });

describe('followMember', () => {
  it('inserts an active follow for a public profile', async () => {
    const recorded = fakeClient(noBlock);
    await expect(followMember('u2', 'public')).resolves.toBe('active');
    const insert = recorded.find((r) => r.table === 'follows');
    expect(insert?.calls).toContainEqual([
      'insert', { follower_id: 'me', followed_id: 'u2', status: 'active' },
    ]);
  });

  it('inserts a pending request for a private profile', async () => {
    const recorded = fakeClient(noBlock);
    await expect(followMember('u2', 'private')).resolves.toBe('pending');
    const insert = recorded.find((r) => r.table === 'follows');
    expect(insert?.calls).toContainEqual([
      'insert', { follower_id: 'me', followed_id: 'u2', status: 'pending' },
    ]);
  });

  it('refuses to follow a member I blocked, without inserting', async () => {
    const recorded = fakeClient((table) => (
      table === 'blocks' ? ok({ blocked_id: 'u2' }) : ok(null)
    ));
    await expect(followMember('u2', 'public')).rejects.toThrow('blocked');
    expect(recorded.some((r) => r.table === 'follows')).toBe(false);
  });

  it('refuses to follow myself', async () => {
    fakeClient(noBlock);
    await expect(followMember('me', 'public')).rejects.toThrow('cannot-follow-self');
  });
});

describe('unfollowMember', () => {
  it('deletes only my follow row', async () => {
    const recorded = fakeClient(() => ok(null));
    await unfollowMember('u2');
    const del = recorded.find((r) => r.table === 'follows');
    expect(del?.calls).toEqual([
      ['delete'], ['eq', 'follower_id', 'me'], ['eq', 'followed_id', 'u2'],
    ]);
  });
});

describe('following ids and counts', () => {
  it('returns ids I actively follow', async () => {
    fakeClient(() => ok([{ followed_id: 'u2' }, { followed_id: 'u3' }]));
    await expect(getMyFollowingIds()).resolves.toEqual(['u2', 'u3']);
  });

  it('counts active followers and following', async () => {
    fakeClient((_table, calls) => {
      const eqFollowed = calls.some((c) => c[0] === 'eq' && c[1] === 'followed_id');
      return { data: null, error: null, count: eqFollowed ? 5 : 3 };
    });
    await expect(getFollowCounts('me')).resolves.toEqual({ followerCount: 5, followingCount: 3 });
  });
});

describe('getMemberProfile', () => {
  it('reports an RLS-hidden profile as unavailable with my block state', async () => {
    fakeClient((table) => {
      if (table === 'blocks') return ok({ blocked_id: 'u2' });
      if (table === 'follows') return { data: null, error: null, count: 0 };
      return ok(null);
    });
    const result = await getMemberProfile('u2');
    expect(result.profile).toBeNull();
    expect(result.blockedByMe).toBe(true);
    expect(result.followStatus).toBe('none');
    expect(result.posts).toEqual([]);
  });

  it('maps a visible profile with follow status and posts', async () => {
    fakeClient((table, calls) => {
      if (table === 'profiles') {
        return ok({
          id: 'u2', username: 'mina', display_name: 'Mina', avatar_path: null,
          bio: 'Runner', city: 'Seoul', interests: ['Running'], visibility: 'public',
        });
      }
      if (table === 'blocks') return ok(null);
      if (table === 'follows') {
        const isCount = calls.some((c) => c[0] === 'select'
          && typeof c[2] === 'object' && c[2] !== null && 'count' in (c[2] as object));
        return isCount ? { data: null, error: null, count: 1 } : ok({ status: 'active' });
      }
      if (table === 'posts') {
        return ok([{
          id: 'p1', body: 'Hello', created_at: '2026-12-13T00:00:00Z',
          likes: [{ user_id: 'me' }], comments: [], post_topics: [{ topic: 'Running' }],
          post_media: [],
        }]);
      }
      return ok(null);
    });
    const result = await getMemberProfile('u2');
    expect(result.profile?.displayName).toBe('Mina');
    expect(result.profile?.interests).toEqual(['Running']);
    expect(result.followStatus).toBe('active');
    // Other members' counts undercount under "follows read", so they
    // stay null (preparing) instead of showing a wrong number.
    expect(result.followerCount).toBeNull();
    expect(result.followingCount).toBeNull();
    expect(result.posts).toHaveLength(1);
    expect(result.posts[0].likeCount).toBe(1);
  });
});

describe('getFollowList', () => {
  it('maps visible followers and marks who I already follow', async () => {
    fakeClient((table, calls) => {
      if (table === 'follows') {
        const selects = calls.filter((c) => c[0] === 'select').map((c) => c[1]);
        // My following ids query selects followed_id for follower me.
        const mine = calls.some((c) => c[0] === 'eq' && c[1] === 'follower_id' && c[2] === 'me');
        if (mine && selects.includes('followed_id')) {
          return ok([{ followed_id: 'u2' }]);
        }
        return ok([{ follower_id: 'u2' }, { follower_id: 'u3' }, { follower_id: 'u2' }]);
      }
      if (table === 'profiles') {
        return ok([{
          id: 'u2', username: 'mina', display_name: 'Mina', avatar_path: null,
          bio: '', city: 'Seoul', interests: ['Running'],
          primary_interest: 'Running', visibility: 'public',
        }]);
      }
      return ok(null);
    });
    const list = await getFollowList('me', 'followers');
    // u3 is hidden by RLS and drops out; u2 appears once.
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      id: 'u2', username: 'mina', primaryInterest: 'Running', following: true,
    });
  });
});
