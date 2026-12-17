import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB105AuditWeekdays, summarizeB105BlockedMembers,
  summarizeB105ErrorHours, summarizeB105ReportWeekdays,
  summarizeB105SanctionWeekdays, summarizeB105YearlyOps,
} from '../batch/batch105Tools';
import { loadBatch105Data, type Batch105Data } from './batch105Data';

/**
 * Batch unit 105 admin panels, lazy-loaded out of the admin chunk:
 * error hour distribution, blocked-member status, report/sanction/
 * audit weekday distributions and a yearly ops summary. A section
 * whose table cannot be read shows preparing, never a fake zero.
 */
export default function Batch105AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch105Tools;
  const [data, setData] = useState<Batch105Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch105Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const hours = useMemo(
    () => summarizeB105ErrorHours(data?.errors ?? null), [data]);
  const blocked = useMemo(
    () => summarizeB105BlockedMembers(data?.blockRows ?? null), [data]);
  const reportDays = useMemo(
    () => summarizeB105ReportWeekdays(data?.reports ?? null), [data]);
  const sanctionDays = useMemo(
    () => summarizeB105SanctionWeekdays(data?.sanctions ?? null), [data]);
  const auditDays = useMemo(
    () => summarizeB105AuditWeekdays(data?.audit ?? null), [data]);
  const yearly = useMemo(() => (data ? summarizeB105YearlyOps({
    errors: data.errors, reports: data.reports,
    sanctions: data.sanctions, audit: data.audit,
    blocks: data.blockRows,
  }) : null), [data]);

  if (!data) return <p role="status">{copy.ops.loading}</p>;

  const fill = (template: string, values: Record<string, string | number>) => (
    Object.entries(values).reduce(
      (out, [key, value]) => out.replace(`{${key}}`, String(value)), template)
  );
  const dayNames = [
    text.daySun, text.dayMon, text.dayTue, text.dayWed,
    text.dayThu, text.dayFri, text.daySat,
  ];
  const dayLine = (days: number[]) => days
    .map((count, day) => `${dayNames[day]} ${count}`).join(' · ');
  const peakDay = (day: number | null) => (
    day === null ? text.noData : dayNames[day]);
  const yearPair = (
    pair: { thisYear: number; priorYear: number } | null,
  ) => (pair === null ? text.preparingShort
    : fill(text.yearlyPair, { n: pair.thisYear, p: pair.priorYear }));

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>

      <h4 className="home-section-title">{text.hourT}</h4>
      {hours === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.hourS, {
              n: hours.total, a: hours.night, b: hours.morning,
              c: hours.afternoon, d: hours.evening,
              p: hours.peakHour ?? text.noData, s: hours.peakShare,
            })}</p>
            <p className="feed-sample-note">{fill(text.hourOpen, {
              w: hours.last7d, v: hours.server, x: hours.invalid,
            })}</p>
            <p className="feed-sample-note">{text.hourNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.blkT}</h4>
      {blocked === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.blkS, {
              n: blocked.total, m: blocked.blockedMembers,
              b: blocked.blockers, a: blocked.repeat3,
              c: blocked.repeat5, x: blocked.maxBlocks,
              s: blocked.topShare,
            })}</p>
            <p className="feed-sample-note">{fill(text.blkOpen, {
              u: blocked.mutual, w: blocked.last14d,
            })}</p>
            {blocked.ranked.map((row) => (
              <p key={row.member} className="feed-sample-note">
                {fill(text.blkRow, {
                  member: row.member, n: row.total,
                  b: row.blockers, w: row.last14d,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.blkNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.repT}</h4>
      {reportDays === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.repS, {
              n: reportDays.total, w: reportDays.weekendShare,
              p: peakDay(reportDays.peakDay), c: reportDays.peakCount,
              s: reportDays.peakShare, r: reportDays.last28d,
            })}</p>
            <p className="feed-sample-note">{dayLine(reportDays.days)}</p>
            <p className="feed-sample-note">{fill(text.repOpen, {
              o: reportDays.open, w: reportDays.weekendOpen,
              x: reportDays.invalid,
            })}</p>
            <p className="feed-sample-note">{text.dayNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.sanT}</h4>
      {sanctionDays === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.sanS, {
              n: sanctionDays.total, w: sanctionDays.weekendShare,
              p: peakDay(sanctionDays.peakDay), c: sanctionDays.peakCount,
              s: sanctionDays.peakShare, r: sanctionDays.last28d,
            })}</p>
            <p className="feed-sample-note">{dayLine(sanctionDays.days)}</p>
            <p className="feed-sample-note">{fill(text.sanOpen, {
              a: sanctionDays.active, p: sanctionDays.permanent,
              v: sanctionDays.revoked, x: sanctionDays.invalid,
            })}</p>
            <p className="feed-sample-note">{text.dayNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.audT}</h4>
      {auditDays === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.audS, {
              n: auditDays.total, w: auditDays.weekendShare,
              p: peakDay(auditDays.peakDay), c: auditDays.peakCount,
              s: auditDays.peakShare, r: auditDays.last28d,
            })}</p>
            <p className="feed-sample-note">{dayLine(auditDays.days)}</p>
            <p className="feed-sample-note">{fill(text.audOpen, {
              a: auditDays.admins, w: auditDays.weekendAdmins,
              c: auditDays.actions, x: auditDays.invalid,
            })}</p>
            <p className="feed-sample-note">{text.audNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.yrT}</h4>
      {yearly === null || yearly.readableSources === 0
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.yrS, {
              e: yearPair(yearly.errors),
              r: yearPair(yearly.reports),
              s: yearPair(yearly.sanctions),
              a: yearPair(yearly.audit),
              b: yearPair(yearly.blocks),
            })}</p>
            <p className="feed-sample-note">{fill(text.yrOpen, {
              o: yearly.openReports ?? text.preparingShort,
              s: yearly.activeSanctions ?? text.preparingShort,
              v: yearly.revokedThisYear ?? text.preparingShort,
              a: yearly.attention,
            })}</p>
            <p className="feed-sample-note">{text.yrNote}</p>
          </>
        )}
    </section>
  );
}
