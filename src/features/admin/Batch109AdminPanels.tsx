import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB109AuditNoTarget, summarizeB109BlockAgeSpread,
  summarizeB109NewErrorRoutes, summarizeB109OldOpenQueue,
  summarizeB109OpsSignalTrend, summarizeB109SanctionExpiryTrend,
} from '../batch/batch109Tools';
import { loadBatch109Data, type Batch109Data } from './batch109Data';

/**
 * Batch unit 109 admin panels, lazy-loaded out of the admin chunk:
 * new error routes, block age spread, old open report queue,
 * sanction expiry trend, audit rows without a target and the ops
 * signal trend. A section whose table cannot be read shows
 * preparing, never a fake zero.
 */
export default function Batch109AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch109Tools;
  const [data, setData] = useState<Batch109Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch109Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const fresh = useMemo(
    () => summarizeB109NewErrorRoutes(data?.errors ?? null), [data]);
  const age = useMemo(
    () => summarizeB109BlockAgeSpread(data?.blockRows ?? null), [data]);
  const queue = useMemo(
    () => summarizeB109OldOpenQueue(data?.reports ?? null), [data]);
  const expiry = useMemo(
    () => summarizeB109SanctionExpiryTrend(data?.sanctions ?? null), [data]);
  const noTarget = useMemo(
    () => summarizeB109AuditNoTarget(data?.audit ?? null), [data]);
  const ops = useMemo(() => (data ? summarizeB109OpsSignalTrend({
    errors: data.errors, reports: data.reports,
    sanctions: data.sanctions, audit: data.audit,
    blocks: data.blockRows,
  }) : null), [data]);

  if (!data) return <p role="status">{copy.ops.loading}</p>;

  const fill = (template: string, values: Record<string, string | number>) => (
    Object.entries(values).reduce(
      (out, [key, value]) => out.replace(`{${key}}`, String(value)), template)
  );

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>

      <h4 className="home-section-title">{text.errT}</h4>
      {fresh === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.errS, {
              n: fresh.total, r: fresh.routes, f: fresh.freshRoutes,
              e: fresh.freshErrors, s: fresh.freshShare, v: fresh.freshServer,
            })}</p>
            {fresh.ranked.map((row) => (
              <p key={row.route} className="feed-sample-note">
                {fill(text.errRow, {
                  a: row.route, n: row.recent, v: row.server, d: row.firstDays,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.errNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.blkT}</h4>
      {age === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.blkS, {
              n: age.total, a: age.week, b: age.month, c: age.quarter,
              d: age.half, e: age.year, f: age.older,
            })}</p>
            <p className="feed-sample-note">{fill(text.blkOpen, {
              s: age.recentShare, m: age.medianDays, o: age.oldestDays,
            })}</p>
            <p className="feed-sample-note">{text.blkNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.repT}</h4>
      {queue === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.repS, {
              n: queue.total, o: queue.open, q: queue.old,
              s: queue.oldShare, old: queue.oldestDays,
            })}</p>
            <p className="feed-sample-note">{fill(text.repOpen, {
              a: queue.bucket7, b: queue.bucket14, c: queue.bucket30,
              v: queue.reviewing,
            })}</p>
            {queue.ranked.map((row) => (
              <p key={`${row.id}-${row.days}`} className="feed-sample-note">
                {fill(text.repRow, {
                  a: row.id, k: row.kind, r: row.reason, d: row.days,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.repNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.sanT}</h4>
      {expiry === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.sanS, {
              n: expiry.total, a: expiry.active, p: expiry.permanent,
              x: expiry.next24h, y: expiry.next7d, z: expiry.next30d,
            })}</p>
            <p className="feed-sample-note">{fill(text.sanOpen, {
              a: expiry.expired7d, b: expiry.expired30d, c: expiry.expiredOpen,
            })}</p>
            <p className="feed-sample-note">{text.sanNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.audT}</h4>
      {noTarget === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.audS, {
              n: noTarget.total, x: noTarget.noTarget, s: noTarget.share,
              a: noTarget.recent, b: noTarget.prior, u: noTarget.admins,
            })}</p>
            {noTarget.ranked.map((row) => (
              <p key={row.group} className="feed-sample-note">
                {fill(text.row, { a: row.group, n: row.count })}
              </p>
            ))}
            <p className="feed-sample-note">{text.audNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.opsT}</h4>
      {ops === null || ops.known === 0
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.opsS, {
              r: ops.rising, k: ops.known, u: ops.unknown,
            })}</p>
            {ops.signals.map((signal) => (
              <p key={signal.key} className="feed-sample-note">
                {fill(text.opsRow, {
                  a: signal.key,
                  n: signal.recent === null ? text.unknown : signal.recent,
                  b: signal.prior === null ? text.unknown : signal.prior,
                  s: signal.recent === null ? text.unknown
                    : signal.rising ? text.rising : text.ok,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.opsNote}</p>
          </>
        )}
    </section>
  );
}
