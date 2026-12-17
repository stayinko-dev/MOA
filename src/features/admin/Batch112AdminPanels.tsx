import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB112AuditAdminDiversity,
  summarizeB112AuditDispersion,
  summarizeB112BlockDispersion,
  summarizeB112BlockMemberDiversity,
  summarizeB112ErrorDispersion,
  summarizeB112ErrorRouteDiversity,
  summarizeB112OpsDispersion,
  summarizeB112OverallDiversity,
  summarizeB112ReportDispersion,
  summarizeB112ReportTargetDiversity,
  summarizeB112SanctionDispersion,
  summarizeB112SanctionMemberDiversity,
} from '../batch/batch112Tools';
import { loadBatch112Data, type Batch112Data } from './batch112Data';

/**
 * Batch unit 112 admin panels, lazy-loaded out of the admin chunk:
 * dispersion (effective groups, singleton share) and diversity
 * (distinct ratio, repeat keys) across errors, blocks, reports,
 * sanctions, audit and ops signals. A section whose table cannot
 * be read shows preparing, never a fake zero.
 */
export default function Batch112AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch112Tools;
  const [data, setData] = useState<Batch112Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch112Data(supabase)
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
    () => summarizeB112ErrorDispersion(data?.errors ?? null), [data]);
  const block = useMemo(
    () => summarizeB112BlockDispersion(data?.blockRows ?? null), [data]);
  const rep = useMemo(
    () => summarizeB112ReportDispersion(data?.reports ?? null), [data]);
  const san = useMemo(
    () => summarizeB112SanctionDispersion(data?.sanctions ?? null), [data]);
  const aud = useMemo(
    () => summarizeB112AuditDispersion(data?.audit ?? null), [data]);
  const ops = useMemo(
    () => (opsInput ? summarizeB112OpsDispersion(opsInput) : null),
    [opsInput]);
  const route = useMemo(
    () => summarizeB112ErrorRouteDiversity(data?.errors ?? null), [data]);
  const member = useMemo(
    () => summarizeB112BlockMemberDiversity(data?.blockRows ?? null),
    [data]);
  const target = useMemo(
    () => summarizeB112ReportTargetDiversity(data?.reports ?? null),
    [data]);
  const sanMember = useMemo(
    () => summarizeB112SanctionMemberDiversity(data?.sanctions ?? null),
    [data]);
  const admin = useMemo(
    () => summarizeB112AuditAdminDiversity(data?.audit ?? null), [data]);
  const overall = useMemo(
    () => (opsInput ? summarizeB112OverallDiversity(opsInput) : null),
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
  const disp = (
    title: string,
    value: {
      total: number; groups: number; effectiveX10: number;
      singletonShare: number; medianGroupSize: number;
      ranked: { key: string; count: number }[];
    } | null,
    note: string,
  ) => (
    <>
      <h4 className="home-section-title">{title}</h4>
      {value === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.dispS, {
            n: value.total, g: value.groups,
            e: (value.effectiveX10 / 10).toFixed(1),
            s: value.singletonShare, m: value.medianGroupSize,
          })}</p>
          {rows(value.ranked)}
          <p className="feed-sample-note">{note}</p>
        </>
      )}
    </>
  );
  const div = (
    title: string,
    value: {
      total: number; distinct: number; diversityShare: number;
      repeatKeys: number; repeat3Keys: number;
      ranked: { key: string; count: number }[];
    } | null,
    note: string,
  ) => (
    <>
      <h4 className="home-section-title">{title}</h4>
      {value === null ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.divS, {
            n: value.total, d: value.distinct, s: value.diversityShare,
            r: value.repeatKeys, x: value.repeat3Keys,
          })}</p>
          {rows(value.ranked)}
          <p className="feed-sample-note">{note}</p>
        </>
      )}
    </>
  );

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>

      {disp(text.errDispT, err, text.errNote)}
      {disp(text.blkDispT, block, text.blkNote)}
      {disp(text.repDispT, rep, text.repNote)}
      {disp(text.sanDispT, san, text.sanNote)}
      {disp(text.audDispT, aud, text.audNote)}

      <h4 className="home-section-title">{text.opsDispT}</h4>
      {ops === null || ops.known === 0 ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.opsDispS, {
            e: ((ops.effectiveX10 ?? 0) / 10).toFixed(1),
            s: ops.singletonShare ?? text.unknown,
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

      {div(text.routeDivT, route, text.errNote)}
      {div(text.memberDivT, member, text.blkNote)}
      {div(text.targetDivT, target, text.targetNote)}
      {div(text.sanMemberDivT, sanMember, text.sanNote)}
      {div(text.adminDivT, admin, text.audNote)}

      <h4 className="home-section-title">{text.allT}</h4>
      {overall === null || overall.known === 0 ? preparing : (
        <>
          <p className="feed-sample-note">{fill(text.allS, {
            a: overall.averageShare ?? text.unknown,
            t: overall.highestKey ?? text.unknown,
            s: overall.highestShare ?? text.unknown,
            k: overall.known, u: overall.unknown,
          })}</p>
          {overall.dims.map((dim) => (
            <p key={dim.key} className="feed-sample-note">
              {fill(text.allRow, {
                a: dim.key,
                s: dim.diversityShare === null
                  ? text.unknown : dim.diversityShare,
              })}
            </p>
          ))}
          <p className="feed-sample-note">{text.opsNote}</p>
        </>
      )}
    </section>
  );
}
