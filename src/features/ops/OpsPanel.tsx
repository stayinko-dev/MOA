import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import {
  getOpsStatus, listClientErrors,
  type ClientErrorRow, type OpsStatus,
} from './opsApi';

/**
 * Admin operations checklist: deploy version, migration probes, seed
 * count, open reports and client/server error counts, plus the latest
 * scrubbed client errors. Anything whose migration is not applied
 * reads "preparing" instead of a fake zero.
 */
export function OpsPanel() {
  const { copy, locale } = useLocale();
  const [status, setStatus] = useState<OpsStatus | null>(null);
  const [errors, setErrors] = useState<ClientErrorRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getOpsStatus()
      .then((next) => { if (!cancelled) setStatus(next); })
      .catch(() => { if (!cancelled) setFailed(true); });
    listClientErrors()
      .then((rows) => { if (!cancelled) setErrors(rows); })
      .catch(() => { if (!cancelled) setErrors(null); });
    return () => { cancelled = true; };
  }, []);

  const value = (count: number | null | undefined): string => (
    count === null || count === undefined
      ? copy.ops.preparing
      : count.toLocaleString(locale)
  );

  if (failed) return <p className="feed-compose-error" role="alert">{copy.ops.loadError}</p>;
  if (!status) return <p role="status">{copy.ops.loading}</p>;

  const checks: { label: string; value: string; ok: boolean }[] = [
    { label: copy.ops.version, value: status.appVersion, ok: true },
    { label: copy.ops.seedCount, value: value(status.seedTotal), ok: status.seedTotal !== null },
    { label: copy.ops.openReports, value: value(status.openReports), ok: status.openReports === 0 },
    { label: copy.ops.errors24h, value: value(status.clientErrors24h), ok: status.clientErrors24h === 0 },
    { label: copy.ops.errorsTotal, value: value(status.clientErrorsTotal), ok: status.clientErrorsTotal !== null },
    { label: copy.ops.serverErrors, value: value(status.serverErrors), ok: status.serverErrors !== null },
  ];

  return (
    <section className="seed-panel" aria-label={copy.ops.title}>
      <h3 className="home-section-title">{copy.ops.title}</h3>
      <p className="feed-sample-note">{copy.ops.body}</p>

      <div className="admin-stats seed-stats">
        {checks.map((check) => (
          <div key={check.label} className="admin-stat">
            <strong>{check.ok ? '✓ ' : ''}{check.value}</strong>
            <span>{check.label}</span>
          </div>
        ))}
      </div>

      <h4 className="home-section-title">{copy.ops.migrations}</h4>
      <ul className="admin-report-list">
        {status.migrations.map((migration) => (
          <li key={migration.id} className="admin-report">
            <div className="admin-report-head">
              <span className="admin-report-type">
                {migration.applied ? copy.ops.applied : copy.ops.pending}
              </span>
              <span className="admin-report-reason">{migration.id}</span>
            </div>
          </li>
        ))}
      </ul>
      <p className="feed-sample-note">{copy.ops.migrationNote}</p>

      <h4 className="home-section-title">{copy.ops.recentErrors}</h4>
      {errors === null && <p className="feed-sample-note">{copy.ops.errorsPreparing}</p>}
      {errors !== null && errors.length === 0 && (
        <p className="feed-sample-note">{copy.ops.errorsEmpty}</p>
      )}
      {errors !== null && errors.length > 0 && (
        <ul className="admin-report-list">
          {errors.map((row) => (
            <li key={row.id} className="admin-report">
              <div className="admin-report-head">
                <span className="admin-report-type">{row.kind}</span>
                <span className="admin-report-reason">{row.message}</span>
                <span className="admin-report-date">
                  {formatDateTime(row.createdAt, locale)}
                </span>
              </div>
              <p className="admin-detail-meta">
                {row.route} · {copy.ops.version} {row.appVersion}
              </p>
            </li>
          ))}
        </ul>
      )}
      <p className="feed-sample-note">{copy.ops.backupNote}</p>
    </section>
  );
}
