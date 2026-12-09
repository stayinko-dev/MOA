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
export type ModerationAuditEntry = { id: string; actor_id: string | null; action: string; report_id: string | null; previous_status: ReportStatus; new_status: ReportStatus; created_at: string };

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
    .select('id,actor_id,action,report_id,previous_status,new_status,created_at')
    .order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return (data ?? []) as ModerationAuditEntry[];
}
