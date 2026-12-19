import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB145OpsRun, summarizeB145DailyOpsRun, summarizeB145WeeklyOpsRun, summarizeB145IncidentRun, summarizeB145BackupRun, summarizeB145RecoveryRun, summarizeB145HandoverRun, summarizeB145ReleaseRun, summarizeB145RollbackRun, summarizeB145SupportRun, summarizeB145ReportHandlingRun, summarizeB145SanctionRun,
} from '../batch/batch145Tools';
import { loadBatch145Data, type Batch145Data } from './batch145Data';

/** Batch unit 145 admin panels, lazy-loaded: operations execution readiness. */
export default function Batch145AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch145Tools;
  const [data, setData] = useState<Batch145Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch145Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { opsRun: summarizeB145OpsRun(data), dailyOpsRun: summarizeB145DailyOpsRun(data), weeklyOpsRun: summarizeB145WeeklyOpsRun(data), incidentRun: summarizeB145IncidentRun(data), backupRun: summarizeB145BackupRun(data), recoveryRun: summarizeB145RecoveryRun(data), handoverRun: summarizeB145HandoverRun(data), releaseRun: summarizeB145ReleaseRun(data), rollbackRun: summarizeB145RollbackRun(data), supportRun: summarizeB145SupportRun(data), reportHandlingRun: summarizeB145ReportHandlingRun(data), sanctionRun: summarizeB145SanctionRun(data) } : null), [data]);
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
      {checklistPanel(text.opsRunT, fill(text.opsRunS, {
        d: panels.opsRun.done, t: panels.opsRun.total, o: num(panels.opsRun.supportTotal), t2: num(panels.opsRun.supportOpen),
      }), panels.opsRun.steps,
      text.opsRunSteps as Record<string, string>, text.opsRunNote)}
      {checklistPanel(text.dailyOpsRunT, fill(text.dailyOpsRunS, {
        d: panels.dailyOpsRun.done, t: panels.dailyOpsRun.total, o: num(panels.dailyOpsRun.errors24h), t2: num(panels.dailyOpsRun.supportOpen),
      }), panels.dailyOpsRun.steps,
      text.dailyOpsRunSteps as Record<string, string>, text.dailyOpsRunNote)}
      {checklistPanel(text.weeklyOpsRunT, fill(text.weeklyOpsRunS, {
        d: panels.weeklyOpsRun.done, t: panels.weeklyOpsRun.total, o: num(panels.weeklyOpsRun.members7d), t2: num(panels.weeklyOpsRun.posts7d),
      }), panels.weeklyOpsRun.steps,
      text.weeklyOpsRunSteps as Record<string, string>, text.weeklyOpsRunNote)}
      {checklistPanel(text.incidentRunT, fill(text.incidentRunS, {
        d: panels.incidentRun.done, t: panels.incidentRun.total, o: num(panels.incidentRun.errors7d), t2: num(panels.incidentRun.errors24h),
      }), panels.incidentRun.steps,
      text.incidentRunSteps as Record<string, string>, text.incidentRunNote)}
      {checklistPanel(text.backupRunT, fill(text.backupRunS, {
        d: panels.backupRun.done, t: panels.backupRun.total, o: num(panels.backupRun.dataExports), t2: num(panels.backupRun.dataExports30d),
      }), panels.backupRun.steps,
      text.backupRunSteps as Record<string, string>, text.backupRunNote)}
      {checklistPanel(text.recoveryRunT, fill(text.recoveryRunS, {
        d: panels.recoveryRun.done, t: panels.recoveryRun.total, o: num(panels.recoveryRun.auditTotal), t2: num(panels.recoveryRun.errorsTotal),
      }), panels.recoveryRun.steps,
      text.recoveryRunSteps as Record<string, string>, text.recoveryRunNote)}
      {checklistPanel(text.handoverRunT, fill(text.handoverRunS, {
        d: panels.handoverRun.done, t: panels.handoverRun.total, o: num(panels.handoverRun.groupsTotal), t2: num(panels.handoverRun.meetupsUpcoming),
      }), panels.handoverRun.steps,
      text.handoverRunSteps as Record<string, string>, text.handoverRunNote)}
      {checklistPanel(text.releaseRunT, fill(text.releaseRunS, {
        d: panels.releaseRun.done, t: panels.releaseRun.total, o: num(panels.releaseRun.posts30d), t2: num(panels.releaseRun.comments30d),
      }), panels.releaseRun.steps,
      text.releaseRunSteps as Record<string, string>, text.releaseRunNote)}
      {checklistPanel(text.rollbackRunT, fill(text.rollbackRunS, {
        d: panels.rollbackRun.done, t: panels.rollbackRun.total, o: num(panels.rollbackRun.errorsTotal), t2: num(panels.rollbackRun.audit30d),
      }), panels.rollbackRun.steps,
      text.rollbackRunSteps as Record<string, string>, text.rollbackRunNote)}
      {checklistPanel(text.supportRunT, fill(text.supportRunS, {
        d: panels.supportRun.done, t: panels.supportRun.total, o: num(panels.supportRun.supportOpen), t2: num(panels.supportRun.supportAnswered),
      }), panels.supportRun.steps,
      text.supportRunSteps as Record<string, string>, text.supportRunNote)}
      {checklistPanel(text.reportHandlingRunT, fill(text.reportHandlingRunS, {
        d: panels.reportHandlingRun.done, t: panels.reportHandlingRun.total, o: num(panels.reportHandlingRun.reportsTotal), t2: num(panels.reportHandlingRun.reports30d),
      }), panels.reportHandlingRun.steps,
      text.reportHandlingRunSteps as Record<string, string>, text.reportHandlingRunNote)}
      {checklistPanel(text.sanctionRunT, fill(text.sanctionRunS, {
        d: panels.sanctionRun.done, t: panels.sanctionRun.total, o: num(panels.sanctionRun.sanctionsTotal), t2: num(panels.sanctionRun.reportsTotal),
      }), panels.sanctionRun.steps,
      text.sanctionRunSteps as Record<string, string>, text.sanctionRunNote)}
    </section>
  );
}
