import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB108AuditGroupTrend, summarizeB108ErrorRouteTrend,
  summarizeB108OpsAttention, summarizeB108ReportReasonHandling,
  summarizeB108SanctionReasonKinds, summarizeB108StaleBlocks,
} from '../batch/batch108Tools';
import { loadBatch108Data, type Batch108Data } from './batch108Data';

/**
 * Batch unit 108 admin panels, lazy-loaded out of the admin chunk:
 * error route trend, stale blocks, report handling by reason,
 * sanction reason kinds, audit action-group trend and the ops
 * attention summary. A section whose table cannot be read shows
 * preparing, never a fake zero.
 */
export default function Batch108AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch108Tools;
  const [data, setData] = useState<Batch108Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch108Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const route = useMemo(
    () => summarizeB108ErrorRouteTrend(data?.errors ?? null), [data]);
  const stale = useMemo(
    () => summarizeB108StaleBlocks(data?.blockRows ?? null), [data]);
  const handling = useMemo(
    () => summarizeB108ReportReasonHandling(data?.reports ?? null), [data]);
  const kinds = useMemo(
    () => summarizeB108SanctionReasonKinds(data?.sanctions ?? null), [data]);
  const groups = useMemo(
    () => summarizeB108AuditGroupTrend(data?.audit ?? null), [data]);
  const ops = useMemo(() => (data ? summarizeB108OpsAttention({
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
      {route === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.errS, {
              n: route.total, r: route.routes, a: route.recent,
              b: route.prior, u: route.rising, f: route.fresh,
            })}</p>
            {route.ranked.map((row) => (
              <p key={row.route} className="feed-sample-note">
                {fill(text.errRow, {
                  a: row.route, n: row.recent, b: row.prior, d: row.delta,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.errNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.blkT}</h4>
      {stale === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.blkS, {
              n: stale.total, s: stale.stale90, p: stale.staleShare,
              a: stale.bucket90, b: stale.bucket180, c: stale.bucket365,
            })}</p>
            <p className="feed-sample-note">{fill(text.blkOpen, {
              m: stale.staleMutualPairs, r: stale.staleRepeatBlocked,
              o: stale.oldestDays,
            })}</p>
            {stale.ranked.map((row) => (
              <p key={row.id} className="feed-sample-note">
                {fill(text.row, { a: row.id, n: row.count })}
              </p>
            ))}
            <p className="feed-sample-note">{text.blkNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.repT}</h4>
      {handling === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.repS, {
              n: handling.total, k: handling.reasons, o: handling.open,
              h: handling.handled, s: handling.handledShare,
              old: handling.oldOpen,
            })}</p>
            {handling.ranked.map((row) => (
              <p key={row.reason} className="feed-sample-note">
                {fill(text.repRow, {
                  a: row.reason, n: row.total, o: row.open,
                  v: row.reviewing, h: row.handled, s: row.handledShare,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.repNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.sanT}</h4>
      {kinds === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.sanS, {
              n: kinds.total, k: kinds.kinds, a: kinds.active,
              x: kinds.noReason, o: kinds.other, s: kinds.otherShare,
            })}</p>
            {kinds.ranked.map((row) => (
              <p key={row.kind} className="feed-sample-note">
                {fill(text.sanRow, {
                  a: row.kind, n: row.total, v: row.active, s: row.share,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.sanNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.audT}</h4>
      {groups === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.audS, {
              n: groups.total, g: groups.groups, a: groups.recent,
              b: groups.prior, u: groups.admins,
            })}</p>
            {groups.ranked.map((row) => (
              <p key={row.group} className="feed-sample-note">
                {fill(text.audRow, {
                  a: row.group, n: row.recent, b: row.prior, d: row.delta,
                })}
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
              a: ops.attention, k: ops.known, u: ops.unknown,
            })}</p>
            {ops.signals.map((signal) => (
              <p key={signal.key} className="feed-sample-note">
                {fill(text.opsRow, {
                  a: signal.key,
                  n: signal.value === null ? text.unknown : signal.value,
                  s: signal.value !== null && signal.attention
                    ? text.attention : text.ok,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.opsNote}</p>
          </>
        )}
    </section>
  );
}
