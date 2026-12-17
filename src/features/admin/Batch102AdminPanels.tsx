import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB102AuditByAdmin, summarizeB102ErrorRoutes,
  summarizeB102ReasonTrend, summarizeB102RepeatReported,
  summarizeB102Revocations, summarizeB102WeeklyOps,
} from '../batch/batch102Tools';
import { loadBatch101Data, type Batch101Data } from './batch101Data';

/**
 * Batch unit 102 admin panels, lazy-loaded out of the admin chunk:
 * error route ranking, repeat-reported members, report reason
 * trend, sanction revocation status, audit activity per admin and
 * a weekly ops summary. A section whose table cannot be read shows
 * preparing, never a fake zero. Member/admin ids are shortened.
 */
export default function Batch102AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch102Tools;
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

  const routes = useMemo(
    () => summarizeB102ErrorRoutes(data?.errors ?? null), [data]);
  const repeat = useMemo(
    () => summarizeB102RepeatReported(data?.reports ?? null), [data]);
  const reasons = useMemo(
    () => summarizeB102ReasonTrend(data?.reports ?? null), [data]);
  const revocations = useMemo(
    () => summarizeB102Revocations(data?.sanctions ?? null), [data]);
  const byAdmin = useMemo(
    () => summarizeB102AuditByAdmin(data?.audit ?? null), [data]);
  const weekly = useMemo(() => (data ? summarizeB102WeeklyOps({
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
  const weekPair = (
    pair: { thisWeek: number; priorWeek: number } | null,
  ) => (pair === null ? text.preparingShort
    : fill(text.weeklyPair, { n: pair.thisWeek, p: pair.priorWeek }));

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>

      <h4 className="home-section-title">{text.rteT}</h4>
      {routes === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.rteS, {
              n: routes.total, r: routes.routes, w: routes.last7d,
              s: routes.topShare, u: routes.rising,
            })}</p>
            {routes.ranked.map((row) => (
              <p key={row.route} className="feed-sample-note">
                {fill(text.rteRow, {
                  route: row.route, n: row.total, s: row.share,
                  w: row.last7d, p: row.prior7d,
                  d: direction(row.direction), k: row.kinds,
                  v: row.server,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.rteNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.repT}</h4>
      {repeat === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.repS, {
              n: repeat.profileReports, m: repeat.members,
              r: repeat.repeat3, f: repeat.repeat5,
              x: repeat.maxReports, o: repeat.openOnRepeat,
            })}</p>
            {repeat.ranked.map((row) => (
              <p key={row.member} className="feed-sample-note">
                {fill(text.repRow, {
                  member: row.member, n: row.total, o: row.open,
                  t: row.last30d, k: row.reasons,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.repNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.rsnT}</h4>
      {reasons === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.rsnS, {
              n: reasons.last14, p: reasons.prior14,
              d: direction(reasons.direction), k: reasons.kinds,
              u: reasons.rising,
            })}</p>
            {reasons.rows.map((row) => (
              <p key={row.reason} className="feed-sample-note">
                {fill(text.rsnRow, {
                  reason: row.reason, n: row.last14, p: row.prior14,
                  d: direction(row.direction), o: row.open,
                  s: row.openShare,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.rsnNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.revT}</h4>
      {revocations === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.revS, {
              n: revocations.revoked, s: revocations.revokedShare,
              w: revocations.revoked7d, t: revocations.revoked28d,
              m: revocations.medianDaysToRevoke ?? text.noData,
            })}</p>
            <p className="feed-sample-note">{fill(text.revOpen, {
              a: revocations.active, p: revocations.activePermanent,
              e: revocations.expiredNotRevoked,
              r: revocations.repeatRevokedMembers,
            })}</p>
            <p className="feed-sample-note">{text.revNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.admT}</h4>
      {byAdmin === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.admS, {
              n: byAdmin.total, a: byAdmin.admins,
              w: byAdmin.active14d, t: byAdmin.last14,
              s: byAdmin.topShare14d,
            })}</p>
            {byAdmin.ranked.map((row) => (
              <p key={row.admin} className="feed-sample-note">
                {fill(text.admRow, {
                  admin: row.admin, n: row.last14, p: row.prior14,
                  d: direction(row.direction), k: row.actionKinds,
                  top: row.topPrefix || text.noData,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.admNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.wkT}</h4>
      {weekly === null || weekly.readableSources === 0
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.wkS, {
              e: weekPair(weekly.errors), r: weekPair(weekly.reports),
              s: weekPair(weekly.sanctions), a: weekPair(weekly.audit),
              b: weekPair(weekly.blocks),
            })}</p>
            <p className="feed-sample-note">{fill(text.wkOpen, {
              o: weekly.openReports ?? text.preparingShort,
              s: weekly.activeSanctions ?? text.preparingShort,
              v: weekly.revokedThisWeek ?? text.preparingShort,
              a: weekly.attention,
            })}</p>
            <p className="feed-sample-note">{text.wkNote}</p>
          </>
        )}
    </section>
  );
}
