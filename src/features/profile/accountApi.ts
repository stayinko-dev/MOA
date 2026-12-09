import type { getSupabaseClient } from '../../lib/supabase/client';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;

async function invokeAccountFunction<T>(client: Client, name: string, fallback: string, body?: Record<string, unknown>): Promise<T> {
  const { data, error } = await client.functions.invoke(name, body ? { body } : undefined);
  if (error) {
    const context = (error as Error & { context?: Response }).context;
    const payload = await context?.clone().json().catch(() => null) as { error?: string; message?: string } | null;
    const messages: Record<string, string> = {
      recent_sign_in_required: 'Sign out and sign in again, then retry.',
      development_migrations_required: 'This account service is unavailable until the development database migrations are applied.',
      administrator_account_requires_admin_review: 'Administrator accounts must be deleted by another administrator.',
      storage_cleanup_failed: payload?.message ?? 'Some account media could not be removed. Your account is still active; retry deletion later.',
    };
    throw new Error((payload?.error && messages[payload.error]) || payload?.message || error.message || fallback);
  }
  if (data === null || data === undefined) throw new Error('The account service returned no data.');
  return data as T;
}

export async function deleteAccount(client: Client): Promise<void> {
  await invokeAccountFunction(client, 'delete-account', 'Your account could not be deleted.', { confirmation: 'DELETE' });
  const { error: signOutError } = await client.auth.signOut({ scope: 'local' });
  if (signOutError) throw signOutError;
}

export type AccountExport = {
  exported_at: string;
  user: { id: string; email: string | null; created_at: string | null };
  account: Record<string, unknown>;
  media_downloads: { storage_path: string; media_type: string; signed_url: string }[];
};

export function exportAccountData(client: Client): Promise<AccountExport> {
  return invokeAccountFunction(client, 'export-account', 'Your account data could not be exported.');
}
