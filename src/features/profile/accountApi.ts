import type { getSupabaseClient } from '../../lib/supabase/client';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;

export async function deleteAccount(client: Client): Promise<void> {
  const { error } = await client.functions.invoke('delete-account', { body: { confirmation: 'DELETE' } });
  if (error) {
    const context = (error as Error & { context?: Response }).context;
    const payload = await context?.clone().json().catch(() => null) as { error?: string; message?: string } | null;
    const messages: Record<string, string> = {
      recent_sign_in_required: 'Sign out and sign in again, then retry account deletion.',
      development_migrations_required: 'Account deletion is not enabled until the development database migrations are applied.',
      administrator_account_requires_admin_review: 'Administrator accounts must be deleted by another administrator.',
      storage_cleanup_failed: payload?.message ?? 'Some account media could not be removed. Your account is still active; retry deletion later.',
    };
    throw new Error((payload?.error && messages[payload.error]) || payload?.message || error.message || 'Your account could not be deleted.');
  }
  const { error: signOutError } = await client.auth.signOut({ scope: 'local' });
  if (signOutError) throw signOutError;
}
