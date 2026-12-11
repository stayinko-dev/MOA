import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); window.localStorage.clear(); });
import { addPostComment, createFeedPost, deleteFeedPost, formatFeedPost, loadFeedPosts } from './feedApi';

function deletionClient(
  storageResult: { data: { name: string }[] | null; error: Error | null },
  postDeleteResult: { data: { id: string } | null; error: Error | null } = { data: { id: 'post-1' }, error: null },
  mediaRows = [{ storage_path: 'user-1/posts/photo.webp' }],
) {
  const mediaQuery: any = {
    select: vi.fn(() => mediaQuery),
    eq: vi.fn(() => mediaQuery),
    then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: mediaRows, error: null }).then(resolve),
  };
  const postQuery: any = {
    delete: vi.fn(() => postQuery),
    eq: vi.fn(() => postQuery),
    select: vi.fn(() => postQuery),
    maybeSingle: vi.fn(async () => postDeleteResult),
  };
  const postDelete = postQuery.maybeSingle;
  const storageRemove = vi.fn(async () => storageResult);
  return Object.assign({
    from: vi.fn((table: string) => table === 'post_media' ? mediaQuery : postQuery),
    storage: { from: vi.fn(() => ({ remove: storageRemove })) },
  } as never, { postDelete, storageRemove });
}

describe('feed data mapping', () => {
  it('recovers an already saved post after the insert response is lost', async () => {
    const requestId = 'fcf0371a-f1b1-4b06-af56-31f3b437b2a4';
    const stored = { id: requestId, user_id: 'user-1', body: 'A title\nA note', created_at: new Date().toISOString() };
    const filters: Record<string, unknown> = {};
    const lookup: any = { eq: vi.fn((key: string, value: unknown) => { filters[key] = value; return lookup; }), maybeSingle: vi.fn(async () => ({ data: stored, error: null })) };
    const insertBuilder = { select: vi.fn(() => insertBuilder), single: vi.fn().mockResolvedValueOnce({ data: null, error: { message: 'network timeout' } }).mockResolvedValueOnce({ data: null, error: { code: '23505', message: 'duplicate key' } }) };
    const insert = vi.fn(() => insertBuilder);
    const topicsRead = { eq: vi.fn(async () => ({ data: [{ post_id: requestId, topic: 'Travel' }], error: null })) };
    const client = {
      from: vi.fn((table: string) => {
        if (table === 'posts') return { insert, select: vi.fn(() => lookup) };
        if (table === 'post_topics') return { insert: vi.fn(async () => ({ error: null })), select: vi.fn(() => topicsRead) };
        if (table === 'post_media') return { select: vi.fn(() => ({ eq: vi.fn(async () => ({ data: [], error: null })) })) };
        if (table === 'profiles') return { select: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle: vi.fn(async () => ({ data: { id: 'user-1', username: 'alex', display_name: 'Alex' }, error: null })) })) })) };
        throw new Error('Unexpected table ' + table);
      }),
      storage: { from: vi.fn(() => ({ createSignedUrl: vi.fn() })) },
    } as never;

    const draft = { title: 'A title', body: 'A note', topic: 'Travel', requestId };
    await expect(createFeedPost(client, 'user-1', draft)).rejects.toThrow('network timeout');
    await expect(createFeedPost(client, 'user-1', draft)).resolves.toMatchObject({ id: requestId, title: 'A title', category: 'Travel' });
    expect(insert).toHaveBeenNthCalledWith(1, { id: requestId, user_id: 'user-1', body: 'A title\nA note', visibility: 'public' });
    expect(insert).toHaveBeenNthCalledWith(2, { id: requestId, user_id: 'user-1', body: 'A title\nA note', visibility: 'public' });
    expect(filters).toEqual({ id: requestId, user_id: 'user-1' });
  });

  it('rejects a post request ID when existing post text differs', async () => {
    const requestId = 'fcf0371a-f1b1-4b06-af56-31f3b437b2a4';
    const lookup: any = { eq: vi.fn(() => lookup), maybeSingle: vi.fn(async () => ({ data: { id: requestId, user_id: 'user-1', body: 'Other content', created_at: new Date().toISOString() }, error: null })) };
    const insertBuilder = { select: vi.fn(() => insertBuilder), single: vi.fn(async () => ({ data: null, error: { code: '23505', message: 'duplicate key' } })) };
    const client = { from: vi.fn((table: string) => table === 'posts' ? { insert: vi.fn(() => insertBuilder), select: vi.fn(() => lookup) } : {}) } as never;

    await expect(createFeedPost(client, 'user-1', { title: 'A title', body: 'A note', topic: 'Travel', requestId })).rejects.toMatchObject({ code: 'MOA_IDEMPOTENCY_CONFLICT' });
  });

  it('recovers a comment with the same request ID after its insert response is lost', async () => {
    const requestId = 'd7a77113-8025-44ce-a1ae-31f6c3e1840a';
    const stored = { id: requestId, post_id: 'post-1', user_id: 'user-1', body: 'Nice trip', created_at: new Date().toISOString() };
    const lookup: any = { eq: vi.fn(() => lookup), maybeSingle: vi.fn(async () => ({ data: stored, error: null })) };
    const insertBuilder = { select: vi.fn(() => insertBuilder), single: vi.fn(async () => ({ data: null, error: { code: '23505', message: 'duplicate key' } })) };
    const insert = vi.fn(() => insertBuilder);
    const profileQuery = { select: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle: vi.fn(async () => ({ data: { id: 'user-1', username: 'alex', display_name: 'Alex' }, error: null })) })) })) };
    const client = {
      from: vi.fn((table: string) => table === 'comments' ? { insert, select: vi.fn(() => lookup) } : profileQuery),
    } as never;

    await expect(addPostComment(client, 'post-1', 'user-1', 'Nice trip', requestId)).resolves.toMatchObject({ id: requestId, text: 'Nice trip', author: 'Alex' });
    expect(insert).toHaveBeenCalledWith({ id: requestId, post_id: 'post-1', user_id: 'user-1', body: 'Nice trip' });
  });

  it('rejects a duplicate comment request ID when its saved text differs', async () => {
    const requestId = 'd7a77113-8025-44ce-a1ae-31f6c3e1840a';
    const lookup: any = { eq: vi.fn(() => lookup), maybeSingle: vi.fn(async () => ({ data: { id: requestId, post_id: 'post-1', user_id: 'user-1', body: 'Different text', created_at: new Date().toISOString() }, error: null })) };
    const insertBuilder = { select: vi.fn(() => insertBuilder), single: vi.fn(async () => ({ data: null, error: { code: '23505', message: 'duplicate key' } })) };
    const client = {
      from: vi.fn((table: string) => table === 'comments'
        ? { insert: vi.fn(() => insertBuilder), select: vi.fn(() => lookup) }
        : { select: vi.fn() }),
    } as never;

    await expect(addPostComment(client, 'post-1', 'user-1', 'New text', requestId)).rejects.toMatchObject({ code: 'MOA_IDEMPOTENCY_CONFLICT' });
  });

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
    await expect(deleteFeedPost(client, 'post-1', 'user-1')).resolves.toEqual({ mediaCleanupPending: true, cleanupRetryable: false });
  });

  it('allows ordinary unreported media cleanup to complete', async () => {
    const path = 'user-1/posts/photo.webp';
    const client = deletionClient({ data: [{ name: path }], error: null });
    await expect(deleteFeedPost(client, 'post-1', 'user-1')).resolves.toEqual({ mediaCleanupPending: false, cleanupRetryable: false });
  });

  it('retains media paths and retries cleanup after the post row has already been deleted', async () => {
    const path = 'user-1/posts/photo.webp';
    const failedStorage = deletionClient({ data: null, error: new Error('network timeout') });
    await expect(deleteFeedPost(failedStorage, 'post-1', 'user-1')).resolves.toEqual({ mediaCleanupPending: true, cleanupRetryable: true });
    expect(window.localStorage.getItem('moa:pending-post-media-cleanup:user-1:post-1')).toContain(path);

    const retriedStorage = deletionClient({ data: [{ name: path }], error: null }, { data: null, error: null }, []);
    await expect(deleteFeedPost(retriedStorage, 'post-1', 'user-1')).resolves.toEqual({ mediaCleanupPending: false, cleanupRetryable: false });
    expect((retriedStorage as unknown as { storageRemove: ReturnType<typeof vi.fn> }).storageRemove).toHaveBeenCalledWith([path]);
    expect(window.localStorage.getItem('moa:pending-post-media-cleanup:user-1:post-1')).toBeNull();
  });

  it('treats a post already deleted after an uncertain response as a successful retry', async () => {
    const client = deletionClient({ data: [], error: null }, { data: null, error: null }, []);
    await expect(deleteFeedPost(client, 'post-1', 'user-1')).resolves.toEqual({ mediaCleanupPending: false, cleanupRetryable: false });
  });

  it('uses the caller-stable request ID as the post primary key', async () => {
    const requestId = 'd7a77113-8025-44ce-a1ae-31f6c3e1840a';
    let inserted: Record<string, unknown> | undefined;
    const client = postUploadClient(() => {}, (row) => { inserted = row; });

    await expect(createFeedPost(client, 'user-1', { title: 'A title', body: 'A note', topic: 'Travel', requestId })).resolves.toMatchObject({ id: requestId, title: 'A title' });
    expect(inserted).toMatchObject({ id: requestId, user_id: 'user-1', body: 'A title\nA note', visibility: 'public' });
  });
});

