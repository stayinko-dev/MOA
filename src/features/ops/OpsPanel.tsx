import { Suspense, lazy, useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import {
  getOpsStatus, listClientErrors,
  type ClientErrorRow, type OpsStatus,
} from './opsApi';
import {
  LAST_SMOKE_KEY, SMOKE_TARGETS, evaluateSmoke, parseLastSmokeCheck,
  summarizeSmoke, type LastSmokeCheck, type SmokeObservation,
} from './smokeChecks';
import {
  formatBytes, readPerformanceSnapshot, type PerformanceSnapshot,
} from './performance';
import { readSearchQualityCounters } from '../explore/searchQuality';
import {
  ACCESSIBILITY_CHECKS, LAST_A11Y_KEY, parseLastAccessibilityCheck,
  type LastAccessibilityCheck,
} from './accessibility';
import { LaunchReadinessPanel } from '../batch/Batch21Panels';
import { CssA11yRecheckPanel } from '../batch/Batch23Panels';
import { OpsAutoCheckPanel } from '../batch/Batch24Panels';

// Batch unit 99: error records, security, audit, content queue,
// sanctions and table probes, split out of the admin chunk.
const Batch99AdminPanels = lazy(
  () => import('../admin/Batch99AdminPanels'));

// Batch unit 100: error/report trends, sanction expiry queue and
// audit CSV export, split out of the admin chunk.
const Batch100AdminPanels = lazy(
  () => import('../admin/Batch100AdminPanels'));

// Batch unit 101: error export, block status, report handling time,
// sanction/audit trends and daily ops, split out of the admin chunk.
const Batch101AdminPanels = lazy(
  () => import('../admin/Batch101AdminPanels'));

// Batch unit 102: error routes, repeat-reported members, reason
// trend, revocations, audit by admin and weekly ops.
const Batch102AdminPanels = lazy(
  () => import('../admin/Batch102AdminPanels'));

// Batch unit 103: errors by version, block trend, report target
// trend, sanction durations, audit actions and monthly ops.
const Batch103AdminPanels = lazy(
  () => import('../admin/Batch103AdminPanels'));

// Batch unit 104: error kinds, reporters, handling status,
// sanctioned members, audit targets and quarterly ops.
const Batch104AdminPanels = lazy(
  () => import('../admin/Batch104AdminPanels'));

// Batch unit 105: error hours, blocked members, weekday spread
// and yearly ops.
const Batch105AdminPanels = lazy(
  () => import('../admin/Batch105AdminPanels'));

// Batch unit 106: error weekdays, mutual blocks, hour spread
// and overall ops.
const Batch106AdminPanels = lazy(
  () => import('../admin/Batch106AdminPanels'));

// Batch unit 107: server-share trend, block check, repeat targets.
const Batch107AdminPanels = lazy(
  () => import('../admin/Batch107AdminPanels'));

// Batch unit 108: route trend, stale blocks, attention summary.
const Batch108AdminPanels = lazy(
  () => import('../admin/Batch108AdminPanels'));

// Batch unit 109: new routes, old open queue, signal trend.
const Batch109AdminPanels = lazy(
  () => import('../admin/Batch109AdminPanels'));

// Batch unit 110: gone/recurring routes, reviewing/dismissed reports,
// revocation trend, audit admin ranking and ops signal change.
const Batch110AdminPanels = lazy(
  () => import('../admin/Batch110AdminPanels'));

// Batch unit 111: concentration panels, resolved reports,
// active sanction members and duration buckets.
const Batch111AdminPanels = lazy(
  () => import('../admin/Batch111AdminPanels'));

// Batch unit 112: dispersion and diversity panels.
const Batch112AdminPanels = lazy(
  () => import('../admin/Batch112AdminPanels'));

// Batch unit 113: balance and balance-trend panels.
const Batch113AdminPanels = lazy(
  () => import('../admin/Batch113AdminPanels'));

// Batch unit 114: launch-gate closing checks.
const Batch114AdminPanels = lazy(
  () => import('../admin/Batch114AdminPanels'));

// Batch unit 115: launch-gate closing checks, round 2.
const Batch115AdminPanels = lazy(
  () => import('../admin/Batch115AdminPanels'));

// Batch unit 116: launch-gate closing checks, round 3.
const Batch116AdminPanels = lazy(
  () => import('../admin/Batch116AdminPanels'));

// Batch unit 117: launch-gate closing checks, round 4.
const Batch117AdminPanels = lazy(
  () => import('../admin/Batch117AdminPanels'));

// Batch unit 118: launch-gate closing checks, round 5.
const Batch118AdminPanels = lazy(
  () => import('../admin/Batch118AdminPanels'));

// Batch unit 119: launch-gate closing checks, round 6.
const Batch119AdminPanels = lazy(
  () => import('../admin/Batch119AdminPanels'));

// Batch unit 120: launch-gate closing checks, round 7.
const Batch120AdminPanels = lazy(
  () => import('../admin/Batch120AdminPanels'));

// Batch unit 121: launch-gate closing checks, round 8.
const Batch121AdminPanels = lazy(
  () => import('../admin/Batch121AdminPanels'));

// Batch unit 122: launch-gate closing checks, round 9.
const Batch122AdminPanels = lazy(
  () => import('../admin/Batch122AdminPanels'));

// Batch unit 123: search/explore/home/community/shorts activity,
// profile, onboarding/invite conversion, report/block/support/admin.
const Batch123AdminPanels = lazy(
  () => import('../admin/Batch123AdminPanels'));

// Batch unit 124: data quality, duplicate/inactive, dormant,
// expired/ended, old posts/comments/notifications/support.
const Batch124AdminPanels = lazy(
  () => import('../admin/Batch124AdminPanels'));

// Batch unit 125: retention/deletion/archive/backup/restore and
// audit/error/report/sanction/message/media/log retention.
const Batch125AdminPanels = lazy(
  () => import('../admin/Batch125AdminPanels'));

// Batch unit 126: capacity/storage/bandwidth/cost/plan/limits/
// quota/rate-limit/cache/CDN/image-optimization/bundle checks.
const Batch126AdminPanels = lazy(
  () => import('../admin/Batch126AdminPanels'));

// Batch unit 127: monitoring/alert-channel/incident-notice/status-page/
// uptime/response-time/error-rate/traffic/concurrency/load/scaling/recovery.
const Batch127AdminPanels = lazy(
  () => import('../admin/Batch127AdminPanels'));

// Batch unit 128: security/permission audit, access log, secret key,
// token, session, password policy, account lock, anomalous login,
// security incident response checks.
const Batch128AdminPanels = lazy(
  () => import('../admin/Batch128AdminPanels'));

// Batch unit 129: post-SQL feature checks.
const Batch129AdminPanels = lazy(
  () => import('../admin/Batch129AdminPanels'));
const Batch130AdminPanels = lazy(
  () => import('../admin/Batch130AdminPanels'));
const Batch131AdminPanels = lazy(
  () => import('../admin/Batch131AdminPanels'));
const Batch132AdminPanels = lazy(
  () => import('../admin/Batch132AdminPanels'));
const Batch133AdminPanels = lazy(
  () => import('../admin/Batch133AdminPanels'));
const Batch134AdminPanels = lazy(
  () => import('../admin/Batch134AdminPanels'));
const Batch135AdminPanels = lazy(
  () => import('../admin/Batch135AdminPanels'));
const Batch136AdminPanels = lazy(
  () => import('../admin/Batch136AdminPanels'));
const Batch137AdminPanels = lazy(
  () => import('../admin/Batch137AdminPanels'));
const Batch138AdminPanels = lazy(
  () => import('../admin/Batch138AdminPanels'));
const Batch139AdminPanels = lazy(
  () => import('../admin/Batch139AdminPanels'));
const Batch140AdminPanels = lazy(
  () => import('../admin/Batch140AdminPanels'));
const Batch141AdminPanels = lazy(
  () => import('../admin/Batch141AdminPanels'));
const Batch142AdminPanels = lazy(
  () => import('../admin/Batch142AdminPanels'));
const Batch143AdminPanels = lazy(
  () => import('../admin/Batch143AdminPanels'));
const Batch144AdminPanels = lazy(
  () => import('../admin/Batch144AdminPanels'));
const Batch145AdminPanels = lazy(
  () => import('../admin/Batch145AdminPanels'));
const Batch146AdminPanels = lazy(
  () => import('../admin/Batch146AdminPanels'));
const Batch147AdminPanels = lazy(
  () => import('../admin/Batch147AdminPanels'));
const Batch148AdminPanels = lazy(
  () => import('../admin/Batch148AdminPanels'));
const Batch149AdminPanels = lazy(
  () => import('../admin/Batch149AdminPanels'));
const Batch150AdminPanels = lazy(
  () => import('../admin/Batch150AdminPanels'));
const Batch151AdminPanels = lazy(
  () => import('../admin/Batch151AdminPanels'));
const Batch152AdminPanels = lazy(
  () => import('../admin/Batch152AdminPanels'));
const Batch153AdminPanels = lazy(
  () => import('../admin/Batch153AdminPanels'));
const Batch154AdminPanels = lazy(
  () => import('../admin/Batch154AdminPanels'));
const Batch155AdminPanels = lazy(
  () => import('../admin/Batch155AdminPanels'));
const Batch156AdminPanels = lazy(
  () => import('../admin/Batch156AdminPanels'));
const Batch157AdminPanels = lazy(
  () => import('../admin/Batch157AdminPanels'));
const Batch158AdminPanels = lazy(
  () => import('../admin/Batch158AdminPanels'));
const Batch159AdminPanels = lazy(
  () => import('../admin/Batch159AdminPanels'));
const Batch160AdminPanels = lazy(
  () => import('../admin/Batch160AdminPanels'));
const Batch163AdminPanels = lazy(
  () => import('../admin/Batch163AdminPanels'));
const Batch164AdminPanels = lazy(
  () => import('../admin/Batch164AdminPanels'));
const Batch165AdminPanels = lazy(
  () => import('../admin/Batch165AdminPanels'));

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
  const [smoke, setSmoke] = useState<LastSmokeCheck | null>(() => {
    try { return parseLastSmokeCheck(window.localStorage.getItem(LAST_SMOKE_KEY)); }
    catch { return null; }
  });
  const [smokeRunning, setSmokeRunning] = useState(false);
  const [a11y, setA11y] = useState<LastAccessibilityCheck | null>(() => {
    try { return parseLastAccessibilityCheck(window.localStorage.getItem(LAST_A11Y_KEY)); }
    catch { return null; }
  });
  const [performanceSnapshot] = useState<PerformanceSnapshot | null>(
    () => readPerformanceSnapshot(),
  );
  const [searchQuality] = useState(() => readSearchQualityCounters());

  const runSmoke = async () => {
    setSmokeRunning(true);
    const observations: SmokeObservation[] = await Promise.all(
      SMOKE_TARGETS.map(async (target) => {
        const started = performance.now();
        try {
          const response = await fetch(`${import.meta.env.BASE_URL}${target.path}`, {
            cache: 'no-store',
          });
          return {
            id: target.id, status: response.status, body: await response.text(),
            durationMs: Math.round(performance.now() - started),
          };
        } catch {
          return {
            id: target.id, status: null, body: '',
            durationMs: Math.round(performance.now() - started),
          };
        }
      }),
    );
    const summary = summarizeSmoke(evaluateSmoke(observations));
    const record: LastSmokeCheck = {
      at: new Date().toISOString(),
      passed: summary.passed,
      total: summary.total,
      failed: summary.failed,
    };
    try { window.localStorage.setItem(LAST_SMOKE_KEY, JSON.stringify(record)); }
    catch { /* private mode: result still shows for this visit */ }
    setSmoke(record);
    setSmokeRunning(false);
  };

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

      <OpsAutoCheckPanel
        status={status}
        smoke={smoke}
        accessibilityDone={a11y?.checks.length ?? 0}
        accessibilityTotal={ACCESSIBILITY_CHECKS.length}
        performanceMeasured={performanceSnapshot !== null}
      />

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

      <h4 className="home-section-title">{copy.ops.smokeTitle}</h4>
      <p className="feed-sample-note">{copy.ops.smokeBody}</p>
      <p className="feed-sample-note" role="status">
        {smoke === null
          ? copy.ops.smokeNever
          : copy.ops.smokeLast
            .replace('{date}', formatDateTime(smoke.at, locale))
            .replace('{passed}', String(smoke.passed))
            .replace('{total}', String(smoke.total))
            + (smoke.failed.length > 0
              ? ` ${copy.ops.smokeFailed.replace('{pages}', smoke.failed.join(', '))}`
              : '')}
      </p>
      <button
        type="button"
        className="seed-card-button"
        onClick={() => { void runSmoke(); }}
        disabled={smokeRunning}
      >
        {smokeRunning ? copy.ops.smokeRunning : copy.ops.smokeRun}
      </button>

      <h4 className="home-section-title">{copy.accessibility.title}</h4>
      <p className="feed-sample-note">{copy.accessibility.body}</p>
      <ul className="admin-report-list">
        {ACCESSIBILITY_CHECKS.map((id) => (
          <li key={id} className="admin-report">
            <div className="admin-report-head">
              <span className="admin-report-type">
                {a11y?.checks.includes(id) ? '✓' : '·'}
              </span>
              <span className="admin-report-reason">
                {copy.accessibility.checks[id]}
              </span>
            </div>
          </li>
        ))}
      </ul>
      <p className="feed-sample-note" role="status">
        {a11y === null
          ? copy.accessibility.never
          : copy.accessibility.last
            .replace('{date}', formatDateTime(a11y.at, locale))
            .replace('{count}', String(a11y.checks.length))
            .replace('{total}', String(ACCESSIBILITY_CHECKS.length))}
      </p>
      <button
        type="button"
        className="seed-card-button"
        onClick={() => {
          const record: LastAccessibilityCheck = {
            at: new Date().toISOString(),
            checks: [...ACCESSIBILITY_CHECKS],
          };
          try { window.localStorage.setItem(LAST_A11Y_KEY, JSON.stringify(record)); }
          catch { /* private mode: result still shows for this visit */ }
          setA11y(record);
        }}
      >
        {copy.accessibility.markDone}
      </button>

      <h4 className="home-section-title">{copy.performance.title}</h4>
      <p className="feed-sample-note">{copy.performance.body}</p>
      {performanceSnapshot === null ? (
        <p className="feed-sample-note">{copy.performance.never}</p>
      ) : (
        <>
          <p className="feed-sample-note" role="status">
            {copy.performance.lastMeasured.replace(
              '{date}', formatDateTime(performanceSnapshot.at, locale),
            )}
            {performanceSnapshot.saveData ? ` · ${copy.performance.saveData}` : ''}
          </p>
          <div className="admin-stats seed-stats">
            {[
              { label: copy.performance.ttfb, value: performanceSnapshot.ttfbMs },
              { label: copy.performance.domReady, value: performanceSnapshot.domReadyMs },
              { label: copy.performance.load, value: performanceSnapshot.loadMs },
            ].map((metric) => (
              <div key={metric.label} className="admin-stat">
                <strong>
                  {metric.value === null ? copy.performance.unknown : `${metric.value} ms`}
                </strong>
                <span>{metric.label}</span>
              </div>
            ))}
            <div className="admin-stat">
              <strong>{performanceSnapshot.resourceCount.toLocaleString(locale)}</strong>
              <span>{copy.performance.resources}</span>
            </div>
            <div className="admin-stat">
              <strong>{formatBytes(performanceSnapshot.transferBytes)}</strong>
              <span>{copy.performance.transfer}</span>
            </div>
            <div className="admin-stat">
              <strong>{performanceSnapshot.effectiveType ?? copy.performance.unknown}</strong>
              <span>{copy.performance.connection}</span>
            </div>
          </div>
        </>
      )}

      <h4 className="home-section-title">{copy.ops.searchQualityTitle}</h4>
      <p className="feed-sample-note">{copy.ops.searchQualityBody}</p>
      <div className="admin-stats seed-stats">
        {[
          { label: copy.ops.searchQualitySearches, value: searchQuality.searches },
          { label: copy.ops.searchQualityZero, value: searchQuality.zeroResults },
          { label: copy.ops.searchQualityClicks, value: searchQuality.recommendationClicks },
        ].map((metric) => (
          <div key={metric.label} className="admin-stat">
            <strong>{metric.value.toLocaleString(locale)}</strong>
            <span>{metric.label}</span>
          </div>
        ))}
      </div>

      <Suspense fallback={null}>
        <Batch99AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch100AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch101AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch102AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch103AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch104AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch105AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch106AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch107AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch108AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch109AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch110AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch111AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch112AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch113AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch114AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch115AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch116AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch117AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch118AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch119AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch120AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch121AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch122AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch123AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch124AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch125AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch126AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch127AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch128AdminPanels />
      </Suspense>

      <Suspense fallback={null}>
        <Batch129AdminPanels />
        <Batch130AdminPanels />
        <Batch131AdminPanels />
        <Batch132AdminPanels />
        <Batch133AdminPanels />
        <Batch134AdminPanels />
        <Batch135AdminPanels />
        <Batch136AdminPanels />
        <Batch137AdminPanels />
        <Batch138AdminPanels />
        <Batch139AdminPanels />
        <Batch140AdminPanels />
        <Batch141AdminPanels />
        <Batch142AdminPanels />
        <Batch143AdminPanels />
        <Batch144AdminPanels />
        <Batch145AdminPanels />
        <Batch146AdminPanels />
        <Batch147AdminPanels />
        <Batch148AdminPanels />
        <Batch149AdminPanels />
        <Batch150AdminPanels />
        <Batch151AdminPanels />
        <Batch152AdminPanels />
        <Batch153AdminPanels />
        <Batch154AdminPanels />
        <Batch155AdminPanels />
        <Batch156AdminPanels />
        <Batch157AdminPanels />
        <Batch158AdminPanels />
        <Batch159AdminPanels />
        <Batch160AdminPanels />
        <Batch163AdminPanels />
        <Batch164AdminPanels />
        <Batch165AdminPanels />
      </Suspense>

      <LaunchReadinessPanel />
      <CssA11yRecheckPanel />
    </section>
  );
}
