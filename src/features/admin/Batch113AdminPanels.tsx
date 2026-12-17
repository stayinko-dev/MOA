import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB113AuditActionBalanceTrend,
  summarizeB113AuditBalance,
  summarizeB113BlockBalance,
  summarizeB113BlockMemberBalanceTrend,
  summarizeB113ErrorBalance,
  summarizeB113ErrorRouteBalanceTrend,
  summarizeB113OpsBalance,
  summarizeB113OverallBalance,
  summarizeB113ReportBalance,
  summarizeB113ReportReasonBalanceTrend,
  summarizeB113SanctionBalance,
  summarizeB113SanctionMemberBalanceTrend,
} from '../batch/batch113Tools';
import { loadBatch113Data, type Batch113Data } from './batch113Data';

/**
 * Batch unit 113 admin panels, lazy-loaded out of the admin chunk:
 * balance (normalized entropy score) and balance trends across
 * errors, blocks, reports, sanctions, audit and ops signals. A
 * section whose table cannot be read shows preparing, never a
 * fake zero.
 */
export default function Batch113AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch113Tools;
  const [data, setData] = useState<Batch113Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch113Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const opsInput = useMemo(() => (data ? {
    errors: data.errors, reports: data.reports,
    sanctions: data.sanctions, audit: data.audit,
    blocks: data.blockRows,
  } : null), [data]);
  const err = useMemo(
    () => summarizeB113ErrorBalance(data?.errors ?? null), [data]);
  const block = useMemo(
    () => summarizeB113BlockBalance(data?.blockRows ?? null), [data]);
  const rep = useMemo(
    () => summarizeB113ReportBalance(data?.reports ?? null), [data]);
  const san = useMemo(
    () => summarizeB113SanctionBalance(data?.sanctions ?? null), [data]);
  const aud = useMemo(
    () => summarizeB113AuditBalance(data?.audit ?? null), [data]);
  const ops = useMemo(
    () => (opsInput ? summarizeB113OpsBalance(opsInput) : null),
    [opsInput]);
  const errTrend = useMemo(
    () => summarizeB113ErrorRouteBalanceTrend(data?.errors ?? null),
    [data]);
  const blockTrend = useMemo(
    () => summarizeB113BlockMemberBalanceTrend(data?.blockRows ?? null),
    [data]);
  const repTrend = useMemo(
    () => summarizeB113ReportReasonBalanceTrend(data?.reports ?? null),
    [data]);
  const sanTrend = useMemo(
    () => summarizeB113SanctionMemberBalanceTrend(data?.sanctions ?? null),
    [data]);
  const audTrend = useMemo(
    () => summarizeB113AuditActionBalanceTrend(data?.audit ?? null),
    [data]);
  const overall = useMemo(
    () => (opsInput ? summarizeB113OverallBalance(opsInput) : null),
    [opsInput]);

  if (!data) return <p role="status">{copy.ops.loading}</p>;

  const fill = (template: string, values: Record<string, string | number>) => (
    Object.entries(values).reduce(
      (out, [key, value]) => out.replace(`{${key}}`, String(value)), template)
  );
  const preparing = <p className="feed-sample-note">{text.preparing}</p>;
  const rows = (ranked: { key: string; count: number }[]) => (
    ranked.map((row, index) => (
      <p key={`${row.key}-${index}`} className="feed-sample-note">
        {fill(text.row, { a: row.key, n: row.count })}
      </p>
    ))
  );
  type Balance = {
    total: number; groups: number; score: number; topShare: number;
    ranked: { key: string; count: number }[];
  };
  const bal = (title: string, value: Balance | null, note: string) => (
    <>
      <h4 className="home-section-title">{title}</h4>
      {value === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.balS, {
            n: value.total, g: value.groups, s: value.score,
            t: value.topShare,
          })}</p>
          {rows(value.ranked)}
          <p className="feed-sample-note">{note}</p>
        </>
      )}
    </>
  );
  const trend = (
    title: string,
    value: { recent: Balance; prior: Balance; delta: number } | null,
    note: string,
  ) => (
    <>
      <h4 className="home-section-title">{title}</h4>
      {value === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.trendS, {
            r: value.recent.score, p: value.prior.score,
            d: value.delta > 0 ? `+${value.delta}` : value.delta,
            n: value.recent.total, m: value.prior.total,
          })}</p>
          {rows(value.recent.ranked)}
          <p className="feed-sample-note">{note}</p>
        </>
      )}
    </>
  );

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>

      {bal(text.errBalT, err, text.errNote)}
      {bal(text.blkBalT, block, text.blkNote)}
      {bal(text.repBalT, rep, text.repNote)}
      {bal(text.sanBalT, san, text.sanNote)}
      {bal(text.audBalT, aud, text.audNote)}

      <h4 className="home-section-title">{text.opsBalT}</h4>
      {ops === null || ops.known === 0 ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.opsBalS, {
            s: ops.score ?? text.unknown,
            t: ops.topShare ?? text.unknown,
            n: ops.totalRecent, k: ops.known, u: ops.unknown,
          })}</p>
          {ops.ranked.map((signal) => (
            <p key={signal.key} className="feed-sample-note">
              {fill(text.opsRow, {
                a: signal.key, n: signal.recent ?? text.unknown,
                s: signal.share,
              })}
            </p>
          ))}
          <p className="feed-sample-note">{text.opsNote}</p>
        </>
      )}

      {trend(text.errTrendT, errTrend, text.errNote)}
      {trend(text.blkTrendT, blockTrend, text.blkNote)}
      {trend(text.repTrendT, repTrend, text.repNote)}
      {trend(text.sanTrendT, sanTrend, text.sanNote)}
      {trend(text.audTrendT, audTrend, text.audNote)}

      <h4 className="home-section-title">{text.allT}</h4>
      {overall === null || overall.known === 0 ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.allS, {
            a: overall.averageScore ?? text.unknown,
            t: overall.highestKey ?? text.unknown,
            s: overall.highestScore ?? text.unknown,
            k: overall.known, u: overall.unknown,
          })}</p>
          {overall.dims.map((dim) => (
            <p key={dim.key} className="feed-sample-note">
              {fill(text.allRow, {
                a: dim.key,
                s: dim.score === null ? text.unknown : dim.score,
              })}
            </p>
          ))}
          <p className="feed-sample-note">{text.opsNote}</p>
        </>
      )}
    </section>
  );
}
