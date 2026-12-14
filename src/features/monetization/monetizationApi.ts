import { getSupabaseClient } from '../../lib/supabase/client';

/**
 * Monetization unit (P2). No payment provider is connected yet, so this
 * module only reads state a provider webhook will write later
 * (supabase/migrations/20261214_monetization_unit.sql) and manages the
 * sponsored-post approval queue. Nothing here can mark anything paid:
 * payments/subscriptions have no client write policies by design.
 */

export function formatPriceKrw(priceKrw: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency', currency: 'KRW', maximumFractionDigits: 0,
  }).format(priceKrw);
}

export function isPaidMeetup(priceKrw: number | null | undefined): boolean {
  return typeof priceKrw === 'number' && priceKrw > 0;
}

export type RevenueSummary = {
  /** null = migration not applied yet (show "preparing", not zero). */
  available: boolean;
  paidTotalKrw: number;
  paidCount: number;
  refundedTotalKrw: number;
  activeSubscriptions: number;
  pendingSponsored: number;
};

export function summarizeRevenue(rows: {
  payments: { amount_krw: number; refunded_krw: number; status: string }[];
  activeSubscriptions: number;
  pendingSponsored: number;
}): RevenueSummary {
  const paid = rows.payments.filter(
    (p) => p.status === 'paid' || p.status === 'partially_refunded' || p.status === 'refunded',
  );
  return {
    available: true,
    paidTotalKrw: paid.reduce((sum, p) => sum + p.amount_krw - p.refunded_krw, 0),
    paidCount: paid.length,
    refundedTotalKrw: paid.reduce((sum, p) => sum + p.refunded_krw, 0),
    activeSubscriptions: rows.activeSubscriptions,
    pendingSponsored: rows.pendingSponsored,
  };
}

/** Admin revenue 자리. Before the migration, available=false. */
export async function getRevenueSummary(): Promise<RevenueSummary> {
  const empty: RevenueSummary = {
    available: false, paidTotalKrw: 0, paidCount: 0,
    refundedTotalKrw: 0, activeSubscriptions: 0, pendingSponsored: 0,
  };
  const supabase = getSupabaseClient();
  if (!supabase) return empty;
  const [payments, subs, sponsored] = await Promise.all([
    supabase.from('payments').select('amount_krw,refunded_krw,status').limit(1000),
    supabase.from('subscriptions').select('id', { count: 'exact', head: true }).eq('status', 'active'),
    supabase.from('sponsored_posts').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ]);
  if (payments.error || subs.error || sponsored.error) return empty;
  return summarizeRevenue({
    payments: (payments.data ?? []) as any[],
    activeSubscriptions: subs.count ?? 0,
    pendingSponsored: sponsored.count ?? 0,
  });
}

export type SponsoredRequest = {
  id: string;
  postId: string;
  advertiserId: string;
  status: 'pending' | 'approved' | 'rejected' | 'ended';
  createdAt: string;
  postBody: string;
  username: string;
};

/** Admin approval queue for sponsored posts. */
export async function listSponsoredRequests(): Promise<SponsoredRequest[] | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('sponsored_posts')
    .select('id,post_id,advertiser_id,status,created_at,posts(body),profiles!sponsored_posts_advertiser_id_fkey(username)')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) return null;
  return (data ?? []).map((row: any): SponsoredRequest => {
    const post = Array.isArray(row.posts) ? row.posts[0] : row.posts;
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.id, postId: row.post_id, advertiserId: row.advertiser_id,
      status: row.status, createdAt: row.created_at,
      postBody: post?.body ?? '', username: profile?.username ?? '',
    };
  });
}

export async function decideSponsored(id: string, status: 'approved' | 'rejected' | 'ended'): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('sponsored_posts').update({ status }).eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('not-allowed');
}

/** Post ids currently approved as sponsored, for the feed label.
 *  Empty set before the migration is applied. */
export async function getSponsoredPostIds(postIds: string[]): Promise<Set<string>> {
  const supabase = getSupabaseClient();
  if (!supabase || postIds.length === 0) return new Set();
  const { data, error } = await supabase
    .from('sponsored_posts').select('post_id')
    .in('post_id', postIds).eq('status', 'approved');
  if (error) return new Set();
  return new Set((data ?? []).map((row: any) => row.post_id as string));
}
