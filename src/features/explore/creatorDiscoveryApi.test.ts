import { describe, expect, it, vi } from 'vitest';
import { loadCreatorDiscovery } from './creatorDiscoveryApi';

function resultQuery(result: { data: unknown[]; error: Error | null }) {
  const query: any = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    order: vi.fn(() => query),
    in: vi.fn(() => query),
    limit: vi.fn(async () => result),
    then: (resolve: (value: typeof result) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(result).then(resolve, reject),
  };
  return query;
}

describe('creator discovery', () => {
  it('ranks recent public contributors and uses only public profiles and the viewer follow edges', async () => {
    const posts = resultQuery({ data: [
      { user_id: 'creator-1', created_at: '2026-12-10T12:00:00Z' },
      { user_id: 'viewer-1', created_at: '2026-12-10T11:00:00Z' },
      { user_id: 'creator-2', created_at: '2026-12-10T10:00:00Z' },
      { user_id: 'creator-1', created_at: '2026-12-10T09:00:00Z' },
    ], error: null });
    const profiles = resultQuery({ data: [
      { id: 'creator-1', username: 'mina', display_name: 'Mina Park', bio: 'Cooking every day.', avatar_path: 'creator-1/avatar.webp', interests: ['Cooking'] },
      { id: 'creator-2', username: 'lee', display_name: 'Lee', bio: '', avatar_path: null, interests: [] },
    ], error: null });
    const follows = resultQuery({ data: [{ followed_id: 'creator-1', status: 'active' }], error: null });
    const storage = { createSignedUrl: vi.fn(async () => ({ data: { signedUrl: 'signed:avatar' }, error: null })) };
    const client = {
      from: vi.fn((table: string) => table === 'posts' ? posts : table === 'profiles' ? profiles : follows),
      storage: { from: vi.fn(() => storage) },
    } as never;

    const creators = await loadCreatorDiscovery(client, 'viewer-1');

    expect(posts.eq).toHaveBeenCalledWith('visibility', 'public');
    expect(profiles.eq).toHaveBeenCalledWith('visibility', 'public');
    expect(follows.eq).toHaveBeenCalledWith('follower_id', 'viewer-1');
    expect(creators.map((creator) => [creator.id, creator.recent_post_count])).toEqual([['creator-1', 2], ['creator-2', 1]]);
    expect(creators[0]).toMatchObject({ display_name: 'Mina Park', avatar_url: 'signed:avatar', follow_status: 'active' });
    expect(storage.createSignedUrl).toHaveBeenCalledWith('creator-1/avatar.webp', 3600);
  });

  it('skips profile and follow queries when the public post window is empty', async () => {
    const posts = resultQuery({ data: [], error: null });
    const from = vi.fn(() => posts);
    await expect(loadCreatorDiscovery({ from } as never, 'viewer-1')).resolves.toEqual([]);
    expect(from).toHaveBeenCalledOnce();
  });
});
