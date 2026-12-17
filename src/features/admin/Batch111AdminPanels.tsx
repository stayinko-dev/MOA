import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB111ActiveSanctionMembers,
  summarizeB111AuditActionConcentration,
  summarizeB111AuditTargetConcentration,
  summarizeB111BlockedMemberConcentration,
  summarizeB111ErrorKindConcentration,
  summarizeB111ErrorRouteConcentration,
  summarizeB111MutualBlockConcentration,
  summarizeB111OpsSignalConcentration,
  summarizeB111OverallConcentration,
  summarizeB111ReportReasonConcentration,
  summarizeB111ResolvedReports,
  summarizeB111SanctionDurationConcentration,
} from '../batch/batch111Tools';
import { loadBatch111Data, type Batch111Data } from './batch111Data';

/**
 * Batch unit 111 admin panels, lazy-loaded out of the admin chunk:
 * concentration of error routes/kinds, blocked/mutual members,
 * report reasons, audit actions/targets and ops signals, plus
 * resolved reports, active sanction members and duration buckets.
 * A section whose table cannot be read shows preparing, never a
 * fake zero.
 */
export default function Batch111AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch111Tools;
  const [data, setData] = useState<Batch111Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch111Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const route = useMemo(
    () => summarizeB111ErrorRouteConcentration(data?.errors ?? null), [data]);
  const blocked = useMemo(
    () => summarizeB111BlockedMemberConcentration(data?.blockRows ?? null),
    [data]);
  const resolved = useMemo(
    () => summarizeB111ResolvedReports(data?.reports ?? null), [data]);
  const active = useMemo(
    () => summarizeB111ActiveSanctionMembers(data?.sanctions ?? null), [data]);
  const action = useMemo(
    () => summarizeB111AuditActionConcentration(data?.audit ?? null), [data]);
  const opsInput = useMemo(() => (data ? {
    errors: data.errors, reports: data.reports,
    sanctions: data.sanctions, audit: data.audit,
    blocks: data.blockRows,
  } : null), [data]);
  const ops = useMemo(
    () => (opsInput ? summarizeB111OpsSignalConcentration(opsInput) : null),
    [opsInput]);
  const kind = useMemo(
    () => summarizeB111ErrorKindConcentration(data?.errors ?? null), [data]);
  const mutual = useMemo(
    () => summarizeB111MutualBlockConcentration(data?.blockRows ?? null),
    [data]);
  const reason = useMemo(
    () => summarizeB111ReportReasonConcentration(data?.reports ?? null),
    [data]);
  const duration = useMemo(
    () => summarizeB111SanctionDurationConcentration(data?.sanctions ?? null),
    [data]);
  const target = useMemo(
    () => summarizeB111AuditTargetConcentration(data?.audit ?? null), [data]);
  const overall = useMemo(
    () => (opsInput ? summarizeB111OverallConcentration(opsInput) : null),
    [opsInput]);

  if (!data) return <p role="status">{copy.ops.loading}</p>;

  const fill = (template: string, values: Record<string, string | number>) => (
    Object.entries(values).reduce(
      (out, [key, value]) => out.replace(`{${key}}`, String(value)), template)
  );
  const preparing = <p className="feed-sample-note">{text.preparing}</p>;
  const conc = (
    title: string,
    value: {
      total: number; groups: number; topKey: string | null;
      topCount: number; topShare: number; top3Share: number;
      ranked: { key: string; count: number }[];
    } | null,
    note: string,
  ) => (
    <>
      <h4 className="home-section-title">{title}</h4>
      {value === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.concS, {
            n: value.total, g: value.groups,
            t: value.topKey ?? text.unknown, c: value.topCount,
            s: value.topShare, x: value.top3Share,
          })}</p>
          {value.ranked.map((row) => (
            <p key={row.key} className="feed-sample-note">
              {fill(text.row, { a: row.key, n: row.count })}
            </p>
          ))}
          <p className="feed-sample-note">{note}</p>
        </>
      )}
    </>
  );

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>

      {conc(text.routeT, route, text.routeNote)}
      {conc(text.blkT, blocked, text.blkNote)}

      <h4 className="home-section-title">{text.resT}</h4>
      {resolved === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.resS, {
            n: resolved.total, r: resolved.resolved, c: resolved.closed,
            s: resolved.resolvedShare, a: resolved.recent, b: resolved.prior,
            t: resolved.topKey ?? text.unknown, x: resolved.topShare,
          })}</p>
          {resolved.ranked.map((row) => (
            <p key={row.key} className="feed-sample-note">
              {fill(text.row, { a: row.key, n: row.count })}
            </p>
          ))}
          <p className="feed-sample-note">{text.resNote}</p>
        </>
      )}

      <h4 className="home-section-title">{text.actT}</h4>
      {active === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.actS, {
            n: active.total, a: active.active, u: active.members,
            r: active.repeatMembers, p: active.permanent,
            e: active.expiring7, t: active.topKey ?? text.unknown,
            s: active.topShare,
          })}</p>
          {active.ranked.map((row) => (
            <p key={row.key} className="feed-sample-note">
              {fill(text.row, { a: row.key, n: row.count })}
            </p>
          ))}
          <p className="feed-sample-note">{text.sanNote}</p>
        </>
      )}

      {conc(text.audActT, action, text.audNote)}

      <h4 className="home-section-title">{text.opsT}</h4>
      {ops === null || ops.known === 0 ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.opsS, {
            t: ops.topKey ?? text.unknown, s: ops.topShare ?? text.unknown,
            x: ops.top3Share ?? text.unknown, n: ops.totalRecent,
            k: ops.known, u: ops.unknown,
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

      {conc(text.kindT, kind, text.kindNote)}

      <h4 className="home-section-title">{text.mutT}</h4>
      {mutual === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.mutS, {
            n: mutual.total, m: mutual.mutualRows, s: mutual.mutualShare,
            u: mutual.members, t: mutual.topKey ?? text.unknown,
            x: mutual.topShare,
          })}</p>
          {mutual.ranked.map((row) => (
            <p key={row.key} className="feed-sample-note">
              {fill(text.row, { a: row.key, n: row.count })}
            </p>
          ))}
          <p className="feed-sample-note">{text.blkNote}</p>
        </>
      )}

      {conc(text.reasonT, reason, text.reasonNote)}

      <h4 className="home-section-title">{text.durT}</h4>
      {duration === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.concS, {
            n: duration.total, g: duration.groups,
            t: duration.topKey ?? text.unknown, c: duration.topCount,
            s: duration.topShare, x: duration.top3Share,
          })}</p>
          {duration.buckets.map((row) => (
            <p key={row.key} className="feed-sample-note">
              {fill(text.row, { a: row.key, n: row.count })}
            </p>
          ))}
          <p className="feed-sample-note">{text.sanNote}</p>
        </>
      )}

      {conc(text.audTgtT, target, text.audNote)}

      <h4 className="home-section-title">{text.allT}</h4>
      {overall === null || overall.known === 0 ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.allS, {
            a: overall.averageTopShare ?? text.unknown,
            t: overall.highestKey ?? text.unknown,
            s: overall.highestShare ?? text.unknown,
            k: overall.known, u: overall.unknown,
          })}</p>
          {overall.dims.map((dim) => (
            <p key={dim.key} className="feed-sample-note">
              {fill(text.allRow, {
                a: dim.key,
                s: dim.topShare === null ? text.unknown : dim.topShare,
              })}
            </p>
          ))}
          <p className="feed-sample-note">{text.opsNote}</p>
        </>
      )}
    </section>
  );
}
