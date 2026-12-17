import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB107AuditRepeat, summarizeB107BlockCheck,
  summarizeB107ErrorServerTrend, summarizeB107ReportRepeat,
  summarizeB107SanctionRepeat,
} from '../batch/batch107Tools';
import { loadBatch107Data, type Batch107Data } from './batch107Data';

/**
 * Batch unit 107 admin panels, lazy-loaded out of the admin chunk:
 * error server-share trend, block status check, repeat report
 * targets, repeat sanctioned members and repeat audit targets.
 * A section whose table cannot be read shows preparing.
 */
export default function Batch107AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch107Tools;
  const [data, setData] = useState<Batch107Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch107Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const err = useMemo(
    () => summarizeB107ErrorServerTrend(data?.errors ?? null), [data]);
  const block = useMemo(
    () => summarizeB107BlockCheck(data?.blockRows ?? null), [data]);
  const rep = useMemo(
    () => summarizeB107ReportRepeat(data?.reports ?? null), [data]);
  const san = useMemo(
    () => summarizeB107SanctionRepeat(data?.sanctions ?? null), [data]);
  const aud = useMemo(
    () => summarizeB107AuditRepeat(data?.audit ?? null), [data]);

  if (!data) return <p role="status">{copy.ops.loading}</p>;

  const fill = (template: string, values: Record<string, string | number>) => (
    Object.entries(values).reduce(
      (out, [key, value]) => out.replace(`{${key}}`, String(value)), template)
  );
  const ranked = (rows: { id: string; count: number }[]) => rows.map((row) => (
    <p key={row.id} className="feed-sample-note">
      {fill(text.row, { a: row.id, n: row.count })}
    </p>
  ));

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>

      <h4 className="home-section-title">{text.errT}</h4>
      {err === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.errS, {
              n: err.total, v: err.serverTotal, s: err.serverShare,
              a: err.recent.serverShare, b: err.prior.serverShare,
              d: err.delta,
            })}</p>
            <p className="feed-sample-note">{fill(text.errOpen, {
              a: err.recent.total, b: err.recent.server,
              c: err.prior.total, d: err.prior.server, k: err.kinds,
            })}</p>
            <p className="feed-sample-note">{text.errNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.blkT}</h4>
      {block === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.blkS, {
              n: block.total, a: block.blockers, b: block.blocked,
              m: block.mutualPairs, r: block.repeatBlocked,
            })}</p>
            <p className="feed-sample-note">{fill(text.blkOpen, {
              w: block.last14d, s: block.stale90d, x: block.invalid,
            })}</p>
            {ranked(block.ranked)}
            <p className="feed-sample-note">{text.blkNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.repT}</h4>
      {rep === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.repS, {
              n: rep.total, d: rep.distinct, r: rep.repeat,
              t: rep.repeat3, s: rep.repeatShare, m: rep.max,
            })}</p>
            <p className="feed-sample-note">{fill(text.repOpen, {
              a: rep.recentRepeat, b: rep.priorRepeat, o: rep.open,
            })}</p>
            {ranked(rep.ranked)}
            <p className="feed-sample-note">{text.repNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.sanT}</h4>
      {san === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.sanS, {
              n: san.total, d: san.distinct, r: san.repeat,
              t: san.repeat3, s: san.repeatShare, m: san.max,
            })}</p>
            <p className="feed-sample-note">{fill(text.sanOpen, {
              a: san.recentRepeat, b: san.priorRepeat,
              v: san.active, u: san.repeatActive, p: san.permanent,
            })}</p>
            {ranked(san.ranked)}
            <p className="feed-sample-note">{text.sanNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.audT}</h4>
      {aud === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.audS, {
              n: aud.total, d: aud.distinct, r: aud.repeat,
              t: aud.repeat3, s: aud.repeatShare, m: aud.max,
            })}</p>
            <p className="feed-sample-note">{fill(text.audOpen, {
              a: aud.recentRepeat, b: aud.priorRepeat,
              u: aud.admins, c: aud.actions, x: aud.noTarget,
            })}</p>
            {ranked(aud.ranked)}
            <p className="feed-sample-note">{text.audNote}</p>
          </>
        )}
    </section>
  );
}
