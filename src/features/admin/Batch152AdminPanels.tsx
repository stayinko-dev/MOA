import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB152DocsRefresh, summarizeB152DataQualityRun, summarizeB152DuplicateRun, summarizeB152InactiveRun, summarizeB152DormantRun, summarizeB152ExpiryRun, summarizeB152OldContentRun, summarizeB152RetentionRun, summarizeB152DeletionRun, summarizeB152BackupRun, summarizeB152RestoreRun, summarizeB152TableRetentionRun,
} from '../batch/batch152Tools';
import { loadBatch152Data, type Batch152Data } from './batch152Data';

/** Batch unit 152 admin panels, lazy-loaded: data execution readiness. */
export default function Batch152AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch152Tools;
  const [data, setData] = useState<Batch152Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch152Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { docsRefresh: summarizeB152DocsRefresh(data), dataQualityRun: summarizeB152DataQualityRun(data), duplicateRun: summarizeB152DuplicateRun(data), inactiveRun: summarizeB152InactiveRun(data), dormantRun: summarizeB152DormantRun(data), expiryRun: summarizeB152ExpiryRun(data), oldContentRun: summarizeB152OldContentRun(data), retentionRun: summarizeB152RetentionRun(data), deletionRun: summarizeB152DeletionRun(data), backupRun: summarizeB152BackupRun(data), restoreRun: summarizeB152RestoreRun(data), tableRetentionRun: summarizeB152TableRetentionRun(data) } : null), [data]);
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
        d: panels.docsRefresh.done, t: panels.docsRefresh.total, o: num(panels.docsRefresh.membersTotal), t2: num(panels.docsRefresh.groupsTotal),
      }), panels.docsRefresh.steps,
      text.docsRefreshSteps as Record<string, string>, text.docsRefreshNote)}
      {checklistPanel(text.dataQualityRunT, fill(text.dataQualityRunS, {
        d: panels.dataQualityRun.done, t: panels.dataQualityRun.total, o: num(panels.dataQualityRun.profilesWithAvatar), t2: num(panels.dataQualityRun.profilesWithCity),
      }), panels.dataQualityRun.steps,
      text.dataQualityRunSteps as Record<string, string>, text.dataQualityRunNote)}
      {checklistPanel(text.duplicateRunT, fill(text.duplicateRunS, {
        d: panels.duplicateRun.done, t: panels.duplicateRun.total, o: num(panels.duplicateRun.groupsTotal), t2: num(panels.duplicateRun.seedGroups),
      }), panels.duplicateRun.steps,
      text.duplicateRunSteps as Record<string, string>, text.duplicateRunNote)}
      {checklistPanel(text.inactiveRunT, fill(text.inactiveRunS, {
        d: panels.inactiveRun.done, t: panels.inactiveRun.total, o: num(panels.inactiveRun.membersTotal), t2: num(panels.inactiveRun.members30d),
      }), panels.inactiveRun.steps,
      text.inactiveRunSteps as Record<string, string>, text.inactiveRunNote)}
      {checklistPanel(text.dormantRunT, fill(text.dormantRunS, {
        d: panels.dormantRun.done, t: panels.dormantRun.total, o: num(panels.dormantRun.profilesOld90), t2: num(panels.dormantRun.membersTotal),
      }), panels.dormantRun.steps,
      text.dormantRunSteps as Record<string, string>, text.dormantRunNote)}
      {checklistPanel(text.expiryRunT, fill(text.expiryRunS, {
        d: panels.expiryRun.done, t: panels.expiryRun.total, o: num(panels.expiryRun.meetupsPast), t2: num(panels.expiryRun.challengesEnded),
      }), panels.expiryRun.steps,
      text.expiryRunSteps as Record<string, string>, text.expiryRunNote)}
      {checklistPanel(text.oldContentRunT, fill(text.oldContentRunS, {
        d: panels.oldContentRun.done, t: panels.oldContentRun.total, o: num(panels.oldContentRun.postsOld90), t2: num(panels.oldContentRun.commentsOld90),
      }), panels.oldContentRun.steps,
      text.oldContentRunSteps as Record<string, string>, text.oldContentRunNote)}
      {checklistPanel(text.retentionRunT, fill(text.retentionRunS, {
        d: panels.retentionRun.done, t: panels.retentionRun.total, o: num(panels.retentionRun.notificationsOld90), t2: num(panels.retentionRun.auditOld90),
      }), panels.retentionRun.steps,
      text.retentionRunSteps as Record<string, string>, text.retentionRunNote)}
      {checklistPanel(text.deletionRunT, fill(text.deletionRunS, {
        d: panels.deletionRun.done, t: panels.deletionRun.total, o: num(panels.deletionRun.dataExports), t2: num(panels.deletionRun.dataExports30d),
      }), panels.deletionRun.steps,
      text.deletionRunSteps as Record<string, string>, text.deletionRunNote)}
      {checklistPanel(text.backupRunT, fill(text.backupRunS, {
        d: panels.backupRun.done, t: panels.backupRun.total, o: num(panels.backupRun.mediaTotal), t2: num(panels.backupRun.mediaOld90),
      }), panels.backupRun.steps,
      text.backupRunSteps as Record<string, string>, text.backupRunNote)}
      {checklistPanel(text.restoreRunT, fill(text.restoreRunS, {
        d: panels.restoreRun.done, t: panels.restoreRun.total, o: num(panels.restoreRun.auditTotal), t2: num(panels.restoreRun.supportTotal),
      }), panels.restoreRun.steps,
      text.restoreRunSteps as Record<string, string>, text.restoreRunNote)}
      {checklistPanel(text.tableRetentionRunT, fill(text.tableRetentionRunS, {
        d: panels.tableRetentionRun.done, t: panels.tableRetentionRun.total, o: num(panels.tableRetentionRun.messagesOld90), t2: num(panels.tableRetentionRun.mediaOld90),
      }), panels.tableRetentionRun.steps,
      text.tableRetentionRunSteps as Record<string, string>, text.tableRetentionRunNote)}
    </section>
  );
}
