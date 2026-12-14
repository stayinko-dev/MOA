import { useCallback, useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  getAdminStats, listReports, updateReportStatus,
  type AdminReport, type AdminStats, type ReportStatus,
} from './adminApi';

const STATUS_FILTERS: (ReportStatus | 'all')[] = [
  'all', 'open', 'reviewing', 'resolved', 'dismissed',
];
const NEXT_STATUSES: ReportStatus[] = ['reviewing', 'resolved', 'dismissed'];

/**
 * Real admin dashboard replacing the admin-demo.html iframe.
 * Access is gated in App.tsx by app_metadata.role === 'admin', and the
 * database enforces it again through RLS ("admin read reports").
 */
export function AdminScreen({ email, onLogout }: { email: string; onLogout: () => void }) {
  const { copy, locale } = useLocale();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [filter, setFilter] = useState<ReportStatus | 'all'>('open');
  const [reports, setReports] = useState<AdminReport[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async (status: ReportStatus | 'all') => {
    setReports(null); setFailed(false);
    try {
      const [nextStats, nextReports] = await Promise.all([
        getAdminStats(),
        listReports(status),
      ]);
      setStats(nextStats);
      setReports(nextReports);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(filter); }, [load, filter]);

  const selected = (reports ?? []).find((r) => r.id === selectedId) ?? null;

  async function handleStatus(report: AdminReport, status: ReportStatus) {
    if (busyId) return;
    setBusyId(report.id); setActionError(null);
    try {
      await updateReportStatus(report.id, status);
      setReports((prev) => (prev ?? []).map((r) => (
        r.id === report.id ? { ...r, status } : r
      )));
      void getAdminStats().then(setStats).catch(() => undefined);
    } catch (error) {
      setActionError(
        error instanceof Error && error.message === 'admin-policy-missing'
          ? copy.admin.policyMissing
          : copy.admin.actionError,
      );
    } finally {
      setBusyId(null);
    }
  }

  const statusLabel = (status: ReportStatus | 'all') => copy.admin.status[status];
  const statItems: { label: string; value: number | null }[] = stats ? [
    { label: copy.admin.statMembers, value: stats.members },
    { label: copy.admin.statPosts, value: stats.posts },
    { label: copy.admin.statMeetups, value: stats.meetups },
    { label: copy.admin.statCommunities, value: stats.communities },
    { label: copy.admin.statPendingRequests, value: stats.pendingJoinRequests },
    { label: copy.admin.statChallenges, value: stats.challenges },
    { label: copy.admin.statCheckins, value: stats.checkins },
    { label: copy.admin.statNotifications, value: stats.notifications },
    { label: copy.admin.statOpenReports, value: stats.openReports },
  ] : [];

  return (
    <div className="feed-shell admin-shell">
      <header className="feed-header">
        <strong className="feed-brand">{copy.brand}</strong>
        <span className="feed-header-title">{copy.admin.title}</span>
        <span className="admin-email">{email}</span>
        <button type="button" className="feed-logout" onClick={onLogout}>
          {copy.header.logout}
        </button>
      </header>

      <main className="feed-main admin-main">
        <p className="meetup-label">{copy.admin.eyebrow}</p>
        <h2 className="meetup-title">{copy.admin.title}</h2>

        {stats && (
          <div className="admin-stats">
            {statItems.map((item) => (
              <div key={item.label} className="admin-stat">
                <strong>{item.value === null ? '—' : item.value.toLocaleString(locale)}</strong>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        )}

        <div className="feed-chips admin-filters" role="tablist" aria-label={copy.admin.reports}>
          {STATUS_FILTERS.map((status) => (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={filter === status}
              className={filter === status ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => { setFilter(status); setSelectedId(null); }}
            >
              {statusLabel(status)}
            </button>
          ))}
        </div>

        {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}

        {failed ? (
          <section className="feed-error" role="alert">
            <p>{copy.admin.loadError}</p>
            <button type="button" onClick={() => void load(filter)}>{copy.admin.retry}</button>
          </section>
        ) : reports === null ? (
          <div className="feed-skeleton" role="status" aria-label={copy.admin.loading}>
            {[0, 1, 2].map((i) => (
              <div key={i} className="feed-skeleton-card">
                <div className="feed-skeleton-line short" />
                <div className="feed-skeleton-line" />
              </div>
            ))}
          </div>
        ) : reports.length === 0 ? (
          <p className="feed-empty">{copy.admin.empty}</p>
        ) : (
          <ul className="admin-report-list">
            {reports.map((report) => (
              <li key={report.id} className="admin-report">
                <button
                  type="button"
                  className="admin-report-head"
                  aria-expanded={selectedId === report.id}
                  onClick={() => setSelectedId(selectedId === report.id ? null : report.id)}
                >
                  <span className="admin-report-type">
                    {copy.admin.targetType[report.targetType as keyof typeof copy.admin.targetType]
                      ?? report.targetType}
                  </span>
                  <span className="admin-report-reason">{report.reason}</span>
                  <span className="admin-report-status">{statusLabel(report.status)}</span>
                  <span className="admin-report-date">
                    {new Date(report.createdAt).toLocaleDateString(locale)}
                  </span>
                </button>
                {selected?.id === report.id && (
                  <div className="admin-report-detail">
                    <p className="admin-detail-label">{copy.admin.snapshot}</p>
                    <pre className="admin-snapshot">
                      {JSON.stringify(report.snapshot, null, 2)}
                    </pre>
                    <p className="admin-detail-meta">
                      {copy.admin.targetId}: {report.targetId}
                      {' · '}{copy.admin.reporterId}: {report.reporterId}
                    </p>
                    <div className="admin-actions">
                      {NEXT_STATUSES.filter((s) => s !== report.status).map((status) => (
                        <button
                          key={status}
                          type="button"
                          className="feed-chip"
                          disabled={busyId === report.id}
                          onClick={() => void handleStatus(report, status)}
                        >
                          {copy.admin.markAs.replace('{status}', statusLabel(status))}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
