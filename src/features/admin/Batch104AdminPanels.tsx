import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB104AuditTargets, summarizeB104ErrorKinds,
  summarizeB104HandlingStatus, summarizeB104QuarterlyOps,
  summarizeB104Reporters, summarizeB104SanctionMembers,
} from '../batch/batch104Tools';
import { loadBatch104Data, type Batch104Data } from './batch104Data';

/**
 * Batch unit 104 admin panels, lazy-loaded out of the admin chunk:
 * error-kind ranking, reporter status, report handling status,
 * sanctioned-member ranking, audit target-type status and a
 * quarterly ops summary. A section whose table cannot be read
 * shows preparing, never a fake zero.
 */
export default function Batch104AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch104Tools;
  const [data, setData] = useState<Batch104Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch104Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const kinds = useMemo(
    () => summarizeB104ErrorKinds(data?.errors ?? null), [data]);
  const reporters = useMemo(
    () => summarizeB104Reporters(data?.reporterRows ?? null), [data]);
  const handling = useMemo(
    () => summarizeB104HandlingStatus(data?.reports ?? null), [data]);
  const members = useMemo(
    () => summarizeB104SanctionMembers(data?.sanctions ?? null), [data]);
  const targets = useMemo(
    () => summarizeB104AuditTargets(data?.audit ?? null), [data]);
  const quarterly = useMemo(() => (data ? summarizeB104QuarterlyOps({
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
  const quarterPair = (
    pair: { thisQuarter: number; priorQuarter: number } | null,
  ) => (pair === null ? text.preparingShort
    : fill(text.quarterlyPair, { n: pair.thisQuarter, p: pair.priorQuarter }));

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>

      <h4 className="home-section-title">{text.kindT}</h4>
      {kinds === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.kindS, {
              n: kinds.total, k: kinds.kinds, u: kinds.unknown,
              w: kinds.last7d, s: kinds.topShare, r: kinds.rising,
            })}</p>
            {kinds.ranked.map((row) => (
              <p key={row.kind || 'unknown'} className="feed-sample-note">
                {fill(text.kindRow, {
                  kind: row.kind || text.unknownKind,
                  n: row.total, s: row.share,
                  w: row.last7d, p: row.prior7d,
                  d: direction(row.direction), r: row.routes,
                  v: row.versions,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.kindNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.repT}</h4>
      {reporters === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.repS, {
              n: reporters.total, r: reporters.reporters,
              a: reporters.repeat3, b: reporters.repeat5,
              m: reporters.maxReports, s: reporters.topShare,
            })}</p>
            <p className="feed-sample-note">{fill(text.repOpen, {
              n: reporters.last14, p: reporters.prior14,
              d: direction(reporters.direction),
              r: reporters.reporters14d, o: reporters.open,
              k: reporters.targetKinds,
            })}</p>
            <p className="feed-sample-note">{text.repNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.hndT}</h4>
      {handling === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.hndS, {
              n: handling.total, o: handling.open,
              v: handling.reviewing, r: handling.resolved,
              d: handling.dismissed, x: handling.other,
              s: handling.handledShare,
            })}</p>
            <p className="feed-sample-note">{fill(text.hndOpen, {
              a: handling.openUnder1d, b: handling.open1to3d,
              c: handling.open3to7d, d: handling.openOver7d,
              o: handling.oldestOpenDays ?? text.noData,
            })}</p>
            <p className="feed-sample-note">{text.hndNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.memT}</h4>
      {members === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.memS, {
              n: members.total, m: members.members,
              r: members.repeat, a: members.repeat3,
              v: members.activeMembers, p: members.permanentMembers,
              s: members.topShare,
            })}</p>
            {members.ranked.map((row) => (
              <p key={row.member} className="feed-sample-note">
                {fill(text.memRow, {
                  member: row.member, n: row.total, a: row.active,
                  p: row.permanent, v: row.revoked, w: row.last28d,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.memNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.tgtT}</h4>
      {targets === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.tgtS, {
              n: targets.total, k: targets.kinds, u: targets.unknown,
              w: targets.last14, s: targets.topShare, r: targets.rising,
            })}</p>
            {targets.ranked.map((row) => (
              <p key={row.targetType || 'unknown'} className="feed-sample-note">
                {fill(text.tgtRow, {
                  type: row.targetType || text.unknownKind,
                  n: row.total, s: row.share,
                  w: row.last14, p: row.prior14,
                  d: direction(row.direction), a: row.admins,
                  c: row.actions, t: row.targets,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.tgtNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.qtT}</h4>
      {quarterly === null || quarterly.readableSources === 0
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.qtS, {
              e: quarterPair(quarterly.errors),
              r: quarterPair(quarterly.reports),
              s: quarterPair(quarterly.sanctions),
              a: quarterPair(quarterly.audit),
              b: quarterPair(quarterly.blocks),
            })}</p>
            <p className="feed-sample-note">{fill(text.qtOpen, {
              o: quarterly.openReports ?? text.preparingShort,
              s: quarterly.activeSanctions ?? text.preparingShort,
              v: quarterly.revokedThisQuarter ?? text.preparingShort,
              a: quarterly.attention,
            })}</p>
            <p className="feed-sample-note">{text.qtNote}</p>
          </>
        )}
    </section>
  );
}
