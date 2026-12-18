import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB129ErrorAccum, summarizeB129AuditLog, summarizeB129SanctionTable, summarizeB129PushTable, summarizeB129SupportTable, summarizeB129DraftScheduled, summarizeB129TrustStats, summarizeB129SeedMark, summarizeB129NotifPrefs, summarizeB129DataExport,
} from '../batch/batch129Tools';
import { loadBatch129Data, type Batch129Data } from './batch129Data';

/** Batch unit 129 admin panels, lazy-loaded: post-SQL checks. */
export default function Batch129AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch129Tools;
  const [data, setData] = useState<Batch129Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch129Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { errorAccum: summarizeB129ErrorAccum(data), auditLog: summarizeB129AuditLog(data), sanctionTable: summarizeB129SanctionTable(data), pushTable: summarizeB129PushTable(data), supportTable: summarizeB129SupportTable(data), draftScheduled: summarizeB129DraftScheduled(data), trustStats: summarizeB129TrustStats(data), seedMark: summarizeB129SeedMark(data), notifPrefs: summarizeB129NotifPrefs(data), dataExport: summarizeB129DataExport(data) } : null), [data]);
  if (!data || !panels) return <p role="status">{copy.ops.loading}</p>;
  const fill = (template: string, values: Record<string, string | number>) => (
    Object.entries(values).reduce(
      (out, [key, value]) => out.replace(`{${key}}`, String(value)), template)
  );
  const note = (value: string) => (
    <p className="feed-sample-note">{value}</p>);
  const steps = (
    rows: { id: string; done: boolean }[],
    labels: Record<string, string>,
  ) => rows.map((row) => (
    <p key={row.id} className="feed-sample-note">
      {fill(text.tableRow, {
        a: labels[row.id] ?? row.id,
        s: row.done ? text.ready : text.blocked,
      })}
    </p>
  ));
  const checklistPanel = (
    title: string, summary: string,
    rows: { id: string; done: boolean }[],
    labels: Record<string, string>, footer: string,
  ) => (
    <>
      <h4 className="home-section-title">{title}</h4>
      {note(summary)}
      {steps(rows, labels)}
      {note(footer)}
    </>
  );
  const num = (value: number | null) => value ?? text.unknown;
  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      {note(text.body)}
      {checklistPanel(text.errorAccumT, fill(text.errorAccumS, {
        d: panels.errorAccum.done, t: panels.errorAccum.total, o: num(panels.errorAccum.errorsTotal), t2: num(panels.errorAccum.errors7d),
      }), panels.errorAccum.steps,
      text.errorAccumSteps as Record<string, string>, text.errorAccumNote)}
      {checklistPanel(text.auditLogT, fill(text.auditLogS, {
        d: panels.auditLog.done, t: panels.auditLog.total, o: num(panels.auditLog.auditTotal), t2: num(panels.auditLog.audit30d),
      }), panels.auditLog.steps,
      text.auditLogSteps as Record<string, string>, text.auditLogNote)}
      {checklistPanel(text.sanctionTableT, fill(text.sanctionTableS, {
        d: panels.sanctionTable.done, t: panels.sanctionTable.total, o: num(panels.sanctionTable.sanctionsTotal), t2: num(panels.sanctionTable.reports30d),
      }), panels.sanctionTable.steps,
      text.sanctionTableSteps as Record<string, string>, text.sanctionTableNote)}
      {checklistPanel(text.pushTableT, fill(text.pushTableS, {
        d: panels.pushTable.done, t: panels.pushTable.total, o: num(panels.pushTable.pushCount), t2: num(panels.pushTable.notificationPrefs),
      }), panels.pushTable.steps,
      text.pushTableSteps as Record<string, string>, text.pushTableNote)}
      {checklistPanel(text.supportTableT, fill(text.supportTableS, {
        d: panels.supportTable.done, t: panels.supportTable.total, o: num(panels.supportTable.supportTotal), t2: num(panels.supportTable.supportOpen),
      }), panels.supportTable.steps,
      text.supportTableSteps as Record<string, string>, text.supportTableNote)}
      {checklistPanel(text.draftScheduledT, fill(text.draftScheduledS, {
        d: panels.draftScheduled.done, t: panels.draftScheduled.total, o: num(panels.draftScheduled.draftPosts), t2: num(panels.draftScheduled.scheduledPosts),
      }), panels.draftScheduled.steps,
      text.draftScheduledSteps as Record<string, string>, text.draftScheduledNote)}
      {checklistPanel(text.trustStatsT, fill(text.trustStatsS, {
        d: panels.trustStats.done, t: panels.trustStats.total, o: num(panels.trustStats.attendanceTotal), t2: num(panels.trustStats.attendanceNoShow),
      }), panels.trustStats.steps,
      text.trustStatsSteps as Record<string, string>, text.trustStatsNote)}
      {checklistPanel(text.seedMarkT, fill(text.seedMarkS, {
        d: panels.seedMark.done, t: panels.seedMark.total, o: num(panels.seedMark.seedGroups), t2: num(panels.seedMark.seedMeetups),
      }), panels.seedMark.steps,
      text.seedMarkSteps as Record<string, string>, text.seedMarkNote)}
      {checklistPanel(text.notifPrefsT, fill(text.notifPrefsS, {
        d: panels.notifPrefs.done, t: panels.notifPrefs.total, o: num(panels.notifPrefs.notificationPrefs), t2: num(panels.notifPrefs.notificationsTotal),
      }), panels.notifPrefs.steps,
      text.notifPrefsSteps as Record<string, string>, text.notifPrefsNote)}
      {checklistPanel(text.dataExportT, fill(text.dataExportS, {
        d: panels.dataExport.done, t: panels.dataExport.total, o: num(panels.dataExport.dataExports), t2: num(panels.dataExport.dataExports30d),
      }), panels.dataExport.steps,
      text.dataExportSteps as Record<string, string>, text.dataExportNote)}
    </section>
  );
}
