import { describe, expect, it, vi } from 'vitest';
import { loadShorts } from './shortsApi';
import { loadFeedPosts } from '../feed/feedApi';

vi.mock('../feed/feedApi', () => ({ loadFeedPosts: vi.fn() }));

function query(result: { data: unknown[]; error: Error | null }) {
  const chain: any = {
    select: vi.fn(() => chain), eq: vi.fn(() => chain), in: vi.fn(() => chain), order: vi.fn(() => chain),
    limit: vi.fn(async () => result),
  };
  return chain;
}

describe('short video feed', () => {
  it('requests public videos from public-profile authors and returns videos only', async () => {
    const media = query({ data: [{ post_id: 'post-1' }, { post_id: 'post-2' }], error: null });
    const posts = query({ data: [{ id: 'post-1', user_id: 'creator-1' }, { id: 'post-2', user_id: 'creator-2' }], error: null });
    const profiles = query({ data: [{ id: 'creator-1' }], error: null });
    const follows = query({ data: [{ followed_id: 'creator-1', status: 'active' }], error: null });
    const client = { from: vi.fn((table: string) => table === 'post_media' ? media : table === 'posts' ? posts : table === 'profiles' ? profiles : follows) } as never;
    vi.mocked(loadFeedPosts).mockResolvedValue([
      { id: 'post-1', author: { id: 'creator-1' }, videoUrl: 'signed:clip.mp4' },
      { id: 'post-image', videoUrl: '' },
    ] as never);

    const shorts = await loadShorts(client, 'viewer-1');

    expect(media.eq).toHaveBeenCalledWith('media_type', 'video');
    expect(posts.eq).toHaveBeenCalledWith('visibility', 'public');
    expect(profiles.eq).toHaveBeenCalledWith('visibility', 'public');
    expect(follows.eq).toHaveBeenCalledWith('follower_id', 'viewer-1');
    expect(loadFeedPosts).toHaveBeenCalledWith(client, 'viewer-1', { postIds: ['post-1'] });
    expect(shorts.map((post) => [post.id, post.follow_status])).toEqual([['post-1', 'active']]);
  });

  it('does not issue dependent queries when there are no video uploads', async () => {
    const media = query({ data: [], error: null });
    const from = vi.fn(() => media);
    const client = { from } as never;
    await expect(loadShorts(client, 'viewer-1')).resolves.toEqual([]);
    expect(from).toHaveBeenCalledOnce();
    expect(loadFeedPosts).not.toHaveBeenCalled();
  });
});
