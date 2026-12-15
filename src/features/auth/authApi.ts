import type { AuthResponse, Provider, SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../lib/supabase/client';

export type AuthClient = Pick<SupabaseClient, 'auth'>;
export type AuthResult<T> = { data: T | null; error: Error | null };
export type ConsentVersions = { termsVersion: string; privacyVersion: string; communityPolicyVersion?: string };
export type SupportedOAuthProvider = Extract<Provider, 'google' | 'apple' | 'kakao'>;

function clientOrDefault(client?: AuthClient | null): AuthClient | null {
  return client === undefined ? getSupabaseClient() : client;
}

function unavailable<T>(): AuthResult<T> {
  return { data: null, error: new Error('Connect Supabase to enable account access.') };
}

// Email/OAuth links must return to exactly the app base URL
// (https://stayinko-dev.github.io/MOA/ in production, / locally): that is
// the single URL registered in the Supabase dashboard Site URL / Redirect
// URLs allowlist. A query string such as ?auth=recovery is never read by
// the app and risks missing the allowlist, which silently falls back to
// the dashboard Site URL. Recovery is detected from the PASSWORD_RECOVERY
// auth event instead.
function appRedirectUrl(): string {
  return new URL(import.meta.env.BASE_URL || '/', window.location.origin).toString();
}

export async function signUpWithEmail(
  email: string,
  password: string,
  consent: ConsentVersions,
  client?: AuthClient | null,
): Promise<AuthResult<AuthResponse['data']>> {
  const authClient = clientOrDefault(client);
  if (!authClient) return unavailable();

  const { data, error } = await authClient.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: appRedirectUrl(),
      data: {
        terms_version: consent.termsVersion,
        privacy_version: consent.privacyVersion,
        community_policy_version: consent.communityPolicyVersion,
      },
    },
  });

  if (error) return { data: null, error };
  if (data.user?.identities && data.user.identities.length === 0) {
    return { data: null, error: new Error('Check your email or use password reset if an account may already exist.') };
  }
  return { data, error: null };
}

export async function resendConfirmationEmail(email: string, client?: AuthClient | null): Promise<AuthResult<unknown>> {
  const authClient = clientOrDefault(client);
  if (!authClient) return unavailable();
  const { data, error } = await authClient.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: { emailRedirectTo: appRedirectUrl() },
  });
  return { data: error ? null : data, error };
}

export async function signInWithEmail(email: string, password: string, client?: AuthClient | null): Promise<AuthResult<AuthResponse['data']>> {
  const authClient = clientOrDefault(client);
  if (!authClient) return unavailable();
  const { data, error } = await authClient.auth.signInWithPassword({ email: email.trim(), password });
  return { data: error ? null : data, error };
}

export async function signInWithProvider(provider: SupportedOAuthProvider, client?: AuthClient | null): Promise<AuthResult<{ provider: string; url: string | null }>> {
  const authClient = clientOrDefault(client);
  if (!authClient) return unavailable();
  const { data, error } = await authClient.auth.signInWithOAuth({ provider, options: { redirectTo: appRedirectUrl() } });
  return { data: error ? null : data, error };
}

export async function sendPasswordReset(email: string, client?: AuthClient | null): Promise<AuthResult<Record<string, never>>> {
  const authClient = clientOrDefault(client);
  if (!authClient) return unavailable();
  const { data, error } = await authClient.auth.resetPasswordForEmail(email.trim(), { redirectTo: appRedirectUrl() });
  return { data: error ? null : data, error };
}

export async function updatePassword(password: string, client?: AuthClient | null): Promise<AuthResult<unknown>> {
  const authClient = clientOrDefault(client);
  if (!authClient) return unavailable();
  const { data, error } = await authClient.auth.updateUser({ password });
  return { data: error ? null : data, error };
}
export async function signOut(client?: AuthClient | null): Promise<AuthResult<Record<string, never>>> {
  const authClient = clientOrDefault(client);
  if (!authClient) return unavailable();
  const { error } = await authClient.auth.signOut();
  return { data: error ? null : {}, error };
}