function postUploadClient(onUpload: (file: File, path: string) => void, onInsert?: (row: Record<string, unknown>) => void) {
  const now = '2026-12-10T10:00:00.000Z';
  const post = { id: 'post-1', user_id: 'user-1', body: 'A title\nA note', created_at: now };
  let insertedPostId = post.id;
  const mediaRows: { post_id: string; storage_path: string; media_type: 'image' | 'video'; position: number }[] = [];
  const client = {
    from: vi.fn((table: string) => {
      if (table === 'posts') return {
        insert: (row: Record<string, unknown>) => {
          onInsert?.(row);
          insertedPostId = row.id as string;
          return { select: () => ({ single: async () => ({ data: { ...post, ...row }, error: null }) }) };
        },
      };
      if (table === 'post_topics') return {
        insert: async () => ({ error: null }),
        select: () => ({ eq: async () => ({ data: [{ post_id: insertedPostId, topic: 'Travel' }], error: null }) }),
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
        upload: async (path: string, file: File) => { onUpload(file, path); return { error: null }; },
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
    const requestId = 'a3a8a73a-929f-4f19-ae3b-1541e8c3cfe8';
    const state = installImageEncoder();
    const uploaded: File[] = [];
    const paths: string[] = [];
    const stages: string[] = [];

    await createFeedPost(postUploadClient((file, path) => { uploaded.push(file); paths.push(path); }), 'user-1', { title: 'A title', body: 'A note', topic: 'Travel', file: image, requestId }, (stage) => stages.push(stage));

    expect(uploaded[0]).toBeInstanceOf(File);
    expect(uploaded[0].name).toBe('cover.webp');
    expect(uploaded[0].type).toBe('image/webp');
    expect(uploaded[0].size).toBe(2048);
    expect(paths).toEqual([`user-1/posts/${requestId}/media.webp`]);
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





