import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB103AuditActions, summarizeB103BlockTrend,
  summarizeB103ErrorVersions, summarizeB103MonthlyOps,
  summarizeB103SanctionDurations, summarizeB103TargetTrend,
} from '../batch/batch103Tools';
import { loadBatch101Data, type Batch101Data } from './batch101Data';

/**
 * Batch unit 103 admin panels, lazy-loaded out of the admin chunk:
 * errors by app version, block trend, report target-type trend,
 * sanction duration distribution, audit action ranking and a
 * monthly ops summary. A section whose table cannot be read shows
 * preparing, never a fake zero.
 */
export default function Batch103AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch103Tools;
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

  const versions = useMemo(
    () => summarizeB103ErrorVersions(data?.errors ?? null), [data]);
  const blocks = useMemo(
    () => summarizeB103BlockTrend(data?.blockRows ?? null), [data]);
  const targets = useMemo(
    () => summarizeB103TargetTrend(data?.reports ?? null), [data]);
  const durations = useMemo(
    () => summarizeB103SanctionDurations(data?.sanctions ?? null), [data]);
  const actions = useMemo(
    () => summarizeB103AuditActions(data?.audit ?? null), [data]);
  const monthly = useMemo(() => (data ? summarizeB103MonthlyOps({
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
  const monthPair = (
    pair: { thisMonth: number; priorMonth: number } | null,
  ) => (pair === null ? text.preparingShort
    : fill(text.monthlyPair, { n: pair.thisMonth, p: pair.priorMonth }));
  const bucketLabel = (id: string) => (
    id === 'd1' ? text.durD1
      : id === 'd7' ? text.durD7
        : id === 'd30' ? text.durD30
          : id === 'd90' ? text.durD90 : text.durOver);

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>

      <h4 className="home-section-title">{text.verT}</h4>
      {versions === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.verS, {
              n: versions.total, v: versions.versions,
              u: versions.unknown, w: versions.last7d,
              s: versions.topShare,
            })}</p>
            {versions.ranked.map((row) => (
              <p key={row.version || 'unknown'} className="feed-sample-note">
                {fill(text.verRow, {
                  version: row.version || text.unknownVersion,
                  n: row.total, s: row.share,
                  w: row.last7d, p: row.prior7d,
                  d: direction(row.direction), k: row.kinds,
                  v: row.server, r: row.routes,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.verNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.blkT}</h4>
      {blocks === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.blkS, {
              n: blocks.last14, p: blocks.prior14,
              d: direction(blocks.direction),
              a: blocks.blockers14d, b: blocks.blocked14d,
            })}</p>
            <p className="feed-sample-note">{fill(text.blkOpen, {
              t: blocks.total, m: blocks.mutualPairs,
              r: blocks.repeatBlocked3,
            })}</p>
            <p className="feed-sample-note">{text.blkNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.tgtT}</h4>
      {targets === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.tgtS, {
              n: targets.last14, p: targets.prior14,
              d: direction(targets.direction), k: targets.kinds,
              u: targets.rising,
            })}</p>
            {targets.rows.map((row) => (
              <p key={row.targetType} className="feed-sample-note">
                {fill(text.tgtRow, {
                  type: row.targetType, n: row.last14, p: row.prior14,
                  d: direction(row.direction), s: row.share14d,
                  o: row.open, t: row.targets,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.tgtNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.durT}</h4>
      {durations === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.durS, {
              n: durations.total, f: durations.finite,
              p: durations.permanent,
              m: durations.medianDays ?? text.noData,
              l: durations.longestDays ?? text.noData,
            })}</p>
            {durations.rows.map((row) => (
              <p key={row.id} className="feed-sample-note">
                {fill(text.durRow, {
                  bucket: bucketLabel(row.id), n: row.count, s: row.share,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{fill(text.durOpen, {
              a: durations.active, p: durations.activePermanent,
              i: durations.invalid,
            })}</p>
            <p className="feed-sample-note">{text.durNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.actT}</h4>
      {actions === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.actS, {
              n: actions.total, k: actions.actions,
              w: actions.last14, s: actions.topShare,
              u: actions.rising,
            })}</p>
            {actions.ranked.map((row) => (
              <p key={row.action} className="feed-sample-note">
                {fill(text.actRow, {
                  action: row.action, n: row.total, s: row.share,
                  w: row.last14, p: row.prior14,
                  d: direction(row.direction), a: row.admins,
                  t: row.targetKinds,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.actNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.moT}</h4>
      {monthly === null || monthly.readableSources === 0
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.moS, {
              e: monthPair(monthly.errors), r: monthPair(monthly.reports),
              s: monthPair(monthly.sanctions), a: monthPair(monthly.audit),
              b: monthPair(monthly.blocks),
            })}</p>
            <p className="feed-sample-note">{fill(text.moOpen, {
              o: monthly.openReports ?? text.preparingShort,
              s: monthly.activeSanctions ?? text.preparingShort,
              v: monthly.revokedThisMonth ?? text.preparingShort,
              a: monthly.attention,
            })}</p>
            <p className="feed-sample-note">{text.moNote}</p>
          </>
        )}
    </section>
  );
}
