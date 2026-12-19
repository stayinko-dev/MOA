import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB163DocsRun, summarizeB163OpsRun, summarizeB163DailyRun, summarizeB163WeeklyRun, summarizeB163IncidentRun, summarizeB163BackupRun, summarizeB163RecoveryRun, summarizeB163HandoverRun, summarizeB163ReleaseRun, summarizeB163RollbackRun, summarizeB163SupportRun, summarizeB163ReportRun,
} from '../batch/batch163Tools';
import { loadBatch163Data, type Batch163Data } from './batch163Data';

/** Batch unit 163 admin panels, lazy-loaded: operations execution readiness. */
export default function Batch163AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch163Tools;
  const [data, setData] = useState<Batch163Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch163Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { docsRun: summarizeB163DocsRun(data), opsRun: summarizeB163OpsRun(data), dailyRun: summarizeB163DailyRun(data), weeklyRun: summarizeB163WeeklyRun(data), incidentRun: summarizeB163IncidentRun(data), backupRun: summarizeB163BackupRun(data), recoveryRun: summarizeB163RecoveryRun(data), handoverRun: summarizeB163HandoverRun(data), releaseRun: summarizeB163ReleaseRun(data), rollbackRun: summarizeB163RollbackRun(data), supportRun: summarizeB163SupportRun(data), reportRun: summarizeB163ReportRun(data) } : null), [data]);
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
      {checklistPanel(text.docsRunT, fill(text.docsRunS, {
        d: panels.docsRun.done, t: panels.docsRun.total, o: num(panels.docsRun.membersTotal), t2: num(panels.docsRun.groupsTotal),
      }), panels.docsRun.steps,
      text.docsRunSteps as Record<string, string>, text.docsRunNote)}
      {checklistPanel(text.opsRunT, fill(text.opsRunS, {
        d: panels.opsRun.done, t: panels.opsRun.total, o: num(panels.opsRun.supportOpen), t2: num(panels.opsRun.errors24h),
      }), panels.opsRun.steps,
      text.opsRunSteps as Record<string, string>, text.opsRunNote)}
      {checklistPanel(text.dailyRunT, fill(text.dailyRunS, {
        d: panels.dailyRun.done, t: panels.dailyRun.total, o: num(panels.dailyRun.errors24h), t2: num(panels.dailyRun.supportOpen),
      }), panels.dailyRun.steps,
      text.dailyRunSteps as Record<string, string>, text.dailyRunNote)}
      {checklistPanel(text.weeklyRunT, fill(text.weeklyRunS, {
        d: panels.weeklyRun.done, t: panels.weeklyRun.total, o: num(panels.weeklyRun.errors7d), t2: num(panels.weeklyRun.members7d),
      }), panels.weeklyRun.steps,
      text.weeklyRunSteps as Record<string, string>, text.weeklyRunNote)}
      {checklistPanel(text.incidentRunT, fill(text.incidentRunS, {
        d: panels.incidentRun.done, t: panels.incidentRun.total, o: num(panels.incidentRun.errors24h), t2: num(panels.incidentRun.reports30d),
      }), panels.incidentRun.steps,
      text.incidentRunSteps as Record<string, string>, text.incidentRunNote)}
      {checklistPanel(text.backupRunT, fill(text.backupRunS, {
        d: panels.backupRun.done, t: panels.backupRun.total, o: num(panels.backupRun.mediaTotal), t2: num(panels.backupRun.mediaOld90),
      }), panels.backupRun.steps,
      text.backupRunSteps as Record<string, string>, text.backupRunNote)}
      {checklistPanel(text.recoveryRunT, fill(text.recoveryRunS, {
        d: panels.recoveryRun.done, t: panels.recoveryRun.total, o: num(panels.recoveryRun.auditTotal), t2: num(panels.recoveryRun.supportTotal),
      }), panels.recoveryRun.steps,
      text.recoveryRunSteps as Record<string, string>, text.recoveryRunNote)}
      {checklistPanel(text.handoverRunT, fill(text.handoverRunS, {
        d: panels.handoverRun.done, t: panels.handoverRun.total, o: num(panels.handoverRun.auditTotal), t2: num(panels.handoverRun.membersTotal),
      }), panels.handoverRun.steps,
      text.handoverRunSteps as Record<string, string>, text.handoverRunNote)}
      {checklistPanel(text.releaseRunT, fill(text.releaseRunS, {
        d: panels.releaseRun.done, t: panels.releaseRun.total, o: num(panels.releaseRun.posts30d), t2: num(panels.releaseRun.errors7d),
      }), panels.releaseRun.steps,
      text.releaseRunSteps as Record<string, string>, text.releaseRunNote)}
      {checklistPanel(text.rollbackRunT, fill(text.rollbackRunS, {
        d: panels.rollbackRun.done, t: panels.rollbackRun.total, o: num(panels.rollbackRun.audit30d), t2: num(panels.rollbackRun.errorsTotal),
      }), panels.rollbackRun.steps,
      text.rollbackRunSteps as Record<string, string>, text.rollbackRunNote)}
      {checklistPanel(text.supportRunT, fill(text.supportRunS, {
        d: panels.supportRun.done, t: panels.supportRun.total, o: num(panels.supportRun.supportAnswered), t2: num(panels.supportRun.supportOpen),
      }), panels.supportRun.steps,
      text.supportRunSteps as Record<string, string>, text.supportRunNote)}
      {checklistPanel(text.reportRunT, fill(text.reportRunS, {
        d: panels.reportRun.done, t: panels.reportRun.total, o: num(panels.reportRun.reportsTotal), t2: num(panels.reportRun.reports30d),
      }), panels.reportRun.steps,
      text.reportRunSteps as Record<string, string>, text.reportRunNote)}
    </section>
  );
}
