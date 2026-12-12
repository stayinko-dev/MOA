import type { getSupabaseClient } from '../../lib/supabase/client';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
export type BlockedMember = { blocked_id: string; username: string; display_name: string | null };

export async function loadBlockedMembers(client: Client): Promise<BlockedMember[]> {
  const { data, error } = await client.rpc('list_moa_blocked_members');
  if (error) throw error;
  return (data ?? []) as BlockedMember[];
}

export async function unblockMember(client: Client, viewerId: string, memberId: string): Promise<void> {
  const { error } = await client.from('blocks').delete().eq('blocker_id', viewerId).eq('blocked_id', memberId);
  if (error) throw error;
}
