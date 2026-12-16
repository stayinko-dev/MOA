import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  filterB99Audit, maskSensitive, summarizeB99Audit,
  summarizeB99ContentQueue, summarizeB99Errors, summarizeB99Probes,
  summarizeB99Sanctions, summarizeB99Security,
} from '../batch/batch99Tools';
import { loadBatch99Data, type Batch99Data } from './batch99Data';

/**
 * Batch unit 99 admin panels, lazy-loaded out of the admin chunk:
 * 1. Error record viewer (client_errors, masked, kind filter).
 * 2. Security check panel (readability and counts, honest unknown).
 * 3. Admin action log viewer (filter and search).
 * 4. Content action queue (open reports grouped by target).
 * 5. Member sanction status (active, expiring, repeat).
 * 6. Table connection probes with a master SQL estimate.
 * A section whose table cannot be read shows preparing, never 0.
 */
export default function Batch99AdminPanels() {
  const { copy, locale } = useLocale();
  const text = copy.batch99Tools;
  const [data, setData] = useState<Batch99Data | null>(null);
  const [errorKind, setErrorKind] = useState('');
  const [auditAction, setAuditAction] = useState('');
  const [auditSearch, setAuditSearch] = useState('');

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
    () => summarizeB99Errors(data?.errors ?? null), [data]);
  const audit = useMemo(
    () => summarizeB99Audit(data?.audit ?? null), [data]);
  const queue = useMemo(
    () => summarizeB99ContentQueue(data?.reports ?? null), [data]);
  const sanctions = useMemo(
    () => summarizeB99Sanctions(
      data?.sanctions ?? null, data?.reports ?? null), [data]);
  const probes = useMemo(
    () => (data ? summarizeB99Probes(data.probes) : null), [data]);
  const security = useMemo(() => (data ? summarizeB99Security({
    openReports: queue?.openReports ?? null,
    reviewingReports: data.reports === null ? null
      : data.reports.filter((r) => r.status === 'reviewing').length,
    blocks: data.blocks,
    activeSanctions: sanctions?.active ?? null,
    errors24h: errors?.last24h ?? null,
    auditReadable: data.audit === null ? null : true,
    sanctionsReadable: data.sanctions === null ? null : true,
    errorsReadable: data.errors === null ? null : true,
  }) : null), [data, queue, sanctions, errors]);

  if (!data) return <p role="status">{copy.ops.loading}</p>;

  const fill = (template: string, values: Record<string, string | number>) => (
    Object.entries(values).reduce(
      (out, [key, value]) => out.replace(`{${key}}`, String(value)), template)
  );
  const shownErrors = (data.errors ?? [])
    .filter((row) => !errorKind || row.kind === errorKind).slice(0, 20);
  const shownAudit = filterB99Audit(
    data.audit ?? [], auditAction, auditSearch).slice(0, 30);
  const securityLabels: Record<string, string> = {
    openReports: text.secOpenReports,
    reviewingReports: text.secReviewingReports,
    blocks: text.secBlocks,
    activeSanctions: text.secActiveSanctions,
    errors24h: text.secErrors24h,
    auditReadable: text.secAuditReadable,
    sanctionsReadable: text.secSanctionsReadable,
    errorsReadable: text.secErrorsReadable,
  };

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>

      <h4 className="home-section-title">{text.errT}</h4>
      {errors === null ? <p className="feed-sample-note">{text.preparing}</p> : (
        <>
          <p className="feed-sample-note">{fill(text.errS, {
            n: errors.last24h, w: errors.last7d,
            t: errors.total, s: errors.server,
          })}</p>
          <div className="admin-stats seed-stats">
            {errors.byKind.map((row) => (
              <div key={row.key} className="admin-stat">
                <strong>{row.count.toLocaleString(locale)}</strong>
                <span>{row.key}</span>
              </div>
            ))}
          </div>
          <label>
            <select
              value={errorKind}
              onChange={(event) => setErrorKind(event.target.value)}
              aria-label={text.errT}
            >
              <option value="">{text.errFilterAll}</option>
              {errors.byKind.map((row) => (
                <option key={row.key} value={row.key}>{row.key}</option>
              ))}
            </select>
          </label>
          {shownErrors.length === 0
            ? <p className="feed-sample-note">{text.errEmpty}</p>
            : (
              <ul className="admin-report-list">
                {shownErrors.map((row) => (
                  <li key={row.id} className="admin-report">
                    <div className="admin-report-head">
                      <span className="admin-report-type">{row.kind}</span>
                      <span className="admin-report-reason">
                        {maskSensitive(row.message)}
                      </span>
                      <span className="admin-report-date">
                        {formatDateTime(row.createdAt, locale)}
                      </span>
                    </div>
                    <p className="admin-detail-meta">
                      {row.route.split('?')[0]} · {row.appVersion}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          <p className="feed-sample-note">{text.errTop}: {
            errors.topMessages.map((r) => `${r.key} (${r.count})`).join(' · ')
          }</p>
          <p className="feed-sample-note">{text.errRoutes}: {
            errors.topRoutes.map((r) => `${r.key} (${r.count})`).join(' · ')
          }</p>
          <p className="feed-sample-note">{text.errNote}</p>
        </>
      )}

      <h4 className="home-section-title">{text.secT}</h4>
      <ul className="admin-report-list">
        {(security ?? []).map((line) => (
          <li key={line.key} className="admin-report">
            <div className="admin-report-head">
              <span className="admin-report-type">
                {line.status === 'ok' ? text.secOk
                  : line.status === 'attention' ? text.secAttention
                    : text.secUnknown}
              </span>
              <span className="admin-report-reason">
                {securityLabels[line.key]}
              </span>
              <span className="admin-report-date">
                {line.value === null ? '—' : line.value.toLocaleString(locale)}
              </span>
            </div>
          </li>
        ))}
      </ul>
      <p className="feed-sample-note">{text.secNote}</p>

      <h4 className="home-section-title">{text.auditT}</h4>
      {audit === null ? <p className="feed-sample-note">{text.preparing}</p> : (
        <>
          <p className="feed-sample-note">{fill(text.auditS, {
            n: audit.last7d, t: audit.total, a: audit.admins,
          })}</p>
          <label>
            <select
              value={auditAction}
              onChange={(event) => setAuditAction(event.target.value)}
              aria-label={text.auditT}
            >
              <option value="">{text.auditAll}</option>
              {audit.byAction.map((row) => (
                <option key={row.key} value={row.key}>
                  {row.key} ({row.count})
                </option>
              ))}
            </select>
          </label>
          <input
            type="search"
            value={auditSearch}
            onChange={(event) => setAuditSearch(event.target.value)}
            placeholder={text.auditSearch}
            aria-label={text.auditSearch}
          />
          {shownAudit.length === 0
            ? <p className="feed-sample-note">{text.auditEmpty}</p>
            : (
              <ul className="admin-report-list">
                {shownAudit.map((row) => (
                  <li key={row.id} className="admin-report">
                    <div className="admin-report-head">
                      <span className="admin-report-type">{row.action}</span>
                      <span className="admin-report-reason">
                        {row.targetType} {row.targetId ?? ''}
                      </span>
                      <span className="admin-report-date">
                        {formatDateTime(row.createdAt, locale)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
        </>
      )}

      <h4 className="home-section-title">{text.queueT}</h4>
      {queue === null ? <p className="feed-sample-note">{text.preparing}</p> : (
        <>
          <p className="feed-sample-note">{fill(text.queueS, {
            n: queue.openReports, t: queue.openTargets,
            r: queue.repeatTargets, d: queue.oldestOpenDays ?? 0,
          })}</p>
          {queue.queue.length === 0
            ? <p className="feed-sample-note">{text.queueEmpty}</p>
            : (
              <ul className="admin-report-list">
                {queue.queue.map((row) => (
                  <li key={`${row.targetType}:${row.targetId}`} className="admin-report">
                    <div className="admin-report-head">
                      <span className="admin-report-type">{row.targetType}</span>
                      <span className="admin-report-reason">
                        {fill(text.queueRow, { n: row.reports })}
                        {row.reviewing ? ` · ${text.queueReviewing}` : ''}
                        {' · '}
                        {row.reasons.map((r) => `${r.key} (${r.count})`).join(', ')}
                      </span>
                      <span className="admin-report-date">
                        {formatDateTime(row.oldestAt, locale)}
                      </span>
                    </div>
                    <p className="admin-detail-meta">{row.targetId}</p>
                  </li>
                ))}
              </ul>
            )}
        </>
      )}

      <h4 className="home-section-title">{text.sancT}</h4>
      {sanctions === null ? <p className="feed-sample-note">{text.preparing}</p> : (
        <>
          <p className="feed-sample-note">{fill(text.sancS, {
            n: sanctions.active, m: sanctions.activeMembers,
            p: sanctions.permanent, e: sanctions.expiring7d,
            r: sanctions.repeatMembers,
          })}</p>
          {sanctions.profileReports !== null && (
            <p className="feed-sample-note">{fill(text.sancReports, {
              n: sanctions.profileReports, m: sanctions.reportedMembers ?? 0,
            })}</p>
          )}
          {sanctions.recent.length === 0
            ? <p className="feed-sample-note">{text.sancEmpty}</p>
            : (
              <ul className="admin-report-list">
                {sanctions.recent.map((row) => (
                  <li key={row.id} className="admin-report">
                    <div className="admin-report-head">
                      <span className="admin-report-type">
                        {row.revokedAt ? text.sancRevoked : text.sancActive}
                      </span>
                      <span className="admin-report-reason">
                        {maskSensitive(row.reason)}
                      </span>
                      <span className="admin-report-date">
                        {formatDateTime(row.createdAt, locale)}
                      </span>
                    </div>
                    <p className="admin-detail-meta">
                      {row.userId} · {row.suspendedUntil
                        ? fill(text.sancUntil, {
                          date: formatDateTime(row.suspendedUntil, locale),
                        })
                        : text.sancPermanent}
                    </p>
                  </li>
                ))}
              </ul>
            )}
        </>
      )}

      <h4 className="home-section-title">{text.probeT}</h4>
      {probes && (
        <>
          <p className="feed-sample-note">{fill(text.probeS, {
            n: probes.readable, t: probes.total,
          })}</p>
          <p className="feed-sample-note">{fill(text.probeMaster, {
            n: probes.masterReadable, t: probes.masterTotal,
          })}</p>
          <p className="feed-sample-note">
            {probes.masterLikelyApplied
              ? text.probeMasterYes : text.probeMasterNo}
          </p>
          {probes.unreadable.length > 0 && (
            <p className="feed-sample-note">{fill(text.probeUnreadable, {
              tables: probes.unreadable.join(', '),
            })}</p>
          )}
          <ul className="admin-report-list">
            {data.probes.map((probe) => (
              <li key={probe.id} className="admin-report">
                <div className="admin-report-head">
                  <span className="admin-report-type">
                    {probe.readable ? '✓' : '·'}
                  </span>
                  <span className="admin-report-reason">{probe.table}</span>
                </div>
              </li>
            ))}
          </ul>
          <p className="feed-sample-note">{text.probeNote}</p>
        </>
      )}
    </section>
  );
}
