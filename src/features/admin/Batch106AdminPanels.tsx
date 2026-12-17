import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB106AuditHours, summarizeB106ErrorWeekdays,
  summarizeB106MutualBlocks, summarizeB106OverallOps,
  summarizeB106ReportHours, summarizeB106SanctionHours,
} from '../batch/batch106Tools';
import { loadBatch106Data, type Batch106Data } from './batch106Data';

/**
 * Batch unit 106 admin panels, lazy-loaded out of the admin chunk:
 * error weekday distribution, mutual-block status, report/sanction/
 * audit hour distributions and an overall ops summary. A section
 * whose table cannot be read shows preparing, never a fake zero.
 */
export default function Batch106AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch106Tools;
  const [data, setData] = useState<Batch106Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch106Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const errDays = useMemo(
    () => summarizeB106ErrorWeekdays(data?.errors ?? null), [data]);
  const mutual = useMemo(
    () => summarizeB106MutualBlocks(data?.blockRows ?? null), [data]);
  const reportHours = useMemo(
    () => summarizeB106ReportHours(data?.reports ?? null), [data]);
  const sanctionHours = useMemo(
    () => summarizeB106SanctionHours(data?.sanctions ?? null), [data]);
  const auditHours = useMemo(
    () => summarizeB106AuditHours(data?.audit ?? null), [data]);
  const overall = useMemo(() => (data ? summarizeB106OverallOps({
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
  const hourLine = (h: {
    total: number; night: number; morning: number; afternoon: number;
    evening: number; peakHour: number | null; peakShare: number;
  }) => fill(text.hourS, {
    n: h.total, a: h.night, b: h.morning, c: h.afternoon, d: h.evening,
    p: h.peakHour ?? text.noData, s: h.peakShare,
  });

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>

      <h4 className="home-section-title">{text.errT}</h4>
      {errDays === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.errS, {
              n: errDays.total, w: errDays.weekendShare,
              p: peakDay(errDays.peakDay), c: errDays.peakCount,
              s: errDays.peakShare, r: errDays.last28d,
            })}</p>
            <p className="feed-sample-note">{dayLine(errDays.days)}</p>
            <p className="feed-sample-note">{fill(text.errOpen, {
              v: errDays.server, w: errDays.weekendServer,
              x: errDays.invalid,
            })}</p>
            <p className="feed-sample-note">{text.dayNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.mutT}</h4>
      {mutual === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.mutS, {
              n: mutual.total, p: mutual.pairs, m: mutual.members,
              r: mutual.mutualRows, s: mutual.mutualShare,
            })}</p>
            <p className="feed-sample-note">{fill(text.mutOpen, {
              u: mutual.recentPairs, w: mutual.last14d,
            })}</p>
            {mutual.ranked.map((row) => (
              <p key={`${row.a}-${row.b}`} className="feed-sample-note">
                {fill(text.mutRow, {
                  a: row.a, b: row.b, n: row.total, w: row.last14d,
                })}
              </p>
            ))}
            <p className="feed-sample-note">{text.mutNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.repT}</h4>
      {reportHours === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{hourLine(reportHours)}</p>
            <p className="feed-sample-note">{fill(text.repOpen, {
              o: reportHours.open, r: reportHours.last28d,
              x: reportHours.invalid,
            })}</p>
            <p className="feed-sample-note">{text.hourNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.sanT}</h4>
      {sanctionHours === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{hourLine(sanctionHours)}</p>
            <p className="feed-sample-note">{fill(text.sanOpen, {
              a: sanctionHours.active, p: sanctionHours.permanent,
              v: sanctionHours.revoked, r: sanctionHours.last28d,
              x: sanctionHours.invalid,
            })}</p>
            <p className="feed-sample-note">{text.hourNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.audT}</h4>
      {auditHours === null
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{hourLine(auditHours)}</p>
            <p className="feed-sample-note">{fill(text.audOpen, {
              a: auditHours.admins, c: auditHours.actions,
              r: auditHours.last28d, x: auditHours.invalid,
            })}</p>
            <p className="feed-sample-note">{text.audNote}</p>
          </>
        )}

      <h4 className="home-section-title">{text.allT}</h4>
      {overall === null || overall.readableSources === 0
        ? <p className="feed-sample-note">{text.preparing}</p> : (
          <>
            <p className="feed-sample-note">{fill(text.allS, {
              e: overall.errors ?? text.preparingShort,
              r: overall.reports ?? text.preparingShort,
              s: overall.sanctions ?? text.preparingShort,
              a: overall.audit ?? text.preparingShort,
              b: overall.blocks ?? text.preparingShort,
            })}</p>
            <p className="feed-sample-note">{fill(text.allOpen, {
              o: overall.openReports ?? text.preparingShort,
              s: overall.activeSanctions ?? text.preparingShort,
              v: overall.revoked ?? text.preparingShort,
              w: overall.errors7d ?? text.preparingShort,
              a: overall.attention,
            })}</p>
            <p className="feed-sample-note">{text.allNote}</p>
          </>
        )}
    </section>
  );
}
