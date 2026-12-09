import { describe, expect, it, vi } from 'vitest';
import { deleteFeedPost, formatFeedPost, loadFeedPosts } from './feedApi';

function deletionClient(storageResult: { data: { name: string }[] | null; error: Error | null }) {
  const mediaQuery: any = {
    select: vi.fn(() => mediaQuery),
    eq: vi.fn(() => mediaQuery),
    then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [{ storage_path: 'user-1/posts/photo.webp' }], error: null }).then(resolve),
  };
  const postQuery: any = {
    delete: vi.fn(() => postQuery),
    eq: vi.fn(() => postQuery),
    select: vi.fn(() => postQuery),
    maybeSingle: vi.fn(async () => ({ data: { id: 'post-1' }, error: null })),
  };
  return {
    from: vi.fn((table: string) => table === 'post_media' ? mediaQuery : postQuery),
    storage: { from: vi.fn(() => ({ remove: vi.fn(async () => storageResult) })) },
  } as never;
}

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

  it('reports retained media when Storage omits a report-protected object', async () => {
    const client = deletionClient({ data: [], error: null });
    await expect(deleteFeedPost(client, 'post-1', 'user-1')).resolves.toEqual({ mediaCleanupPending: true });
  });

  it('allows ordinary unreported media cleanup to complete', async () => {
    const path = 'user-1/posts/photo.webp';
    const client = deletionClient({ data: [{ name: path }], error: null });
    await expect(deleteFeedPost(client, 'post-1', 'user-1')).resolves.toEqual({ mediaCleanupPending: false });
  });
});
