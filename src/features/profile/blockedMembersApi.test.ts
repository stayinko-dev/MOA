import { describe, expect, it, vi } from 'vitest';
import { loadBlockedMembers, unblockMember } from './blockedMembersApi';

describe('blocked members', () => {
  it('loads the current user block list through the restricted RPC', async () => {
    const data = [{ blocked_id: 'member-2', username: 'mina', display_name: 'Mina' }];
    const rpc = vi.fn(async () => ({ data, error: null }));
    const client = { rpc } as never;
    await expect(loadBlockedMembers(client)).resolves.toEqual(data);
    expect(rpc).toHaveBeenCalledWith('list_moa_blocked_members');
  });

  it('unblocks only the selected member from the signed-in account', async () => {
    const query = { eq: vi.fn(() => query) };
    const remove = vi.fn(() => query);
    const from = vi.fn(() => ({ delete: remove }));
    await expect(unblockMember({ from } as never, 'viewer-1', 'member-2')).resolves.toBeUndefined();
    expect(from).toHaveBeenCalledWith('blocks');
    expect(query.eq).toHaveBeenNthCalledWith(1, 'blocker_id', 'viewer-1');
    expect(query.eq).toHaveBeenNthCalledWith(2, 'blocked_id', 'member-2');
  });
});
