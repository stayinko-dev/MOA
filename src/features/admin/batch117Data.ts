import { getSupabaseClient } from '../../lib/supabase/client';
import type { B117Input } from '../batch/batch117Tools';
import { loadBatch116Data } from './batch116Data';

/**
 * Batch unit 117 admin data: batch 116 rows plus real counts for
 * operator routines and first-week signals. Every extra source
 * fails soft to null so panels show "preparing" instead of a
 * fake zero before the master SQL is applied.
 */
export type Batch117Data = B117Input;

type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

async function countRows(
  supabase: Supabase, table: string,
  filter?: (query: any) => any,
): Promise<number | null> {
  let query = supabase.from(table).select('id', { count: 'exact', head: true });
  if (filter) query = filter(query);
  const { count, error } = await query;
  return error ? null : count ?? null;
}

const since = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString();

export async function loadBatch117Data(
  supabase: Supabase,
): Promise<Batch117Data> {
  const [base, members7d, members30d, onboardingCompleted,
    onboardingSkipped, posts7d, posts30d, meetupsUpcoming,
    rsvpsGoing, dataExports, dataExports30d, referrals7d,
    referrals30d] = await Promise.all([
    loadBatch116Data(supabase),
    countRows(supabase, 'profiles', (q) => q.gte('created_at', since(7))),
    countRows(supabase, 'profiles', (q) => q.gte('created_at', since(30))),
    countRows(supabase, 'profiles',
      (q) => q.not('onboarding_completed_at', 'is', null)),
    countRows(supabase, 'profiles',
      (q) => q.not('onboarding_skipped_at', 'is', null)),
    countRows(supabase, 'posts', (q) => q.gte('created_at', since(7))),
    countRows(supabase, 'posts', (q) => q.gte('created_at', since(30))),
    countRows(supabase, 'community_events',
      (q) => q.gte('starts_at', new Date().toISOString())),
    countRows(supabase, 'event_rsvps', (q) => q.eq('status', 'going')),
    countRows(supabase, 'data_export_events'),
    countRows(supabase, 'data_export_events',
      (q) => q.gte('created_at', since(30))),
    countRows(supabase, 'referrals', (q) => q.gte('created_at', since(7))),
    countRows(supabase, 'referrals', (q) => q.gte('created_at', since(30))),
  ]);
  return {
    ...base, members7d, members30d, onboardingCompleted,
    onboardingSkipped, posts7d, posts30d, meetupsUpcoming,
    rsvpsGoing, dataExports, dataExports30d, referrals7d,
    referrals30d,
  };
}
