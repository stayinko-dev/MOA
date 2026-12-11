import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { resolveSupabaseConfig } from '../../lib/supabase/client';
import { clearPendingOAuthConsent, persistOAuthConsent, readPendingOAuthConsent, sendPasswordReset, signInWithEmail, signInWithProvider, signOut, signUpWithEmail, updatePassword } from './authApi';

function authClient(overrides: Record<string, unknown> = {}) {
  const auth = {
    signUp: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1', identities: [{ id: 'email-1' }] }, session: null }, error: null }),
    signInWithPassword: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' }, session: { access_token: 'session-1' } }, error: null }),
    signInWithOAuth: vi.fn().mockResolvedValue({ data: { provider: 'google', url: 'https://auth.example.test' }, error: null }),
    resetPasswordForEmail: vi.fn().mockResolvedValue({ data: {}, error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    updateUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null }),
    ...overrides,
  };
  return { auth } as unknown as Pick<SupabaseClient, 'auth'>;
}

const consent = { termsVersion: '2026-11-01', privacyVersion: '2026-11-01' };

describe('Supabase configuration', () => {
  it('returns unavailable when credentials are missing', () => {
    expect(resolveSupabaseConfig({})).toEqual({ configured: false, reason: 'missing-url-or-key' });
  });
});

describe('email and OAuth authentication', () => {
  it('signs up with email and records consent versions in user metadata', async () => {
    const client = authClient();
    const result = await signUpWithEmail('mina@example.com', 'StrongPass!9', consent, client);
    expect(result.error).toBeNull();
    expect(client.auth.signUp).toHaveBeenCalledWith(expect.objectContaining({
      email: 'mina@example.com',
      password: 'StrongPass!9',
      options: expect.objectContaining({ data: expect.objectContaining({ terms_version: consent.termsVersion, privacy_version: consent.privacyVersion }) }),
    }));
  });

  it('prevents duplicate email signup with a non-enumerating response', async () => {
    const client = authClient({ signUp: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1', identities: [] }, session: null }, error: null }) });
    const result = await signUpWithEmail('known@example.com', 'StrongPass!9', consent, client);
    expect(result.error?.message).toMatch(/check your email or use password reset/i);
  });

  it('signs in with email and password', async () => {
    const client = authClient();
    const result = await signInWithEmail('mina@example.com', 'StrongPass!9', client);
    expect(result.error).toBeNull();
    expect(client.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'mina@example.com', password: 'StrongPass!9' });
  });

  it.each(['google', 'apple', 'kakao'] as const)('starts %s OAuth', async (provider) => {
    const client = authClient();
    const result = await signInWithProvider(provider, client);
    expect(result.error).toBeNull();
    expect(client.auth.signInWithOAuth).toHaveBeenCalledWith(expect.objectContaining({ provider }));
  });

  it('retains OAuth consent after a failed metadata write and clears it after success', async () => {
    const client = authClient({ updateUser: vi.fn()
      .mockResolvedValueOnce({ data: null, error: new Error('temporary failure') })
      .mockResolvedValueOnce({ data: { user: { id: 'user-1' } }, error: null }) });
    window.sessionStorage.setItem('moa.pending-oauth-consent', JSON.stringify(consent));
    try {
      expect((await persistOAuthConsent(consent, client)).error?.message).toBe('temporary failure');
      expect(readPendingOAuthConsent()).toEqual(consent);
      expect(client.auth.updateUser).toHaveBeenCalledWith({ data: { terms_version: consent.termsVersion, privacy_version: consent.privacyVersion } });
      expect((await persistOAuthConsent(consent, client)).error).toBeNull();
      expect(readPendingOAuthConsent()).toBeNull();
    } finally {
      clearPendingOAuthConsent();
    }
  });

  it('preserves a valid community invite through the OAuth round trip', async () => {
    const client = authClient();
    const previousUrl = window.location.href;
    const token = 'a'.repeat(64);
    window.history.replaceState({}, '', `/?invite=${token}`);
    try {
      await signInWithProvider('google', client);
      const options = vi.mocked(client.auth.signInWithOAuth).mock.calls[0][0].options;
      expect(options?.redirectTo).toContain(`invite=${token}`);
    } finally {
      window.history.replaceState({}, '', new URL(previousUrl).pathname + new URL(previousUrl).search + new URL(previousUrl).hash);
    }
  });

  it('preserves safe post and public profile targets through OAuth without retaining arbitrary query parameters', async () => {
    const client = authClient();
    const target = '2e1f4c33-b91a-4e3e-9e42-4ff17b169d24';
    const previousUrl = window.location.href;
    window.history.replaceState({}, '', `/?post=${target}&member=${target}&tracking=do-not-forward`);
    try {
      await signInWithProvider('apple', client);
      const redirect = new URL(vi.mocked(client.auth.signInWithOAuth).mock.calls[0][0].options?.redirectTo as string);
      expect(redirect.searchParams.get('post')).toBe(target);
      expect(redirect.searchParams.get('member')).toBe(target);
      expect(redirect.searchParams.has('tracking')).toBe(false);
    } finally {
      const previous = new URL(previousUrl);
      window.history.replaceState({}, '', previous.pathname + previous.search + previous.hash);
    }
  });

  it('sends a password reset link to the requested email', async () => {
    const client = authClient();
    const result = await sendPasswordReset('mina@example.com', client);
    expect(result.error).toBeNull();
    expect(client.auth.resetPasswordForEmail).toHaveBeenCalledWith('mina@example.com', expect.objectContaining({ redirectTo: expect.stringContaining('?auth=recovery') }));
  });

  it('updates the password after recovery verification', async () => {
    const client = authClient();
    const result = await updatePassword('NewStrongPass!9', client);
    expect(result.error).toBeNull();
    expect(client.auth.updateUser).toHaveBeenCalledWith({ password: 'NewStrongPass!9' });
  });

  it('signs out and reports the backend error', async () => {
    const client = authClient();
    const result = await signOut(client);
    expect(result.error).toBeNull();
    expect(client.auth.signOut).toHaveBeenCalledOnce();
  });
});




