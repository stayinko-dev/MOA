import { describe, expect, it, vi } from 'vitest';
import { createCommunity, createCommunityInvite, type CommunityDraft } from './communitiesApi';

vi.mock('../../lib/imageCompression', () => ({ compressImageForUpload: vi.fn(async (file: File) => file) }));

const draft: CommunityDraft = {
  name: 'Weekend Seoul Walks', description: 'Easy riverside walks.', topic: 'Travel', visibility: 'public', join_policy: 'open',
};
const id = 'cebbac33-9c9b-4d46-a7ca-92e6d22a3050';

function clientWithInsert(results: Array<{ data: unknown; error: { code?: string; message: string } | null }>, existing: Record<string, unknown> | null = null) {
  const filters: Record<string, unknown> = {};
  const lookup = {
    select: vi.fn(() => lookup),
    eq: vi.fn((key: string, value: unknown) => { filters[key] = value; return lookup; }),
    maybeSingle: vi.fn(async () => ({ data: existing, error: null })),
  };
  let inserted: Record<string, unknown> | null = null;
  const insertBuilder = { select: vi.fn(() => insertBuilder), single: vi.fn(async () => results.shift()!) };
  const insert = vi.fn((row: Record<string, unknown>) => { inserted = row; return insertBuilder; });
  const upload = vi.fn(async () => ({ error: null }));
  const client = {
    from: vi.fn(() => ({ insert, select: vi.fn(() => lookup) })),
    storage: { from: vi.fn(() => ({ upload })) },
  } as never;
  return { client, filters, insert, upload, getInserted: () => inserted };
}

describe('createCommunity idempotency', () => {
  it('inserts a caller-stable ID and deterministic private cover path', async () => {
    const { client, insert, upload, getInserted } = clientWithInsert([{ data: { id }, error: null }]);
    const cover = new File(['cover'], 'walk.png', { type: 'image/png' });

    await expect(createCommunity(client, 'user-1', { ...draft, cover }, id)).resolves.toBe(id);
    expect(getInserted()).toEqual(expect.objectContaining({ id, created_by: 'user-1', name: draft.name, cover_path: `user-1/communities/${id}/cover.png` }));
    expect(upload).toHaveBeenCalledWith(`user-1/communities/${id}/cover.png`, cover, { contentType: 'image/png', upsert: true });
    expect(insert).toHaveBeenCalledOnce();
  });

  it('recovers the same community after the first insert response is lost', async () => {
    const existing = { id, created_by: 'user-1', name: draft.name, description: draft.description, topic: draft.topic, visibility: draft.visibility, join_policy: draft.join_policy, cover_path: null };
    const { client, insert, filters } = clientWithInsert([
      { data: null, error: { message: 'network timeout' } },
      { data: null, error: { code: '23505', message: 'duplicate key' } },
    ], existing);

    await expect(createCommunity(client, 'user-1', draft, id)).rejects.toThrow('network timeout');
    await expect(createCommunity(client, 'user-1', draft, id)).resolves.toBe(id);
    expect(insert).toHaveBeenNthCalledWith(1, expect.objectContaining({ id }));
    expect(insert).toHaveBeenNthCalledWith(2, expect.objectContaining({ id }));
    expect(filters).toEqual({ id, created_by: 'user-1' });
  });

  it('refuses to treat a different community as the saved result for this request ID', async () => {
    const { client } = clientWithInsert([{ data: null, error: { code: '23505', message: 'duplicate key' } }], {
      id, created_by: 'user-1', name: 'Different community', description: '', topic: 'Travel', visibility: 'public', join_policy: 'open', cover_path: null,
    });

    await expect(createCommunity(client, 'user-1', draft, id)).rejects.toMatchObject({ code: 'MOA_IDEMPOTENCY_CONFLICT' });
  });
});

describe('createCommunityInvite idempotency', () => {
  it('sends a caller-stable request key and token and accepts only that token back', async () => {
    const token = 'a'.repeat(64);
    const request = { requestId: 'c4a0c099-91b4-486e-9b34-35be0f8ce111', token };
    const rpc = vi.fn().mockResolvedValue({ data: token, error: null });
    const client = { rpc } as never;

    await expect(createCommunityInvite(client, 'community-1', request)).resolves.toBe(token);
    expect(rpc).toHaveBeenCalledWith('create_community_invite', {
      target_community: 'community-1', request_key: request.requestId, invite_token: token,
    });
  });

  it('rejects an RPC response that does not match the caller token', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 'b'.repeat(64), error: null });
    await expect(createCommunityInvite({ rpc } as never, 'community-1', {
      requestId: 'c4a0c099-91b4-486e-9b34-35be0f8ce111', token: 'a'.repeat(64),
    })).rejects.toThrow('same invitation link');
  });
});
