import { getSupabaseClient } from '../../lib/supabase/client';
import { APP_VERSION } from './errorReporting';

/**
 * Operations checklist data for the admin dashboard.
 *
 * Migration state is probed by touching the table/function each unit
 * added: a successful (even empty) read means applied, an error means
 * pending. Counts read null (shown as unavailable, never fake zero)
 * until their migration lands. Server-side errors have no table yet:
 * `serverErrors` stays null and the panel points at Supabase logs
 * until an Edge Function writes into `client_errors` with
 * kind='server' (the column already allows it).
 */

export type MigrationProbe = { id: string; applied: boolean };

export type OpsStatus = {
  appVersion: string;
  migrations: MigrationProbe[];
  seedTotal: number | null;
  openReports: number | null;
  clientErrors24h: number | null;
  clientErrorsTotal: number | null;
  serverErrors: number | null;
};

export type ClientErrorRow = {
  id: string;
  kind: string;
  message: string;
  route: string;
  appVersion: string;
  createdAt: string;
};

const PROBES: { id: string; table: string }[] = [
  { id: 'admin-reports', table: 'reports' },
  { id: 'notifications', table: 'notifications' },
  { id: 'challenges', table: 'challenges' },
  { id: 'activities', table: 'notification_preferences' },
  { id: 'admin-safety', table: 'admin_audit_log' },
  { id: 'social-growth', table: 'conversations' },
  { id: 'monetization', table: 'payments' },
  { id: 'groups', table: 'community_posts' },
  { id: 'onboarding', table: 'profiles' },
  { id: 'trust', table: 'event_attendance' },
  { id: 'seed', table: 'communities' },
  { id: 'push', table: 'push_subscriptions' },
  { id: 'ops-monitoring', table: 'client_errors' },
];

async function probe(table: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;
  const { error } = await supabase.from(table).select('id', { head: true, count: 'exact' }).limit(1);
  return !error;
}

async function count(
  table: string,
  filter?: (q: any) => any,
): Promise<number | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  let query = supabase.from(table).select('id', { count: 'exact', head: true });
  if (filter) query = filter(query);
  const { count: value, error } = await query;
  return error ? null : value ?? null;
}

export async function getOpsStatus(): Promise<OpsStatus> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const [probes, seedGroups, seedMeetups, seedChallenges, openReports, errors24h, errorsTotal, serverErrors] =
    await Promise.all([
      Promise.all(PROBES.map(async (p) => ({ id: p.id, applied: await probe(p.table) }))),
      count('communities', (q) => q.eq('is_seed', true)),
      count('community_events', (q) => q.eq('is_seed', true)),
      count('challenges', (q) => q.eq('is_seed', true)),
      count('reports', (q) => q.eq('status', 'open')),
      count('client_errors', (q) => q.gte('created_at', since).neq('kind', 'server')),
      count('client_errors', (q) => q.neq('kind', 'server')),
      count('client_errors', (q) => q.eq('kind', 'server')),
    ]);
  const seedParts = [seedGroups, seedMeetups, seedChallenges];
  return {
    appVersion: APP_VERSION,
    migrations: probes,
    seedTotal: seedParts.every((v) => v !== null)
      ? seedParts.reduce((sum, v) => sum + (v ?? 0), 0)
      : null,
    openReports,
    clientErrors24h: errors24h,
    clientErrorsTotal: errorsTotal,
    serverErrors,
  };
}

export async function listClientErrors(): Promise<ClientErrorRow[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('client_errors')
    .select('id,kind,message,route,app_version,created_at')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error('ops-migration-missing');
  return (data ?? []).map((row: any): ClientErrorRow => ({
    id: row.id,
    kind: row.kind,
    message: row.message,
    route: row.route ?? '',
    appVersion: row.app_version ?? '',
    createdAt: row.created_at,
  }));
}
