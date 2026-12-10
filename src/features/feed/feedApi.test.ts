import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
import { addPostComment, createFeedPost, deleteFeedPost, formatFeedPost, loadFeedPosts } from './feedApi';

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
  it('keeps a saved comment successful when the optional author lookup fails', async () => {
    const comment = { id: 'comment-1', post_id: 'post-1', user_id: 'user-1', body: 'Nice trip', created_at: new Date().toISOString() };
    const commentQuery = { insert: vi.fn(() => ({ select: vi.fn(() => ({ single: vi.fn(async () => ({ data: comment, error: null })) })) })) };
    const profileQuery = { select: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle: vi.fn(async () => ({ data: null, error: new Error('temporary read failure') })) })) })) };
    const client = { from: vi.fn((table: string) => table === 'comments' ? commentQuery : profileQuery) } as never;

    await expect(addPostComment(client, 'post-1', 'user-1', 'Nice trip')).resolves.toMatchObject({
      id: 'comment-1', authorId: 'user-1', author: 'MOA member', text: 'Nice trip',
    });
    expect(commentQuery.insert).toHaveBeenCalledOnce();
  });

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

function postUploadClient(onUpload: (file: File) => void) {
  const now = '2026-12-10T10:00:00.000Z';
  const post = { id: 'post-1', user_id: 'user-1', body: 'A title\nA note', created_at: now };
  const mediaRows: { post_id: string; storage_path: string; media_type: 'image' | 'video'; position: number }[] = [];
  const client = {
    from: vi.fn((table: string) => {
      if (table === 'posts') return { insert: () => ({ select: () => ({ single: async () => ({ data: post, error: null }) }) }) };
      if (table === 'post_topics') return {
        insert: async () => ({ error: null }),
        select: () => ({ eq: async () => ({ data: [{ post_id: 'post-1', topic: 'Travel' }], error: null }) }),
      };
      if (table === 'post_media') return {
        insert: async (row: (typeof mediaRows)[number]) => { mediaRows.push(row); return { error: null }; },
        select: () => ({ eq: async () => ({ data: mediaRows, error: null }) }),
      };
      if (table === 'profiles') return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'user-1', username: 'moa_member', display_name: 'MOA Member' }, error: null }) }) }) };
      throw new Error('Unexpected table ' + table);
    }),
    storage: {
      from: () => ({
        upload: async (_path: string, file: File) => { onUpload(file); return { error: null }; },
        createSignedUrl: async (path: string) => ({ data: { signedUrl: 'signed:' + path }, error: null }),
        remove: async () => ({ data: [], error: null }),
      }),
    },
  };
  return client as never;
}

function installImageEncoder(options: { width?: number; height?: number; output?: Blob | null } = {}) {
  const bitmap = { width: options.width ?? 4000, height: options.height ?? 2000, close: vi.fn() };
  const decode = vi.fn(async () => bitmap);
  vi.stubGlobal('createImageBitmap', decode);
  const canvas = document.createElement('canvas');
  const drawImage = vi.fn();
  vi.spyOn(canvas, 'getContext').mockReturnValue({ drawImage } as never);
  Object.defineProperty(canvas, 'toBlob', {
    configurable: true,
    value: (callback: BlobCallback) => callback(options.output === undefined ? new Blob([new Uint8Array(2048)], { type: 'image/webp' }) : options.output),
  });
  const createElement = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation(((tagName: string, options?: ElementCreationOptions) => tagName === 'canvas' ? canvas : createElement(tagName, options)) as typeof document.createElement);
  return { bitmap, canvas, decode, drawImage };
}

describe('post image compression', () => {
  it('uploads resized images as smaller WebP files and releases the decoded bitmap', async () => {
    const image = new File([new Uint8Array(800_000)], 'cover.png', { type: 'image/png', lastModified: 123 });
    const state = installImageEncoder();
    const uploaded: File[] = [];
    const stages: string[] = [];

    await createFeedPost(postUploadClient((file) => { uploaded.push(file); }), 'user-1', { title: 'A title', body: 'A note', topic: 'Travel', file: image }, (stage) => stages.push(stage));

    expect(uploaded[0]).toBeInstanceOf(File);
    expect(uploaded[0].name).toBe('cover.webp');
    expect(uploaded[0].type).toBe('image/webp');
    expect(uploaded[0].size).toBe(2048);
    expect(state.canvas.width).toBe(1920);
    expect(state.canvas.height).toBe(960);
    expect(state.drawImage).toHaveBeenCalledWith(state.bitmap, 0, 0, 1920, 960);
    expect(state.bitmap.close).toHaveBeenCalledOnce();
    expect(stages).toContain('optimizing');
  });

  it('keeps HEIC and video files in their original format', async () => {
    const heic = new File([new Uint8Array(100)], 'photo.heic', { type: 'image/heic' });
    const video = new File([new Uint8Array(100)], 'clip.mp4', { type: 'video/mp4' });
    const decode = vi.fn(async () => { throw new Error('should not decode'); });
    vi.stubGlobal('createImageBitmap', decode);
    const uploaded: File[] = [];
    const client = postUploadClient((file) => uploaded.push(file));

    await createFeedPost(client, 'user-1', { title: 'HEIC', body: 'Photo', topic: 'Travel', file: heic });
    await createFeedPost(client, 'user-1', { title: 'Video', body: 'Clip', topic: 'Travel', file: video });

    expect(uploaded[0]).toBe(heic);
    expect(uploaded[1]).toBe(video);
    expect(decode).not.toHaveBeenCalled();
  });

  it('falls back to the original image when the browser cannot encode WebP', async () => {
    const image = new File([new Uint8Array(800_000)], 'cover.jpg', { type: 'image/jpeg' });
    installImageEncoder({ output: null });
    const uploaded: File[] = [];

    await createFeedPost(postUploadClient((file) => { uploaded.push(file); }), 'user-1', { title: 'A title', body: 'A note', topic: 'Travel', file: image });

    expect(uploaded[0]).toBe(image);
  });
});





