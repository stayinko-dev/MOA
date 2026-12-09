import type { getSupabaseClient } from '../../lib/supabase/client';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
export type ReportTargetType = 'post' | 'comment' | 'profile' | 'community' | 'community_post' | 'community_event';

export async function submitReport(client: Client, targetType: ReportTargetType, targetId: string, reason: string): Promise<string> {
  const clean = reason.trim();
  if (clean.length < 2 || clean.length > 1000) throw new Error('Add a reason with 2 to 1,000 characters.');
  if (!/^[0-9a-f-]{36}$/i.test(targetId)) throw new Error('This report target is not valid.');
  const { data, error } = await client.rpc('submit_moa_report', {
    requested_type: targetType,
    requested_id: targetId,
    report_reason: clean,
  });
  if (error) throw error;
  if (typeof data !== 'string' || !/^[0-9a-f-]{36}$/i.test(data)) throw new Error('The report service returned an invalid result.');
  return data;
}
