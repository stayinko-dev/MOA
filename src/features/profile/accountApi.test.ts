import { describe, expect, it, vi } from 'vitest';
import { deleteAccount, exportAccountData } from './accountApi';

describe('account deletion', () => {
  it('invokes the server deletion function, then clears the local session', async () => {
    const invoke = vi.fn(async () => ({ data: { deleted: true }, error: null }));
    const signOut = vi.fn(async () => ({ error: null }));
    const client = { functions: { invoke }, auth: { signOut } } as never;

    await expect(deleteAccount(client)).resolves.toBeUndefined();
    expect(invoke).toHaveBeenCalledWith('delete-account', { body: { confirmation: 'DELETE' } });
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('keeps the session if the server refuses deletion', async () => {
    const invoke = vi.fn(async () => ({ data: null, error: new Error('Recent sign-in required.') }));
    const signOut = vi.fn();
    const client = { functions: { invoke }, auth: { signOut } } as never;
    await expect(deleteAccount(client)).rejects.toThrow('Recent sign-in required.');
    expect(signOut).not.toHaveBeenCalled();
  });

  it('explains the recent sign-in requirement from the server response', async () => {
    const context = new Response(JSON.stringify({ error: 'recent_sign_in_required' }), { status: 401 });
    const invoke = vi.fn(async () => ({ data: null, error: Object.assign(new Error('Edge Function returned a non-2xx status code'), { context }) }));
    const client = { functions: { invoke }, auth: { signOut: vi.fn() } } as never;
    await expect(deleteAccount(client)).rejects.toThrow('Sign out and sign in again, then retry.');
  });

  it('requests a server-built account export without exposing an admin key', async () => {
    const data = { exported_at: '2026-12-09T12:00:00Z', user: { id: 'user-1', email: 'user@example.com', created_at: null }, account: { posts: [] }, media_downloads: [] };
    const invoke = vi.fn(async () => ({ data, error: null }));
    const client = { functions: { invoke } } as never;
    await expect(exportAccountData(client)).resolves.toEqual(data);
    expect(invoke).toHaveBeenCalledWith('export-account', undefined);
  });
});
