import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB110AuditAdminRankingTrend, summarizeB110BlockMedianTrend,
  summarizeB110DismissedReports, summarizeB110GoneErrorRoutes,
  summarizeB110NewBlocks, summarizeB110OpsSignalChange,
  summarizeB110OpsSignalRanking, summarizeB110RecurringErrorRoutes,
  summarizeB110ReviewingReports, summarizeB110SanctionRevocationTrend,
} from '../batch/batch110Tools';
import { loadBatch110Data, type Batch110Data } from './batch110Data';

/**
 * Batch unit 110 admin panels, lazy-loaded out of the admin chunk:
 * gone/recurring error routes, block median trend, new blocks,
 * reviewing/dismissed reports, sanction revocation trend, audit
 * admin ranking trend and ops signal ranking/change. A section
 * whose table cannot be read shows preparing, never a fake zero.
 */
export default function Batch110AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch110Tools;
  const [data, setData] = useState<Batch110Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch110Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const gone = useMemo(
    () => summarizeB110GoneErrorRoutes(data?.errors ?? null), [data]);
  const blockMedian = useMemo(
    () => summarizeB110BlockMedianTrend(data?.blockRows ?? null), [data]);
  const reviewing = useMemo(
    () => summarizeB110ReviewingReports(data?.reports ?? null), [data]);
  const opsInput = useMemo(() => (data ? {
    errors: data.errors, reports: data.reports,
    sanctions: data.sanctions, audit: data.audit,
    blocks: data.blockRows,
  } : null), [data]);
  const ranking = useMemo(
    () => (opsInput ? summarizeB110OpsSignalRanking(opsInput) : null),
    [opsInput]);
  const recurring = useMemo(
    () => summarizeB110RecurringErrorRoutes(data?.errors ?? null), [data]);
  const newBlocks = useMemo(
    () => summarizeB110NewBlocks(data?.blockRows ?? null), [data]);
  const dismissed = useMemo(
    () => summarizeB110DismissedReports(data?.reports ?? null), [data]);
  const revoked = useMemo(
    () => summarizeB110SanctionRevocationTrend(data?.sanctions ?? null),
    [data]);
  const auditAdmins = useMemo(
    () => summarizeB110AuditAdminRankingTrend(data?.audit ?? null), [data]);
  const change = useMemo(
    () => (opsInput ? summarizeB110OpsSignalChange(opsInput) : null),
    [opsInput]);

  if (!data) return <p role="status">{copy.ops.loading}</p>;

  const fill = (template: string, values: Record<string, string | number>) => (
    Object.entries(values).reduce(
      (out, [key, value]) => out.replace(`{${key}}`, String(value)), template)
  );
  const preparing = <p className="feed-sample-note">{text.preparing}</p>;

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>

      <h4 className="home-section-title">{text.goneT}</h4>
      {gone === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.goneS, {
            n: gone.total, r: gone.routes, g: gone.goneRoutes,
            p: gone.gonePrior, s: gone.goneShare,
          })}</p>
          {gone.ranked.map((row) => (
            <p key={row.route} className="feed-sample-note">
              {fill(text.goneRow, {
                a: row.route, n: row.prior, d: row.lastDays,
              })}
            </p>
          ))}
          <p className="feed-sample-note">{text.goneNote}</p>
        </>
      )}

      <h4 className="home-section-title">{text.medT}</h4>
      {blockMedian === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.medS, {
            n: blockMedian.total, r: blockMedian.recent,
            o: blockMedian.older, m: blockMedian.medianDays,
            a: blockMedian.recentMedianDays, b: blockMedian.olderMedianDays,
            s: blockMedian.recentShare,
          })}</p>
          <p className="feed-sample-note">{text.blkNote}</p>
        </>
      )}

      <h4 className="home-section-title">{text.revT}</h4>
      {reviewing === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.revS, {
            n: reviewing.total, v: reviewing.reviewing,
            s: reviewing.reviewingShare, w: reviewing.week,
            a: reviewing.old7, b: reviewing.old30,
            m: reviewing.medianDays, o: reviewing.oldestDays,
          })}</p>
          {reviewing.ranked.map((row) => (
            <p key={row.key} className="feed-sample-note">
              {fill(text.row, { a: row.key, n: row.count })}
            </p>
          ))}
          <p className="feed-sample-note">{text.revNote}</p>
        </>
      )}

      <h4 className="home-section-title">{text.rankT}</h4>
      {ranking === null || ranking.known === 0 ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.rankS, {
            t: ranking.topKey ?? text.unknown,
            n: ranking.topRecent ?? text.unknown,
            s: ranking.totalRecent, k: ranking.known, u: ranking.unknown,
          })}</p>
          {ranking.signals.map((signal) => (
            <p key={signal.key} className="feed-sample-note">
              {fill(text.opsRow, {
                a: signal.key,
                n: signal.recent === null ? text.unknown : signal.recent,
                b: signal.prior === null ? text.unknown : signal.prior,
              })}
            </p>
          ))}
          <p className="feed-sample-note">{text.opsNote}</p>
        </>
      )}

      <h4 className="home-section-title">{text.recT}</h4>
      {recurring === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.recS, {
            n: recurring.total, r: recurring.routes,
            c: recurring.recurringRoutes, e: recurring.recurringRecent,
            s: recurring.recurringShare, v: recurring.recurringServer,
          })}</p>
          {recurring.ranked.map((row) => (
            <p key={row.route} className="feed-sample-note">
              {fill(text.recRow, {
                a: row.route, n: row.recent, b: row.prior, v: row.server,
              })}
            </p>
          ))}
          <p className="feed-sample-note">{text.recNote}</p>
        </>
      )}

      <h4 className="home-section-title">{text.newBlkT}</h4>
      {newBlocks === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.newBlkS, {
            n: newBlocks.total, a: newBlocks.new7, b: newBlocks.new14,
            c: newBlocks.new30, p: newBlocks.prior14,
            x: newBlocks.blockers, y: newBlocks.blocked,
            m: newBlocks.mutualNew,
          })}</p>
          {newBlocks.ranked.map((row) => (
            <p key={`${row.id}-${row.days}`} className="feed-sample-note">
              {fill(text.newBlkRow, { a: row.id, d: row.days })}
            </p>
          ))}
          <p className="feed-sample-note">{text.blkNote}</p>
        </>
      )}

      <h4 className="home-section-title">{text.disT}</h4>
      {dismissed === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.disS, {
            n: dismissed.total, d: dismissed.dismissed,
            c: dismissed.closed, s: dismissed.dismissedShare,
            a: dismissed.recent, b: dismissed.prior,
          })}</p>
          {dismissed.ranked.map((row) => (
            <p key={row.key} className="feed-sample-note">
              {fill(text.row, { a: row.key, n: row.count })}
            </p>
          ))}
          <p className="feed-sample-note">{text.disNote}</p>
        </>
      )}

      <h4 className="home-section-title">{text.sanT}</h4>
      {revoked === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.sanS, {
            n: revoked.total, r: revoked.revoked, s: revoked.revokedShare,
            a: revoked.recent, b: revoked.prior,
            m: revoked.medianDays, u: revoked.members,
          })}</p>
          <p className="feed-sample-note">{text.sanNote}</p>
        </>
      )}

      <h4 className="home-section-title">{text.audT}</h4>
      {auditAdmins === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.audS, {
            n: auditAdmins.total, u: auditAdmins.admins,
            a: auditAdmins.activeAdmins, r: auditAdmins.risingAdmins,
            t: auditAdmins.topRecent,
          })}</p>
          {auditAdmins.ranked.map((row) => (
            <p key={row.id} className="feed-sample-note">
              {fill(text.audRow, {
                a: row.id, n: row.recent, b: row.prior, t: row.total,
              })}
            </p>
          ))}
          <p className="feed-sample-note">{text.audNote}</p>
        </>
      )}

      <h4 className="home-section-title">{text.chgT}</h4>
      {change === null || change.known === 0 ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.chgS, {
            r: change.rising, f: change.falling, l: change.flat,
            k: change.known, u: change.unknown, d: change.netDelta,
          })}</p>
          <p className="feed-sample-note">{fill(text.chgOpen, {
            a: change.biggestRiseKey ?? text.unknown,
            x: change.biggestRise ?? text.unknown,
            b: change.biggestFallKey ?? text.unknown,
            y: change.biggestFall ?? text.unknown,
          })}</p>
          <p className="feed-sample-note">{text.opsNote}</p>
        </>
      )}
    </section>
  );
}
