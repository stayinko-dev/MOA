import { getSupabaseClient } from '../../lib/supabase/client';
import {
  normalizeSupportStatus, sortSupportQueue, validateSupportDraft,
  type SupportCategory, type SupportDraft, type SupportStatus,
} from './myUnit';

export type SupportRequest = {
  id: string;
  userId: string;
  category: SupportCategory | string;
  subject: string;
  body: string;
  status: SupportStatus;
  adminReply: string | null;
  createdAt: string;
  updatedAt: string;
};

const COLUMNS =
  'id,user_id,category,subject,body,status,admin_reply,created_at,updated_at';

function isMissingSchema(error: unknown): boolean {
  const code = (error as { code?: string })?.code;
  const message = error instanceof Error ? error.message : String(error ?? '');
  return code === '42P01' || code === '42703'
    || code === 'PGRST205' || code === 'PGRST204'
    || /does not exist|schema cache/.test(message);
}

function mapRow(row: any): SupportRequest {
  return {
    id: row.id,
    userId: row.user_id,
    category: row.category ?? 'other',
    subject: row.subject ?? '',
    body: row.body ?? '',
    status: normalizeSupportStatus(row.status ?? 'open'),
    adminReply: row.admin_reply ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? row.created_at,
  };
}

/**
 * My support requests, newest first. RLS ("support own read") scopes
 * this to the signed-in member. Before 20261215_my_unit.sql is
 * applied the table does not exist: that reads as
 * 'support-unavailable' so MY shows the preparing note instead of an
 * error or a fake empty history.
 */
export async function listMySupportRequests(): Promise<SupportRequest[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('support_requests')
    .select(COLUMNS)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) {
    throw isMissingSchema(error) ? new Error('support-unavailable') : error;
  }
  return (data ?? []).map(mapRow);
}

/**
 * File a support request. The draft is validated here and again by
 * the database checks/guard trigger (category, lengths, daily rate
 * limit, suspension). Status always starts 'open'; members cannot
 * set an admin reply.
 */
export async function createSupportRequest(
  draft: SupportDraft,
): Promise<SupportRequest> {
  const validation = validateSupportDraft(draft);
  if (!validation.ok) throw new Error(`support-invalid-${validation.error}`);
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error('not-signed-in');
  const { data, error } = await supabase
    .from('support_requests')
    .insert({
      user_id: user.id,
      category: validation.category,
      subject: validation.subject,
      body: validation.body,
    })
    .select(COLUMNS)
    .single();
  if (error) {
    if (isMissingSchema(error)) throw new Error('support-unavailable');
    const message = error.message ?? '';
    if (/rate limit/.test(message)) throw new Error('support-rate-limit');
    if (/suspended/.test(message)) throw new Error('support-suspended');
    throw error;
  }
  return mapRow(data);
}

// ------------------------------------------------------------ admin queue
// Admin read/update policies live in the same migration. Bodies are
// read here because answering them is the point of the queue; the
// dashboard stats only ever show aggregate counts.

export async function listSupportQueue(): Promise<SupportRequest[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('support_requests')
    .select(COLUMNS)
    .order('created_at', { ascending: true })
    .limit(200);
  if (error) {
    throw isMissingSchema(error) ? new Error('support-unavailable') : error;
  }
  return sortSupportQueue((data ?? []).map(mapRow));
}

export async function updateSupportRequest(
  id: string,
  patch: { status: SupportStatus; adminReply?: string | null },
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const update: Record<string, unknown> = { status: patch.status };
  if (patch.adminReply !== undefined) {
    update.admin_reply = patch.adminReply?.trim() ? patch.adminReply.trim() : null;
  }
  const { data, error } = await supabase
    .from('support_requests')
    .update(update)
    .eq('id', id)
    .select('id');
  if (error) {
    throw isMissingSchema(error) ? new Error('support-unavailable') : error;
  }
  // No row updated means RLS blocked it: the admin update policy from
  // 20261215_my_unit.sql has not been applied yet.
  if (!data || data.length === 0) throw new Error('admin-policy-missing');
}
