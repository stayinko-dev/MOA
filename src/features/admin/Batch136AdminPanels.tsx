import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB136DocsRefresh, summarizeB136LaunchChecklist, summarizeB136Readme, summarizeB136Handbook, summarizeB136DailyOps, summarizeB136WeeklyOps, summarizeB136Incident, summarizeB136BackupCheck, summarizeB136RecoveryDrill, summarizeB136Handover, summarizeB136ReleaseNotes, summarizeB136Rollback,
} from '../batch/batch136Tools';
import { loadBatch136Data, type Batch136Data } from './batch136Data';

/** Batch unit 136 admin panels, lazy-loaded: docs and handbook. */
export default function Batch136AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch136Tools;
  const [data, setData] = useState<Batch136Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch136Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { docsRefresh: summarizeB136DocsRefresh(data), launchChecklist: summarizeB136LaunchChecklist(data), readme: summarizeB136Readme(data), handbook: summarizeB136Handbook(data), dailyOps: summarizeB136DailyOps(data), weeklyOps: summarizeB136WeeklyOps(data), incident: summarizeB136Incident(data), backupCheck: summarizeB136BackupCheck(data), recoveryDrill: summarizeB136RecoveryDrill(data), handover: summarizeB136Handover(data), releaseNotes: summarizeB136ReleaseNotes(data), rollback: summarizeB136Rollback(data) } : null), [data]);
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
      {checklistPanel(text.docsRefreshT, fill(text.docsRefreshS, {
        d: panels.docsRefresh.done, t: panels.docsRefresh.total, o: num(panels.docsRefresh.membersTotal), t2: num(panels.docsRefresh.postsTotal),
      }), panels.docsRefresh.steps,
      text.docsRefreshSteps as Record<string, string>, text.docsRefreshNote)}
      {checklistPanel(text.launchChecklistT, fill(text.launchChecklistS, {
        d: panels.launchChecklist.done, t: panels.launchChecklist.total, o: num(panels.launchChecklist.auditTotal), t2: num(panels.launchChecklist.errorsTotal),
      }), panels.launchChecklist.steps,
      text.launchChecklistSteps as Record<string, string>, text.launchChecklistNote)}
      {checklistPanel(text.readmeT, fill(text.readmeS, {
        d: panels.readme.done, t: panels.readme.total, o: num(panels.readme.groupsTotal), t2: num(panels.readme.challengesTotal),
      }), panels.readme.steps,
      text.readmeSteps as Record<string, string>, text.readmeNote)}
      {checklistPanel(text.handbookT, fill(text.handbookS, {
        d: panels.handbook.done, t: panels.handbook.total, o: num(panels.handbook.supportTotal), t2: num(panels.handbook.supportAnswered),
      }), panels.handbook.steps,
      text.handbookSteps as Record<string, string>, text.handbookNote)}
      {checklistPanel(text.dailyOpsT, fill(text.dailyOpsS, {
        d: panels.dailyOps.done, t: panels.dailyOps.total, o: num(panels.dailyOps.errors24h), t2: num(panels.dailyOps.supportOpen),
      }), panels.dailyOps.steps,
      text.dailyOpsSteps as Record<string, string>, text.dailyOpsNote)}
      {checklistPanel(text.weeklyOpsT, fill(text.weeklyOpsS, {
        d: panels.weeklyOps.done, t: panels.weeklyOps.total, o: num(panels.weeklyOps.members7d), t2: num(panels.weeklyOps.posts7d),
      }), panels.weeklyOps.steps,
      text.weeklyOpsSteps as Record<string, string>, text.weeklyOpsNote)}
      {checklistPanel(text.incidentT, fill(text.incidentS, {
        d: panels.incident.done, t: panels.incident.total, o: num(panels.incident.errors7d), t2: num(panels.incident.errors24h),
      }), panels.incident.steps,
      text.incidentSteps as Record<string, string>, text.incidentNote)}
      {checklistPanel(text.backupCheckT, fill(text.backupCheckS, {
        d: panels.backupCheck.done, t: panels.backupCheck.total, o: num(panels.backupCheck.dataExports), t2: num(panels.backupCheck.dataExports30d),
      }), panels.backupCheck.steps,
      text.backupCheckSteps as Record<string, string>, text.backupCheckNote)}
      {checklistPanel(text.recoveryDrillT, fill(text.recoveryDrillS, {
        d: panels.recoveryDrill.done, t: panels.recoveryDrill.total, o: num(panels.recoveryDrill.auditTotal), t2: num(panels.recoveryDrill.errorsTotal),
      }), panels.recoveryDrill.steps,
      text.recoveryDrillSteps as Record<string, string>, text.recoveryDrillNote)}
      {checklistPanel(text.handoverT, fill(text.handoverS, {
        d: panels.handover.done, t: panels.handover.total, o: num(panels.handover.groupsTotal), t2: num(panels.handover.meetupsUpcoming),
      }), panels.handover.steps,
      text.handoverSteps as Record<string, string>, text.handoverNote)}
      {checklistPanel(text.releaseNotesT, fill(text.releaseNotesS, {
        d: panels.releaseNotes.done, t: panels.releaseNotes.total, o: num(panels.releaseNotes.posts30d), t2: num(panels.releaseNotes.comments30d),
      }), panels.releaseNotes.steps,
      text.releaseNotesSteps as Record<string, string>, text.releaseNotesNote)}
      {checklistPanel(text.rollbackT, fill(text.rollbackS, {
        d: panels.rollback.done, t: panels.rollback.total, o: num(panels.rollback.errorsTotal), t2: num(panels.rollback.audit30d),
      }), panels.rollback.steps,
      text.rollbackSteps as Record<string, string>, text.rollbackNote)}
    </section>
  );
}
