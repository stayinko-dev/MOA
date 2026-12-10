import { describe, expect, it, vi } from 'vitest';
import { createCommunityEvent, createCommunityPost } from './communityRoomApi';

function duplicateClient(existing: Record<string, unknown> | null) {
  const filters: Record<string, unknown> = {};
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn((key: string, value: unknown) => { filters[key] = value; return query; }),
    maybeSingle: vi.fn(async () => ({ data: existing, error: null })),
  };
  const insert = vi.fn(async () => ({ error: { code: '23505', message: 'duplicate key value violates unique constraint' } }));
  const client = { from: vi.fn(() => ({ insert, ...query })) } as never;
  return { client, filters, insert };
}

describe('community room idempotent creation', () => {
  it('treats a retried post insert as success only when its key and content match', async () => {
    const id = 'd6ab5a54-bd67-4577-b045-ef159a01dbe1';
    const { client, filters, insert } = duplicateClient({ id, community_id: 'community-1', user_id: 'member-1', body: 'Bring water.' });

    await expect(createCommunityPost(client, 'community-1', 'member-1', 'Bring water.', id)).resolves.toBe(id);
    expect(insert).toHaveBeenCalledWith({ id, community_id: 'community-1', user_id: 'member-1', body: 'Bring water.' });
    expect(filters).toEqual({ id, community_id: 'community-1', user_id: 'member-1' });
  });

  it('does not accept an ID collision with a different room post', async () => {
    const id = 'd6ab5a54-bd67-4577-b045-ef159a01dbe1';
    const { client } = duplicateClient({ id, community_id: 'community-1', user_id: 'member-1', body: 'Different post.' });

    await expect(createCommunityPost(client, 'community-1', 'member-1', 'Bring water.', id)).rejects.toThrow(/could not be verified/i);
  });

  it('recognizes a previously saved event after a lost response', async () => {
    const id = 'e21ea211-4afe-43e1-805d-1a15e54da114';
    const startsAt = '2027-01-15T10:00:00.000Z';
    const { client, filters, insert } = duplicateClient({
      id, community_id: 'community-1', created_by: 'host-1', title: 'Coffee after the walk', starts_at: startsAt,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', location: 'Yeouido Cafe', capacity: 12,
    });

    await expect(createCommunityEvent(client, 'community-1', 'host-1', {
      title: 'Coffee after the walk', startsAt, location: 'Yeouido Cafe', capacity: 12,
    }, id)).resolves.toBe(id);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ id, community_id: 'community-1', created_by: 'host-1', starts_at: startsAt }));
    expect(filters).toEqual({ id, community_id: 'community-1', created_by: 'host-1' });
  });
});
