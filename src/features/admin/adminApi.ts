import { getSupabaseClient } from '../../lib/supabase/client';

export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

export type AdminReport = {
  id: string;
  reporterId: string;
  targetType: string;
  targetId: string;
  reason: string;
  snapshot: Record<string, unknown>;
  status: ReportStatus;
  createdAt: string;
};

export type AdminStats = {
  members: number | null;
  posts: number | null;
  meetups: number | null;
  communities: number | null;
  pendingJoinRequests: number | null;
  challenges: number | null;
  checkins: number | null;
  notifications: number | null;
  openReports: number | null;
};

/**
 * Reports for the admin dashboard. RLS: "admin read reports" already allows
 * select when app_metadata.role = 'admin'; "reporter read own" covers the
 * reporter's own rows. Status changes need the admin update policy in
 * supabase/migrations/20261213_admin_reports.sql (not yet applied).
 */
export async function listReports(status: ReportStatus | 'all'): Promise<AdminReport[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  let query = supabase
    .from('reports')
    .select('id,reporter_id,target_type,target_id,reason,content_snapshot,status,created_at')
    .order('created_at', { ascending: false })
    .limit(100);
  if (status !== 'all') query = query.eq('status', status);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map((row: any): AdminReport => ({
    id: row.id,
    reporterId: row.reporter_id,
    targetType: row.target_type,
    targetId: row.target_id,
    reason: row.reason ?? '',
    snapshot: (row.content_snapshot ?? {}) as Record<string, unknown>,
    status: row.status as ReportStatus,
    createdAt: row.created_at,
  }));
}

export async function updateReportStatus(id: string, status: ReportStatus): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('reports')
    .update({ status })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  // No row updated means RLS blocked it: the admin update policy from
  // 20261213_admin_reports.sql has not been applied yet.
  if (!data || data.length === 0) throw new Error('admin-policy-missing');
}

/**
 * Head counts from real tables. Until the admin read policies in
 * 20261213_admin_reports.sql are applied, counts only cover rows the
 * admin account can already see, so each count may under-report.
 */
export async function getAdminStats(): Promise<AdminStats> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  async function count(table: string, filter?: (q: any) => any): Promise<number | null> {
    let query = supabase!.from(table).select('id', { count: 'exact', head: true });
    if (filter) query = filter(query);
    const { count: value, error } = await query;
    return error ? null : value ?? null;
  }
  // Communities + pending join requests connect the Meetups unit to the
  // dashboard: hosts approve requests in-app, admins watch the totals.
  // Full counts need the admin read policies in
  // 20261214_meetups_unit.sql; until then these may under-report.
  const [members, posts, meetups, communities, pendingJoinRequests, challenges, checkins, notifications, openReports] =
    await Promise.all([
      count('profiles'),
      count('posts'),
      count('community_events'),
      count('communities'),
      count('community_members', (q) => q.eq('status', 'pending')),
      // Challenge counts need the admin read policies in
      // 20261214_challenges_unit.sql; before it is applied the tables
      // do not exist and these read as unavailable (null), not zero.
      count('challenges'),
      count('challenge_checkins'),
      // Notification volume connects the Activities unit to the dashboard.
      // Full counts need the admin read policy in
      // 20261214_activities_unit.sql; before it, only the admin's own
      // notifications are visible and this under-reports.
      count('notifications'),
      count('reports', (q) => q.eq('status', 'open')),
    ]);
  return {
    members, posts, meetups, communities, pendingJoinRequests,
    challenges, checkins, notifications, openReports,
  };
}
