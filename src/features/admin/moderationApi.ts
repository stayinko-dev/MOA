import type { getSupabaseClient } from '../../lib/supabase/client';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';
export type ModerationMedia = { url: string; media_type: 'image' | 'video'; name: string };
export type ModerationReport = {
  id: string;
  reporter_id: string | null;
  target_type: string;
  target_id: string;
  reason: string;
  status: ReportStatus;
  created_at: string;
  content_snapshot: Record<string, unknown>;
  media: ModerationMedia[];
};
export type ModerationAuditEntry = { id: string; actor_id: string | null; action: string; report_id: string | null; subject_type?: string | null; subject_id?: string | null; previous_status: ReportStatus | 'visible' | 'hidden' | 'active' | 'suspended'; new_status: ReportStatus | 'visible' | 'hidden' | 'active' | 'suspended'; created_at: string };
export type ManagedPost = { id: string; user_id: string; body: string; visibility: string; moderation_status: 'visible' | 'hidden'; created_at: string; author: string; media: ModerationMedia[]; likes: number; comments: number; views: number };
export type ManagedMember = { id: string; email: string; username: string; displayName: string; bio: string; avatarPath: string | null; visibility: string; createdAt: string; lastSignInAt: string | null; status: 'active' | 'suspended' };
export type AdminOverview = { members: number; posts: number; openReports: number; hiddenPosts: number; updatedAt: string };

function findAssets(value: unknown, assets: { path: string; type: 'image' | 'video' }[] = []) {
  if (Array.isArray(value)) { value.forEach((item) => findAssets(item, assets)); return assets; }
  if (!value || typeof value !== 'object') return assets;
  const row = value as Record<string, unknown>;
  for (const [key, item] of Object.entries(row)) {
    if (typeof item === 'string' && ['storage_path', 'avatar_path', 'cover_path', 'cover_image_path'].includes(key)) {
      const type = row.media_type === 'video' || /\.(mp4|mov|webm)$/i.test(item) ? 'video' : 'image';
      assets.push({ path: item, type });
    } else findAssets(item, assets);
  }
  return assets;
}

export async function loadModerationReports(client: Client, status: ReportStatus | 'all' = 'open'): Promise<ModerationReport[]> {
  let query = client.from('reports').select('id,reporter_id,target_type,target_id,reason,status,created_at,content_snapshot').order('created_at', { ascending: false });
  if (status !== 'all') query = query.eq('status', status);
  const { data, error } = await query.limit(100);
  if (error) throw error;
  return Promise.all((data ?? []).map(async (row) => {
    const assets = [...new Map(findAssets(row.content_snapshot).map((asset) => [asset.path, asset])).values()];
    const media = await Promise.all(assets.map(async (asset) => {
      const { data: signed, error: signedError } = await client.storage.from('moa-media').createSignedUrl(asset.path, 900);
      if (signedError) throw signedError;
      return { url: signed.signedUrl, media_type: asset.type, name: asset.path.split('/').at(-1) || 'reported-media' };
    }));
    return { ...row, status: row.status as ReportStatus, content_snapshot: row.content_snapshot as Record<string, unknown>, media } as ModerationReport;
  }));
}

export async function updateReportStatus(client: Client, reportId: string, status: ReportStatus): Promise<void> {
  const { error } = await client.rpc('update_moa_report_status', { requested_report: reportId, requested_status: status });
  if (error) throw error;
}

export async function loadModerationAudit(client: Client): Promise<ModerationAuditEntry[]> {
  const { data, error } = await client.from('admin_audit_logs')
    .select('id,actor_id,action,report_id,subject_type,subject_id,previous_status,new_status,created_at')
    .order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return (data ?? []) as ModerationAuditEntry[];
}

export async function loadManagedPosts(client: Client, filter: 'all' | 'visible' | 'hidden', sort: 'recent' | 'likes' | 'views' | 'comments'): Promise<ManagedPost[]> {
  const { data, error } = await client.rpc('load_moa_admin_posts', {
    requested_filter: filter, requested_sort: sort, requested_limit: 100, requested_offset: 0,
  });
  if (error) throw error;
  const rows = await Promise.all(((data ?? []) as unknown[]).map(async (raw) => {
    const row = raw as unknown as Record<string, unknown>;
    const assets = (row.media as Array<{ storage_path: string; media_type: 'image' | 'video' }> | null) ?? [];
    const media = await Promise.all(assets.map(async (asset) => {
      const { data: signed, error: signedError } = await client.storage.from('moa-media').createSignedUrl(asset.storage_path, 900);
      if (signedError) throw signedError;
      return { url: signed.signedUrl, media_type: asset.media_type, name: asset.storage_path.split('/').at(-1) || 'post-media' };
    }));
    return {
      id: String(row.id), user_id: String(row.user_id), body: String(row.body ?? ''), visibility: String(row.visibility),
      moderation_status: row.moderation_status as ManagedPost['moderation_status'], created_at: String(row.created_at),
      author: String(row.author || String(row.user_id).slice(0, 8)), media,
      likes: Number(row.likes ?? 0), comments: Number(row.comments ?? 0), views: Number(row.views ?? 0),
    };
  }));
  return rows;
}

export async function updateManagedPost(client: Client, postId: string, status: ManagedPost['moderation_status']): Promise<void> {
  const { error } = await client.rpc('admin_moderate_post', { requested_post: postId, requested_status: status });
  if (error) throw error;
}

export async function loadManagedMembers(client: Client, page = 1): Promise<{ members: ManagedMember[]; page: number; hasMore: boolean }> {
  const { data, error } = await client.functions.invoke('manage-member', { body: { operation: 'list', page } });
  if (error) throw error;
  return data as { members: ManagedMember[]; page: number; hasMore: boolean };
}

export async function updateManagedMember(client: Client, memberId: string, status: ManagedMember['status']): Promise<void> {
  const { error } = await client.functions.invoke('manage-member', { body: { operation: 'set_status', memberId, status } });
  if (error) throw error;
}

export async function loadAdminOverview(client: Client): Promise<AdminOverview> {
  const { data, error } = await client.functions.invoke('manage-member', { body: { operation: 'overview' } });
  if (error) throw error;
  return data as AdminOverview;
}

