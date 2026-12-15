import { getSupabaseClient } from '../../lib/supabase/client';

/**
 * Batch unit 14 data reads. Existing schema only: my own
 * profile interests, used to mark which interests I share
 * with each meetup attendee. A read failure returns an empty
 * list so the attendee section simply shows no shared badge
 * instead of an error.
 */
export async function getMyInterests(): Promise<string[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const { data: sessionData } = await supabase.auth.getSession();
  const myId = sessionData.session?.user.id;
  if (!myId) return [];
  const { data, error } = await supabase
    .from('profiles')
    .select('interests')
    .eq('id', myId)
    .maybeSingle();
  if (error || !data) return [];
  return Array.isArray(data.interests)
    ? data.interests.filter(Boolean)
    : [];
}
