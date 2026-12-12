import type { getSupabaseClient } from '../../lib/supabase/client';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
export type ReportTargetType = 'post' | 'comment' | 'profile' | 'community' | 'community_post' | 'community_event';

export async function submitReport(client: Client, targetType: ReportTargetType, targetId: string, reason: string, requestId: string = crypto.randomUUID()): Promise<string> {
  const clean = reason.trim();
  if (clean.length < 2 || clean.length > 1000) throw new Error('Add a reason with 2 to 1,000 characters.');
  if (!/^[0-9a-f-]{36}$/i.test(targetId)) throw new Error('This report target is not valid.');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) throw new Error('This report request is not valid. Please try again.');
  const { data, error } = await client.rpc('submit_moa_report', {
    requested_type: targetType,
    requested_id: targetId,
    report_reason: clean,
    request_key: requestId,
  });
  if (error) throw error;
  if (typeof data !== 'string' || !/^[0-9a-f-]{36}$/i.test(data)) throw new Error('The report service returned an invalid result.');
  return data;
}
