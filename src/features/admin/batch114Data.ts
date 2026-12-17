import { getSupabaseClient } from '../../lib/supabase/client';
import { vapidPublicKey } from '../notifications/pushApi';
import type { B114Input, B114ScheduledRow } from '../batch/batch114Tools';
import { loadBatch101Data } from './batch101Data';

/**
 * Batch unit 114 admin data: batch 101 rows plus push subscription
 * count and scheduled-post rows for the launch-gate panels. Every
 * extra source fails soft to null so panels show "preparing"
 * instead of a fake zero before the master SQL is applied.
 */
export type Batch114Data = B114Input & {
  policyDocs: { id: string; text: string | null }[];
};

type Supabase = NonNullable<ReturnType<typeof getSupabaseClient>>;

const POLICY_DOCS = [
  { id: 'terms', path: 'terms.html' },
  { id: 'privacy', path: 'privacy.html' },
  { id: 'communityPolicy', path: 'community-policy.html' },
] as const;

export async function loadBatch114Data(
  supabase: Supabase,
): Promise<Batch114Data> {
  const [base, pushCount, scheduled, policyDocs] = await Promise.all([
    loadBatch101Data(supabase),
    (async (): Promise<number | null> => {
      const { count, error } = await supabase
        .from('push_subscriptions')
        .select('id', { count: 'exact', head: true });
      return error ? null : count ?? null;
    })(),
    (async (): Promise<B114ScheduledRow[] | null> => {
      const { data, error } = await supabase.from('posts')
        .select('scheduled_at,status')
        .order('created_at', { ascending: false }).limit(500);
      if (error) return null;
      return (data ?? []).map((row: any) => ({
        scheduledAt: row.scheduled_at ?? null,
        status: row.status ?? '',
      }));
    })(),
    Promise.all(POLICY_DOCS.map(async (doc) => {
      try {
        const res = await fetch(
          `${import.meta.env.BASE_URL}${doc.path}`);
        return { id: doc.id, text: res.ok ? await res.text() : null };
      } catch {
        return { id: doc.id, text: null };
      }
    })),
  ]);
  return {
    probes: base.probes,
    errors: base.errors,
    reports: base.reports,
    sanctions: base.sanctions,
    audit: base.audit,
    blocks: base.blocks,
    pushCount,
    scheduled,
    vapidConfigured: vapidPublicKey() !== null,
    policyDocs,
  };
}
