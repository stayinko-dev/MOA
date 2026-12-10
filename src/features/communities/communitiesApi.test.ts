import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCommunity } from './communitiesApi';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function uploadClient() {
  const communityQuery: any = {
    insert: vi.fn(() => communityQuery),
    select: vi.fn(() => communityQuery),
    single: vi.fn(async () => ({ data: { id: 'community-1' }, error: null })),
    delete: vi.fn(() => communityQuery),
    eq: vi.fn(() => communityQuery),
  };
  const storageBucket = {
    upload: vi.fn(async (_path: string, _file: File) => ({ error: null })),
    remove: vi.fn(async () => ({ data: [], error: null })),
  };
  return {
    client: {
      from: vi.fn(() => communityQuery),
      storage: { from: vi.fn(() => storageBucket) },
    } as never,
    storageBucket,
  };
}

describe('community cover uploads', () => {
  it('uploads a smaller WebP cover when browser image encoding succeeds', async () => {
    const original = new File([new Uint8Array(800_000)], 'club-cover.png', { type: 'image/png', lastModified: 123 });
    const { client, storageBucket } = uploadClient();
    const close = vi.fn();
    vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 2400, height: 1200, close })));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => {
      callback(new Blob([new Uint8Array(2048)], { type: 'image/webp' }));
    });

    await createCommunity(client, 'user-1', {
      name: 'Weekend Cooks', description: '', topic: 'Cooking', visibility: 'public', join_policy: 'open', cover: original,
    });

    const uploaded = storageBucket.upload.mock.calls[0]?.[1] as File;
    expect(uploaded.type).toBe('image/webp');
    expect(uploaded.name).toBe('club-cover.webp');
    expect(uploaded.size).toBeLessThan(original.size);
    expect(storageBucket.upload.mock.calls[0]?.[0]).toContain('club-cover.webp');
    expect(close).toHaveBeenCalledOnce();
  });
});
