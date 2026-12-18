import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB125Retention, summarizeB125Deletion, summarizeB125Archive, summarizeB125Backup, summarizeB125Restore, summarizeB125Audit, summarizeB125Errors, summarizeB125Reports, summarizeB125Sanctions, summarizeB125Messages, summarizeB125Media, summarizeB125Logs,
} from '../batch/batch125Tools';
import { loadBatch125Data, type Batch125Data } from './batch125Data';

/** Batch unit 125 admin panels, lazy-loaded: retention, deletion,
 *  archive, backup, restore and per-table retention checks. */
export default function Batch125AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch125Tools;
  const [data, setData] = useState<Batch125Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch125Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { retention: summarizeB125Retention(data), deletion: summarizeB125Deletion(data), archive: summarizeB125Archive(data), backup: summarizeB125Backup(data), restore: summarizeB125Restore(data), audit: summarizeB125Audit(data), errors: summarizeB125Errors(data), reports: summarizeB125Reports(data), sanctions: summarizeB125Sanctions(data), messages: summarizeB125Messages(data), media: summarizeB125Media(data), logs: summarizeB125Logs(data) } : null), [data]);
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
      {checklistPanel(text.retentionT, fill(text.retentionS, {
        d: panels.retention.done, t: panels.retention.total, o: num(panels.retention.oldRows), t2: num(panels.retention.postsTotal),
      }), panels.retention.steps,
      text.retentionSteps as Record<string, string>, text.retentionNote)}
      {checklistPanel(text.deletionT, fill(text.deletionS, {
        d: panels.deletion.done, t: panels.deletion.total, e: num(panels.deletion.dataExports), m: num(panels.deletion.membersTotal),
      }), panels.deletion.steps,
      text.deletionSteps as Record<string, string>, text.deletionNote)}
      {checklistPanel(text.archiveT, fill(text.archiveS, {
        d: panels.archive.done, t: panels.archive.total, a: num(panels.archive.archivedGroups), g: num(panels.archive.groupsTotal),
      }), panels.archive.steps,
      text.archiveSteps as Record<string, string>, text.archiveNote)}
      {checklistPanel(text.backupT, fill(text.backupS, {
        d: panels.backup.done, t: panels.backup.total, r: num(panels.backup.readableTables), t2: num(panels.backup.probeTotal),
      }), panels.backup.steps,
      text.backupSteps as Record<string, string>, text.backupNote)}
      {checklistPanel(text.restoreT, fill(text.restoreS, {
        d: panels.restore.done, t: panels.restore.total, r: num(panels.restore.readableTables), t2: num(panels.restore.probeTotal),
      }), panels.restore.steps,
      text.restoreSteps as Record<string, string>, text.restoreNote)}
      {checklistPanel(text.auditT, fill(text.auditS, {
        d: panels.audit.done, t: panels.audit.total, o: num(panels.audit.auditOld90), t2: num(panels.audit.auditTotal),
      }), panels.audit.steps,
      text.auditSteps as Record<string, string>, text.auditNote)}
      {checklistPanel(text.errorsT, fill(text.errorsS, {
        d: panels.errors.done, t: panels.errors.total, o: num(panels.errors.errorsOld90), t2: num(panels.errors.errorsTotal),
      }), panels.errors.steps,
      text.errorsSteps as Record<string, string>, text.errorsNote)}
      {checklistPanel(text.reportsT, fill(text.reportsS, {
        d: panels.reports.done, t: panels.reports.total, o: num(panels.reports.reportsOld90), t2: num(panels.reports.reportsTotal),
      }), panels.reports.steps,
      text.reportsSteps as Record<string, string>, text.reportsNote)}
      {checklistPanel(text.sanctionsT, fill(text.sanctionsS, {
        d: panels.sanctions.done, t: panels.sanctions.total, o: num(panels.sanctions.sanctionsOld90), t2: num(panels.sanctions.sanctionsTotal),
      }), panels.sanctions.steps,
      text.sanctionsSteps as Record<string, string>, text.sanctionsNote)}
      {checklistPanel(text.messagesT, fill(text.messagesS, {
        d: panels.messages.done, t: panels.messages.total, o: num(panels.messages.messagesOld90), t2: num(panels.messages.messagesTotal),
      }), panels.messages.steps,
      text.messagesSteps as Record<string, string>, text.messagesNote)}
      {checklistPanel(text.mediaT, fill(text.mediaS, {
        d: panels.media.done, t: panels.media.total, o: num(panels.media.mediaOld90), t2: num(panels.media.mediaTotal),
      }), panels.media.steps,
      text.mediaSteps as Record<string, string>, text.mediaNote)}
      {checklistPanel(text.logsT, fill(text.logsS, {
        d: panels.logs.done, t: panels.logs.total, o: num(panels.logs.oldLogs), t2: num(panels.logs.logsTotal),
      }), panels.logs.steps,
      text.logsSteps as Record<string, string>, text.logsNote)}
    </section>
  );
}
