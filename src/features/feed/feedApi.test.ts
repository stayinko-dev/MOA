import { describe, expect, it, vi } from 'vitest';
import { formatFeedPost, loadFeedPosts } from './feedApi';

describe('feed data mapping', () => {
  it('keeps the authenticated author id and maps database interactions and media', async () => {
    const client = {
      storage: { from: vi.fn(() => ({ createSignedUrl: vi.fn(async (path: string) => ({ data: { signedUrl: `signed:${path}` }, error: null })) })) },
    } as never;
    const now = new Date().toISOString();
    const post = await formatFeedPost(
      client,
      { id: 'post-1', user_id: 'user-1', body: 'A title\nA note', created_at: now },
      'user-1',
      { id: 'user-1', username: 'moa_member', display_name: 'MOA Member' },
      [{ post_id: 'post-1', storage_path: 'user-1/posts/image.webp', media_type: 'image', position: 0 }],
      [{ post_id: 'post-1', topic: 'Travel' }],
      [{ post_id: 'post-1', user_id: 'user-1' }],
      [{ id: 'comment-1', post_id: 'post-1', user_id: 'user-2', body: 'Looks lovely', created_at: now }],
      [{ post_id: 'post-1' }],
      new Map([['user-2', { id: 'user-2', username: 'friend', display_name: 'Friend' }]]),
    );

    expect(post.author).toMatchObject({ id: 'user-1', name: 'MOA Member', handle: '@moa_member' });
    expect(post).toMatchObject({ category: 'Travel', title: 'A title', note: 'A note', isMine: true, isLiked: true, isSaved: true, likes: 1 });
    expect(post.imageUrl).toBe('signed:user-1/posts/image.webp');
    expect(post.comments[0]).toMatchObject({ authorId: 'user-2', author: 'Friend', text: 'Looks lovely' });
    expect(post.createdAt).toMatch(/now|second/i);
  });

  it('returns an empty feed without issuing follow-up queries', async () => {
    const query = { limit: vi.fn(async () => ({ data: [], error: null })), order: vi.fn() };
    query.order.mockReturnValue(query);
    const select = vi.fn(() => query);
    const from = vi.fn(() => ({ select }));
    const client = { from } as never;

    await expect(loadFeedPosts(client, 'user-1')).resolves.toEqual([]);
    expect(from).toHaveBeenCalledTimes(1);
    expect(from).toHaveBeenCalledWith('posts');
  });
});
