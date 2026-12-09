import { describe, expect, it, vi } from 'vitest';
import { setMemberBlocked } from './publicProfileApi';

describe('member block controls', () => {
  it('creates a block relationship and removes it on unblock', async () => {
    const insert = vi.fn(async () => ({ error: null }));
    const remove = { eq: vi.fn(() => remove) };
    const from = vi.fn(() => ({ insert, delete: vi.fn(() => remove) }));
    const client = { from } as never;

    await setMemberBlocked(client, 'viewer-1', 'member-2', true);
    expect(from).toHaveBeenCalledWith('blocks');
    expect(insert).toHaveBeenCalledWith({ blocker_id: 'viewer-1', blocked_id: 'member-2' });

    await setMemberBlocked(client, 'viewer-1', 'member-2', false);
    expect(remove.eq).toHaveBeenNthCalledWith(1, 'blocker_id', 'viewer-1');
    expect(remove.eq).toHaveBeenNthCalledWith(2, 'blocked_id', 'member-2');
  });

  it('rejects self-blocking', async () => {
    const from = vi.fn();
    const client = { from } as never;
    await expect(setMemberBlocked(client, 'same', 'same', true)).rejects.toThrow('You cannot block your own account.');
    expect(from).not.toHaveBeenCalled();
  });

  it('treats an existing block as success', async () => {
    const insert = vi.fn(async () => ({ error: { code: '23505' } }));
    const client = { from: vi.fn(() => ({ insert })) } as never;
    await expect(setMemberBlocked(client, 'viewer-1', 'member-2', true)).resolves.toBeUndefined();
  });
});
