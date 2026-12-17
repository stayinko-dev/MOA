import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import { maskSensitive } from '../batch/batch99Tools';
import {
  buildB100AuditCsv, summarizeB100AuditExport,
  summarizeB100ErrorTrend, summarizeB100ReportTrend,
  summarizeB100SanctionExpiry,
} from '../batch/batch100Tools';
import { loadBatch99Data, type Batch99Data } from './batch99Data';

/**
 * Batch unit 100 admin panels, lazy-loaded out of the admin chunk:
 * error trend, security report trend, sanction expiry queue and
 * audit log CSV export. Reuses the batch 99 row loader; a section
 * whose table cannot be read shows preparing, never a fake zero.
 */
export default function Batch100AdminPanels() {
  const { copy, locale } = useLocale();
  const text = copy.batch100Tools;
  const [data, setData] = useState<Batch99Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch99Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const errors = useMemo(
    () => summarizeB100ErrorTrend(data?.errors ?? null), [data]);
  const reports = useMemo(
    () => summarizeB100ReportTrend(data?.reports ?? null), [data]);
  const expiry = useMemo(
    () => summarizeB100SanctionExpiry(data?.sanctions ?? null), [data]);
  const audit = useMemo(
    () => summarizeB100AuditExport(data?.audit ?? null), [data]);

  if (!data) return <p role="status">{copy.ops.loading}</p>;

  const fill = (template: string, values: Record<string, string | number>) => (
    Object.entries(values).reduce(
      (out, [key, value]) => out.replace(`{${key}}`, String(value)), template)
  );
  const direction = (value: string) => (
    value === 'up' ? text.dirUp
      : value === 'down' ? text.dirDown
        : value === 'new' ? text.dirNew : text.dirFlat);
  const dailyLine = (daily: { daysAgo: number; count: number }[]) => daily
    .map((day) => `${day.daysAgo}${text.daySuffix}:${day.count}`).join(' · ');

  const downloadAuditCsv = () => {
    if (!data.audit) return;
    const blob = new Blob(
      [`\uFEFF${buildB100AuditCsv(data.audit)}`],
      { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'moa-admin-audit-log.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>

      <h4 className="home-section-title">{text.errT}</h4>
      {errors === null ? <p className="feed-sample-note">{text.preparing}</p> : (
        <>
          <p className="feed-sample-note">{fill(text.errS, {
            n: errors.last14, p: errors.prior14,
            d: direction(errors.direction), s: errors.serverLast14,
          })}</p>
          <p className="feed-sample-note">{dailyLine(errors.daily)}</p>
          {errors.byKind.length > 0 && (
            <p className="feed-sample-note">{text.errKinds}: {
              errors.byKind.map((row) => fill(text.trendRow, {
                k: row.key, n: row.last14, p: row.prior14,
              })).join(' · ')
            }</p>
          )}
          <p className="feed-sample-note">{text.errNote}</p>
        </>
      )}

      <h4 className="home-section-title">{text.repT}</h4>
      {reports === null ? <p className="feed-sample-note">{text.preparing}</p> : (
        <>
          <p className="feed-sample-note">{fill(text.repS, {
            n: reports.last14, p: reports.prior14,
            d: direction(reports.direction), o: reports.openLast14,
            c: reports.closedLast14, r: reports.repeatTargets14,
          })}</p>
          <p className="feed-sample-note">{dailyLine(reports.daily)}</p>
          {reports.byReason.length > 0 && (
            <p className="feed-sample-note">{text.repReasons}: {
              reports.byReason.map((row) => fill(text.trendRow, {
                k: row.key, n: row.last14, p: row.prior14,
              })).join(' · ')
            }</p>
          )}
          {reports.byType.length > 0 && (
            <p className="feed-sample-note">{text.repTypes}: {
              reports.byType.map((row) => fill(text.trendRow, {
                k: row.key, n: row.last14, p: row.prior14,
              })).join(' · ')
            }</p>
          )}
          <p className="feed-sample-note">{text.repNote}</p>
        </>
      )}

      <h4 className="home-section-title">{text.expT}</h4>
      {expiry === null ? <p className="feed-sample-note">{text.preparing}</p> : (
        <>
          <p className="feed-sample-note">{fill(text.expS, {
            n: expiry.activeTimed, d: expiry.expiring24h,
            w: expiry.expiring7d, m: expiry.expiring30d,
            e: expiry.expiredNotRevoked, p: expiry.permanent,
          })}</p>
          {expiry.queue.length === 0
            ? <p className="feed-sample-note">{text.expEmpty}</p>
            : (
              <ul className="admin-report-list">
                {expiry.queue.map((row) => (
                  <li key={row.id} className="admin-report">
                    <div className="admin-report-head">
                      <span className="admin-report-type">
                        {fill(text.expDaysLeft, { d: row.daysLeft })}
                      </span>
                      <span className="admin-report-reason">
                        {maskSensitive(row.reason)}
                      </span>
                      <span className="admin-report-date">
                        {formatDateTime(row.suspendedUntil!, locale)}
                      </span>
                    </div>
                    <p className="admin-detail-meta">{row.userId}</p>
                  </li>
                ))}
              </ul>
            )}
          <p className="feed-sample-note">{text.expNote}</p>
        </>
      )}

      <h4 className="home-section-title">{text.auditT}</h4>
      {audit === null ? <p className="feed-sample-note">{text.preparing}</p> : (
        <>
          <p className="feed-sample-note">{fill(text.auditS, {
            n: audit.total, m: audit.last30d,
            a: audit.actions, u: audit.admins,
          })}</p>
          <button
            type="button"
            className="feed-chip"
            onClick={downloadAuditCsv}
            disabled={audit.total === 0}
          >
            {text.auditDownload}
          </button>
          <p className="feed-sample-note">{text.auditNote}</p>
        </>
      )}
    </section>
  );
}
