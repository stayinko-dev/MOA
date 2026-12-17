import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  buildB101ErrorCsv, summarizeB101AuditTrend, summarizeB101Blocks,
  summarizeB101DailyOps, summarizeB101ErrorExport,
  summarizeB101ReportHandling, summarizeB101SanctionTrend,
} from '../batch/batch101Tools';
import { loadBatch101Data, type Batch101Data } from './batch101Data';

/**
 * Batch unit 101 admin panels, lazy-loaded out of the admin chunk:
 * error export, security block status, report handling time,
 * sanction history trend, audit log trend and a daily ops summary.
 * A section whose table cannot be read shows preparing, never a
 * fake zero. Exported error text is masked again before download.
 */
export default function Batch101AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch101Tools;
  const [data, setData] = useState<Batch101Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch101Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const errorExport = useMemo(
    () => summarizeB101ErrorExport(data?.errors ?? null), [data]);
  const blocks = useMemo(
    () => summarizeB101Blocks(data?.blockRows ?? null), [data]);
  const handling = useMemo(
    () => summarizeB101ReportHandling(
      data?.reports ?? null, data?.audit ?? null), [data]);
  const sanctionTrend = useMemo(
    () => summarizeB101SanctionTrend(data?.sanctions ?? null), [data]);
  const auditTrend = useMemo(
    () => summarizeB101AuditTrend(data?.audit ?? null), [data]);
  const daily = useMemo(() => (data ? summarizeB101DailyOps({
    errors: data.errors, reports: data.reports,
    sanctions: data.sanctions, audit: data.audit,
    blocks: data.blockRows,
  }) : null), [data]);

  if (!data) return <p role="status">{copy.ops.loading}</p>;

  const fill = (template: string, values: Record<string, string | number>) => (
    Object.entries(values).reduce(
      (out, [key, value]) => out.replace(`{${key}}`, String(value)), template)
  );
  const direction = (value: string) => (
    value === 'up' ? text.dirUp
      : value === 'down' ? text.dirDown
        : value === 'new' ? text.dirNew : text.dirFlat);
  const hours = (value: number | null) => (value === null
    ? text.noData : `${Math.round(value * 10) / 10}${text.hourSuffix}`);
  const dailyLine = (buckets: { daysAgo: number; count: number }[]) => buckets
    .map((day) => `${day.daysAgo}${text.daySuffix}:${day.count}`).join(' · ');
  const dayPair = (
    pair: { today: number; yesterday: number } | null,
  ) => (pair === null ? text.preparingShort
    : fill(text.dailyPair, { n: pair.today, p: pair.yesterday }));

  const downloadErrorCsv = () => {
    if (!data.errors) return;
    const blob = new Blob(
      [`\uFEFF${buildB101ErrorCsv(data.errors)}`],
      { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'moa-admin-client-errors.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>

      <h4 className="home-section-title">{text.expT}</h4>
      {errorExport === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.expS, {
              n: errorExport.total, w: errorExport.last7d,
              k: errorExport.kinds, r: errorExport.routes,
              v: errorExport.versions,
            })}</p>
            {errorExport.byVersion.length > 0 && (
              <p className="feed-sample-note">{text.expVersions}: {
                errorExport.byVersion
                  .map((row) => `${row.key} ${row.count}`).join(' · ')
              }</p>
            )}
            <button
              type="button"
              className="feed-chip"
              onClick={downloadErrorCsv}
              disabled={errorExport.total === 0}
            >
              {text.expDownload}
            </button>
            <p className="feed-sample-note">{text.expNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.blkT}</h4>
      {blocks === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.blkS, {
              n: blocks.total, a: blocks.blockers, b: blocks.blocked,
              m: blocks.mutualPairs, w: blocks.last7d,
              t: blocks.last30d, r: blocks.repeatBlocked,
              x: blocks.mostBlockedCount,
            })}</p>
            <p className="feed-sample-note">{text.blkNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.hndT}</h4>
      {handling === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.hndS, {
              c: handling.closed, m: handling.measured,
              u: handling.unmeasured,
              med: hours(handling.medianHours),
              p90: hours(handling.p90Hours),
              avg: hours(handling.averageHours),
              w: handling.within24h,
              s: handling.within24hShare ?? text.noData,
            })}</p>
            <p className="feed-sample-note">{fill(text.hndOpen, {
              o: handling.openNow, d: handling.openOver24h,
              w: handling.openOver7d,
              old: hours(handling.oldestOpenHours),
            })}</p>
            <p className="feed-sample-note">{text.hndNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.sanT}</h4>
      {sanctionTrend === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.sanS, {
              n: sanctionTrend.last28, p: sanctionTrend.prior28,
              d: direction(sanctionTrend.direction),
              m: sanctionTrend.members28, r: sanctionTrend.revoked28,
            })}</p>
            <p className="feed-sample-note">{fill(text.sanMix, {
              s: sanctionTrend.short7d, m: sanctionTrend.medium30d,
              l: sanctionTrend.longOver30d, p: sanctionTrend.permanent28,
            })}</p>
            <p className="feed-sample-note">{dailyLine(sanctionTrend.daily)}</p>
            <p className="feed-sample-note">{text.sanNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.audT}</h4>
      {auditTrend === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.audS, {
              n: auditTrend.last14, p: auditTrend.prior14,
              d: direction(auditTrend.direction),
              a: auditTrend.admins14, r: auditTrend.reportActions14,
              m: auditTrend.memberActions14, c: auditTrend.contentActions14,
            })}</p>
            <p className="feed-sample-note">{dailyLine(auditTrend.daily)}</p>
            {auditTrend.byPrefix.length > 0 && (
              <p className="feed-sample-note">{text.audKinds}: {
                auditTrend.byPrefix
                  .map((row) => `${row.key} ${row.count}`).join(' · ')
              }</p>
            )}
            <p className="feed-sample-note">{text.audNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.dayT}</h4>
      {daily === null || daily.readableSources === 0
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.dayS, {
              e: dayPair(daily.errors), r: dayPair(daily.reports),
              s: dayPair(daily.sanctions), a: dayPair(daily.audit),
              b: dayPair(daily.blocks),
            })}</p>
            <p className="feed-sample-note">{fill(text.dayOpen, {
              o: daily.openReports ?? text.preparingShort,
              s: daily.activeSanctions ?? text.preparingShort,
              a: daily.attention,
            })}</p>
            <p className="feed-sample-note">{text.dayNote}</p>
          </>
        )}
    </section>
  );
}
