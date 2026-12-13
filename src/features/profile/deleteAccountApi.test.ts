import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  deleteMyAccount, getAccountDeletionInfo, isDeletionConfirmed,
} from './deleteAccountApi';

type DeletionClient = Pick<SupabaseClient, 'auth' | 'functions'>;

function deletionClient(overrides: {
  auth?: Record<string, unknown>;
  functions?: Record<string, unknown>;
} = {}): DeletionClient {
  const auth = {
    getUser: vi.fn().mockResolvedValue({
      data: {
        user: {
          id: 'user-1',
          email: 'mina@example.com',
          identities: [{ provider: 'email' }],
          app_metadata: { provider: 'email' },
        },
      },
      error: null,
    }),
    signInWithPassword: vi.fn().mockResolvedValue({
      data: { user: { id: 'user-1' } },
      error: null,
    }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    ...overrides.auth,
  };
  const functions = {
    invoke: vi.fn().mockResolvedValue({ data: { deleted: true }, error: null }),
    ...overrides.functions,
  };
  return { auth, functions } as unknown as DeletionClient;
}

describe('isDeletionConfirmed', () => {
  it('accepts the username in any case and DELETE', () => {
    expect(isDeletionConfirmed('mina', 'mina')).toBe(true);
    expect(isDeletionConfirmed(' MINA ', 'mina')).toBe(true);
    expect(isDeletionConfirmed('DELETE', 'mina')).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isDeletionConfirmed('', 'mina')).toBe(false);
    expect(isDeletionConfirmed('delete', 'mina')).toBe(false);
    expect(isDeletionConfirmed('someone-else', 'mina')).toBe(false);
  });
});

describe('getAccountDeletionInfo', () => {
  it('reports a password identity for email accounts', async () => {
    await expect(getAccountDeletionInfo(deletionClient()))
      .resolves.toEqual({ email: 'mina@example.com', hasPassword: true });
  });

  it('reports no password for OAuth-only accounts', async () => {
    const client = deletionClient({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: {
              id: 'user-2',
              email: 'oauth@example.com',
              identities: [{ provider: 'google' }],
              app_metadata: { provider: 'google' },
            },
          },
          error: null,
        }),
      },
    });
    await expect(getAccountDeletionInfo(client))
      .resolves.toEqual({ email: 'oauth@example.com', hasPassword: false });
  });
});

describe('deleteMyAccount', () => {
  it('re-confirms the password, invokes the function, and signs out locally', async () => {
    const client = deletionClient();
    await deleteMyAccount({ password: 'StrongPass!9' }, client);
    expect(client.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'mina@example.com',
      password: 'StrongPass!9',
    });
    expect(client.functions.invoke).toHaveBeenCalledWith('delete-account', {
      body: { confirm: 'DELETE' },
    });
    expect(client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('does not invoke the function when the password is wrong', async () => {
    const client = deletionClient({
      auth: {
        signInWithPassword: vi.fn().mockResolvedValue({
          data: { user: null },
          error: new Error('Invalid login credentials'),
        }),
      },
    });
    await expect(deleteMyAccount({ password: 'wrong' }, client))
      .rejects.toThrow('wrong-password');
    expect(client.functions.invoke).not.toHaveBeenCalled();
  });

  it('skips the password step for OAuth-only accounts', async () => {
    const client = deletionClient({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: {
              id: 'user-2',
              email: 'oauth@example.com',
              identities: [{ provider: 'kakao' }],
              app_metadata: { provider: 'kakao' },
            },
          },
          error: null,
        }),
      },
    });
    await deleteMyAccount({}, client);
    expect(client.auth.signInWithPassword).not.toHaveBeenCalled();
    expect(client.functions.invoke).toHaveBeenCalled();
  });

  it('maps a missing function (404) to unavailable and keeps the session', async () => {
    const client = deletionClient({
      functions: {
        invoke: vi.fn().mockResolvedValue({
          data: null,
          error: { name: 'FunctionsHttpError', context: { status: 404 } },
        }),
      },
    });
    await expect(deleteMyAccount({ password: 'StrongPass!9' }, client))
      .rejects.toThrow('unavailable');
    expect(client.auth.signOut).not.toHaveBeenCalled();
  });

  it('treats a 401 with no resolvable user as an already-deleted account', async () => {
    const getUser = vi.fn()
      .mockResolvedValueOnce({
        data: {
          user: {
            id: 'user-1',
            email: 'mina@example.com',
            identities: [{ provider: 'email' }],
            app_metadata: { provider: 'email' },
          },
        },
        error: null,
      })
      .mockResolvedValue({ data: { user: null }, error: new Error('user not found') });
    const client = deletionClient({
      auth: { getUser },
      functions: {
        invoke: vi.fn().mockResolvedValue({
          data: null,
          error: { name: 'FunctionsHttpError', context: { status: 401 } },
        }),
      },
    });
    await deleteMyAccount({ password: 'StrongPass!9' }, client);
    expect(client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
});
