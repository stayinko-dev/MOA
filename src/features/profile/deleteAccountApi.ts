import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../lib/supabase/client';

/**
 * Account deletion, client side.
 *
 * The actual deletion runs in the `delete-account` Supabase Edge Function
 * (supabase/functions/delete-account) because removing the auth user and
 * the user's storage objects needs the service role. This module only:
 *   1. re-confirms the password for email/password accounts,
 *   2. invokes the function with the caller's own session JWT (the function
 *      deletes whoever the JWT belongs to; there is no user-id parameter),
 *   3. clears the local session afterwards.
 *
 * Errors are thrown as Error with a stable code as the message:
 *   not-configured | not-signed-in | wrong-password |
 *   unavailable (function not deployed / unreachable) |
 *   session-expired | failed
 */

export type AccountDeletionInfo = {
  email: string | null;
  /** True when the account has an email/password identity to re-confirm. */
  hasPassword: boolean;
};

type DeletionClient = Pick<SupabaseClient, 'auth' | 'functions'>;

function clientOrDefault(client?: DeletionClient | null): DeletionClient | null {
  return client === undefined ? getSupabaseClient() : client;
}

/** The typed confirmation matches the username (any case) or DELETE. */
export function isDeletionConfirmed(input: string, username: string): boolean {
  const typed = input.trim();
  if (!typed) return false;
  if (typed === 'DELETE') return true;
  return username.trim().length > 0
    && typed.toLowerCase() === username.trim().toLowerCase();
}

function hasPasswordIdentity(user: {
  identities?: { provider?: string }[] | null;
  app_metadata?: Record<string, unknown>;
}): boolean {
  if (user.identities?.some((identity) => identity.provider === 'email')) return true;
  return user.app_metadata?.provider === 'email';
}

export async function getAccountDeletionInfo(
  client?: DeletionClient | null,
): Promise<AccountDeletionInfo> {
  const supabase = clientOrDefault(client);
  if (!supabase) throw new Error('not-configured');
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error('not-signed-in');
  return { email: user.email ?? null, hasPassword: hasPasswordIdentity(user) };
}

function invokeErrorStatus(error: unknown): number | null {
  const context = (error as { context?: { status?: unknown } } | null)?.context;
  return typeof context?.status === 'number' ? context.status : null;
}

function isFunctionUnavailable(error: unknown): boolean {
  // FunctionsFetchError: network/CORS failure reaching the function.
  // FunctionsRelayError: the function could not be relayed to (not deployed).
  // A 404 from invoke means no function with that name is deployed yet.
  const name = (error as { name?: unknown } | null)?.name;
  if (name === 'FunctionsFetchError' || name === 'FunctionsRelayError') return true;
  return invokeErrorStatus(error) === 404;
}

export async function deleteMyAccount(
  input: { password?: string },
  client?: DeletionClient | null,
): Promise<void> {
  const supabase = clientOrDefault(client);
  if (!supabase) throw new Error('not-configured');

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) throw new Error('not-signed-in');

  if (hasPasswordIdentity(user)) {
    if (!user.email || !input.password) throw new Error('wrong-password');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: input.password,
    });
    if (error || data.user?.id !== user.id) throw new Error('wrong-password');
  }

  const { data, error } = await supabase.functions.invoke('delete-account', {
    body: { confirm: 'DELETE' },
  });

  if (error) {
    if (isFunctionUnavailable(error)) throw new Error('unavailable');
    if (invokeErrorStatus(error) === 401) {
      // A retry after a lost success response lands here: the account is
      // already gone, so the token no longer resolves to a user. If the
      // user still resolves, the session merely expired.
      const { data: { user: stillThere } } = await supabase.auth.getUser();
      if (stillThere) throw new Error('session-expired');
    } else {
      throw new Error('failed');
    }
  } else if (!data || data.deleted !== true) {
    throw new Error('failed');
  }

  // The auth user no longer exists server-side, so a global sign-out would
  // fail; clearing the local session is what returns the app to sign-in.
  await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
}
