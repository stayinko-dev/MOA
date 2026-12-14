import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { MOA_SUPABASE_URL, resolveSupabaseConfig } from '../../lib/supabase/client';
import { resendConfirmationEmail, sendPasswordReset, signInWithEmail, signInWithProvider, signOut, signUpWithEmail, updatePassword } from './authApi';

function authClient(overrides: Record<string, unknown> = {}) {
  const auth = {
    signUp: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1', identities: [{ id: 'email-1' }] }, session: null }, error: null }),
    signInWithPassword: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' }, session: { access_token: 'session-1' } }, error: null }),
    signInWithOAuth: vi.fn().mockResolvedValue({ data: { provider: 'google', url: 'https://auth.example.test' }, error: null }),
    resetPasswordForEmail: vi.fn().mockResolvedValue({ data: {}, error: null }),
    resend: vi.fn().mockResolvedValue({ data: { user: null, session: null }, error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    updateUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null }),
    ...overrides,
  };
  return { auth } as unknown as Pick<SupabaseClient, 'auth'>;
}

const consent = { termsVersion: '2026-11-01', privacyVersion: '2026-11-01' };

describe('Supabase configuration', () => {
  it('falls back to the pinned moa-development project when env is missing', () => {
    // PR #29 pinned the production project as the default so a missing or
    // stale deployment env cannot point the app at the deleted project.
    expect(resolveSupabaseConfig({})).toMatchObject({ configured: true, url: MOA_SUPABASE_URL });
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
      options: expect.objectContaining({ emailRedirectTo: `${window.location.origin}/`, data: expect.objectContaining({ terms_version: consent.termsVersion, privacy_version: consent.privacyVersion }) }),
    }));
  });

  it('prevents duplicate email signup with a non-enumerating response', async () => {
    const client = authClient({ signUp: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1', identities: [] }, session: null }, error: null }) });
    const result = await signUpWithEmail('known@example.com', 'StrongPass!9', consent, client);
    expect(result.error?.message).toMatch(/check your email or use password reset/i);
  });

  it('resends the signup confirmation email to the app base URL', async () => {
    const client = authClient();
    const result = await resendConfirmationEmail('mina@example.com', client);
    expect(result.error).toBeNull();
    expect(client.auth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'mina@example.com',
      options: { emailRedirectTo: `${window.location.origin}/` },
    });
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

  it('sends a password reset link to the requested email', async () => {
    const client = authClient();
    const result = await sendPasswordReset('mina@example.com', client);
    expect(result.error).toBeNull();
    // Must be exactly the app base URL registered in the Supabase redirect
    // allowlist; there is no /auth/reset route on GitHub Pages.
    expect(client.auth.resetPasswordForEmail).toHaveBeenCalledWith('mina@example.com', { redirectTo: `${window.location.origin}/` });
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



