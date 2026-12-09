import { useEffect, useMemo, useState } from 'react';
import type { getSupabaseClient } from '../../lib/supabase/client';
import { loadModerationAudit, loadModerationReports, updateReportStatus, type ModerationAuditEntry, type ModerationReport, type ReportStatus } from './moderationApi';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type Props = { client: Client; onOpenLegacy: () => void };
const filters: Array<ReportStatus | 'all'> = ['open', 'reviewing', 'resolved', 'dismissed', 'all'];
const label = (value: ReportStatus | 'all') => value === 'all' ? 'All' : value[0].toUpperCase() + value.slice(1);

function originalText(report: ModerationReport): string {
  const snapshot = report.content_snapshot;
  const source = (snapshot.post || snapshot.comment || snapshot.community_post || snapshot.community_event || snapshot.profile || snapshot.community) as Record<string, unknown> | undefined;
  if (!source) return 'Original content is unavailable in this report snapshot.';
  const fields = ['body', 'description', 'title', 'display_name', 'username', 'name'];
  const content = fields.map((key) => source[key]).find((value) => typeof value === 'string' && value.trim());
  return typeof content === 'string' ? content : 'This report contains media or profile metadata without text.';
}

function authorId(report: ModerationReport): string {
  const snapshot = report.content_snapshot;
  const source = (snapshot.post || snapshot.comment || snapshot.community_post || snapshot.profile || snapshot.community) as Record<string, unknown> | undefined;
  const author = source?.user_id || source?.created_by || source?.id;
  return typeof author === 'string' ? author : 'Unavailable';
}

export function ModerationDashboard({ client, onOpenLegacy }: Props) {
  const [filter, setFilter] = useState<ReportStatus | 'all'>('open');
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [audit, setAudit] = useState<ModerationAuditEntry[]>([]);
  const [auditError, setAuditError] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const selected = useMemo(() => reports.find((item) => item.id === selectedId) ?? null, [reports, selectedId]);

  async function refresh(nextFilter = filter) {
    setLoading(true); setError(''); setNotice('');
    try {
      const [result, auditEntries] = await Promise.all([loadModerationReports(client, nextFilter), loadModerationAudit(client)]);
      setReports(result);
      setAudit(auditEntries);
      setAuditError('');
      setSelectedId((current) => result.some((item) => item.id === current) ? current : result[0]?.id ?? null);
    } catch (cause) {
      const value = cause as { code?: string; message?: string };
      setError(value.code === '42501' ? 'Admin database access is not enabled for this development account.' : value.code === '42P01' || value.code === 'PGRST205' ? 'The reports migration has not been applied to the development database yet.' : value.message || 'Reports could not be loaded.');
    } finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, [client, filter]);

  async function changeStatus(status: ReportStatus) {
    if (!selected) return;
    setBusy(true); setError('');
    try {
      await updateReportStatus(client, selected.id, status);
      setReports((current) => current.map((item) => item.id === selected.id ? { ...item, status } : item));
      setNotice('Review status updated. Original content is preserved.');
      try { setAudit(await loadModerationAudit(client)); setAuditError(''); }
      catch { setAuditError('The report was updated, but the activity log could not be refreshed.'); }
      if (filter !== 'all' && status !== filter) setSelectedId(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The report status could not be changed.'); }
    finally { setBusy(false); }
  }

  return (
    <div className="moderation-screen">
      <main className="moderation-main">
        <header className="moderation-heading"><div><span className="home-feed-eyebrow">MOA ADMIN</span><h1>Moderation</h1><p>Review reported content and preserve the original evidence.</p></div><button type="button" onClick={onOpenLegacy}>Legacy admin tools</button></header>
        <div className="moderation-filters" role="tablist" aria-label="Report status filter">{filters.map((value) => <button key={value} type="button" role="tab" aria-selected={filter === value} className={filter === value ? 'is-active' : ''} onClick={() => setFilter(value)}>{label(value)}</button>)}</div>
        {error && <div className="home-feed-alert" role="alert"><span>{error}</span><button type="button" onClick={() => void refresh()}>Retry</button></div>}
        {notice && <div className="community-success" role="status">{notice}<button type="button" aria-label="Dismiss confirmation" onClick={() => setNotice('')}>×</button></div>}
        {loading ? <div className="home-feed-loading" role="status">Loading reports…</div> : <div className="moderation-layout">
          <section className="moderation-list" aria-label="Reports">
            {reports.length ? reports.map((report) => <button key={report.id} type="button" className={`moderation-report-row${selectedId === report.id ? ' is-active' : ''}`} aria-pressed={selectedId === report.id} onClick={() => setSelectedId(report.id)}><span className={`moderation-status is-${report.status}`}>{label(report.status)}</span><strong>{report.reason.split('\n')[0]}</strong><span>{report.target_type.replace('_', ' ')} · {report.reporter_id ? `@${report.reporter_id.slice(0, 8)}` : 'Deleted member'}</span><small>{new Date(report.created_at).toLocaleString('en-US')}</small></button>) : <div className="moderation-empty"><h2>No {filter === 'all' ? '' : `${filter} `}reports</h2><p>New reports will appear here for review.</p></div>}
          </section>
          {selected && <article className="moderation-detail" aria-label="Report details">
            <header><div><span className={`moderation-status is-${selected.status}`}>{label(selected.status)}</span><h2>{selected.target_type.replace('_', ' ')} report</h2><p>Reported {new Date(selected.created_at).toLocaleString('en-US')}</p></div><span className="moderation-reporter">Reporter {selected.reporter_id ? `@${selected.reporter_id.slice(0, 8)}` : 'Deleted member'}</span></header>
            <dl><div><dt>Reason</dt><dd>{selected.reason}</dd></div><div><dt>Content author</dt><dd>{authorId(selected)}</dd></div><div><dt>Target ID</dt><dd>{selected.target_id}</dd></div></dl>
            <section className="moderation-original"><h3>Original submitted content</h3><pre>{originalText(selected)}</pre>{selected.media.map((item) => item.media_type === 'image' ? <img key={item.url} src={item.url} alt="Reported original media" /> : <video key={item.url} src={item.url} controls playsInline preload="metadata" aria-label="Reported original video" />)}<p>Original content is preserved in the report record, even if the author changes or removes the live content.</p></section>
            <footer className="moderation-actions">{selected.status !== 'reviewing' && <button type="button" disabled={busy} onClick={() => void changeStatus('reviewing')}>Mark reviewing</button>}{selected.status !== 'resolved' && <button type="button" disabled={busy} onClick={() => void changeStatus('resolved')}>Resolve report</button>}{selected.status !== 'dismissed' && <button className="is-danger" type="button" disabled={busy} onClick={() => void changeStatus('dismissed')}>Dismiss report</button>}</footer>
          </article>}
        </div>}
        {!loading && <section className="moderation-audit" aria-label="Admin audit log"><h2>Recent admin activity</h2>{auditError && <p role="alert">{auditError}</p>}{audit.length ? <ul>{audit.map((entry) => <li key={entry.id}><span className={`moderation-status is-${entry.new_status}`}>{label(entry.new_status)}</span><span>Report status changed from {entry.previous_status} to {entry.new_status}</span><small>{entry.actor_id ? `Admin ${entry.actor_id.slice(0, 8)}` : 'Former admin'} · {new Date(entry.created_at).toLocaleString('en-US')}</small></li>)}</ul> : <p>No moderation actions recorded yet.</p>}</section>}
      </main>
    </div>
  );
}

export default ModerationDashboard;
