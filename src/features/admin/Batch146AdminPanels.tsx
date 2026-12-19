import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB146DocsRefresh, summarizeB146ChecklistRefresh, summarizeB146ReadmeRefresh, summarizeB146LaunchRun, summarizeB146LaunchNoticeRun, summarizeB146LaunchSupportRun, summarizeB146LaunchMetricsRun, summarizeB146LaunchIncidentRun, summarizeB146LaunchRetroRun, summarizeB146LaunchTransitionRun, summarizeB146LaunchScheduleRun, summarizeB146LaunchJudgmentRun,
} from '../batch/batch146Tools';
import { loadBatch146Data, type Batch146Data } from './batch146Data';

/** Batch unit 146 admin panels, lazy-loaded: docs refresh and launch execution readiness. */
export default function Batch146AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch146Tools;
  const [data, setData] = useState<Batch146Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch146Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { docsRefresh: summarizeB146DocsRefresh(data), checklistRefresh: summarizeB146ChecklistRefresh(data), readmeRefresh: summarizeB146ReadmeRefresh(data), launchRun: summarizeB146LaunchRun(data), launchNoticeRun: summarizeB146LaunchNoticeRun(data), launchSupportRun: summarizeB146LaunchSupportRun(data), launchMetricsRun: summarizeB146LaunchMetricsRun(data), launchIncidentRun: summarizeB146LaunchIncidentRun(data), launchRetroRun: summarizeB146LaunchRetroRun(data), launchTransitionRun: summarizeB146LaunchTransitionRun(data), launchScheduleRun: summarizeB146LaunchScheduleRun(data), launchJudgmentRun: summarizeB146LaunchJudgmentRun(data) } : null), [data]);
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
      {checklistPanel(text.checklistRefreshT, fill(text.checklistRefreshS, {
        d: panels.checklistRefresh.done, t: panels.checklistRefresh.total, o: num(panels.checklistRefresh.auditTotal), t2: num(panels.checklistRefresh.errorsTotal),
      }), panels.checklistRefresh.steps,
      text.checklistRefreshSteps as Record<string, string>, text.checklistRefreshNote)}
      {checklistPanel(text.readmeRefreshT, fill(text.readmeRefreshS, {
        d: panels.readmeRefresh.done, t: panels.readmeRefresh.total, o: num(panels.readmeRefresh.groupsTotal), t2: num(panels.readmeRefresh.challengesTotal),
      }), panels.readmeRefresh.steps,
      text.readmeRefreshSteps as Record<string, string>, text.readmeRefreshNote)}
      {checklistPanel(text.launchRunT, fill(text.launchRunS, {
        d: panels.launchRun.done, t: panels.launchRun.total, o: num(panels.launchRun.membersTotal), t2: num(panels.launchRun.members7d),
      }), panels.launchRun.steps,
      text.launchRunSteps as Record<string, string>, text.launchRunNote)}
      {checklistPanel(text.launchNoticeRunT, fill(text.launchNoticeRunS, {
        d: panels.launchNoticeRun.done, t: panels.launchNoticeRun.total, o: num(panels.launchNoticeRun.notifications30d), t2: num(panels.launchNoticeRun.notificationsUnread30d),
      }), panels.launchNoticeRun.steps,
      text.launchNoticeRunSteps as Record<string, string>, text.launchNoticeRunNote)}
      {checklistPanel(text.launchSupportRunT, fill(text.launchSupportRunS, {
        d: panels.launchSupportRun.done, t: panels.launchSupportRun.total, o: num(panels.launchSupportRun.supportOpen), t2: num(panels.launchSupportRun.supportAnswered),
      }), panels.launchSupportRun.steps,
      text.launchSupportRunSteps as Record<string, string>, text.launchSupportRunNote)}
      {checklistPanel(text.launchMetricsRunT, fill(text.launchMetricsRunS, {
        d: panels.launchMetricsRun.done, t: panels.launchMetricsRun.total, o: num(panels.launchMetricsRun.members30d), t2: num(panels.launchMetricsRun.posts30d),
      }), panels.launchMetricsRun.steps,
      text.launchMetricsRunSteps as Record<string, string>, text.launchMetricsRunNote)}
      {checklistPanel(text.launchIncidentRunT, fill(text.launchIncidentRunS, {
        d: panels.launchIncidentRun.done, t: panels.launchIncidentRun.total, o: num(panels.launchIncidentRun.errors7d), t2: num(panels.launchIncidentRun.errors24h),
      }), panels.launchIncidentRun.steps,
      text.launchIncidentRunSteps as Record<string, string>, text.launchIncidentRunNote)}
      {checklistPanel(text.launchRetroRunT, fill(text.launchRetroRunS, {
        d: panels.launchRetroRun.done, t: panels.launchRetroRun.total, o: num(panels.launchRetroRun.comments30d), t2: num(panels.launchRetroRun.likes30d),
      }), panels.launchRetroRun.steps,
      text.launchRetroRunSteps as Record<string, string>, text.launchRetroRunNote)}
      {checklistPanel(text.launchTransitionRunT, fill(text.launchTransitionRunS, {
        d: panels.launchTransitionRun.done, t: panels.launchTransitionRun.total, o: num(panels.launchTransitionRun.groupsTotal), t2: num(panels.launchTransitionRun.meetupsUpcoming),
      }), panels.launchTransitionRun.steps,
      text.launchTransitionRunSteps as Record<string, string>, text.launchTransitionRunNote)}
      {checklistPanel(text.launchScheduleRunT, fill(text.launchScheduleRunS, {
        d: panels.launchScheduleRun.done, t: panels.launchScheduleRun.total, o: num(panels.launchScheduleRun.meetupsUpcoming), t2: num(panels.launchScheduleRun.challenges30d),
      }), panels.launchScheduleRun.steps,
      text.launchScheduleRunSteps as Record<string, string>, text.launchScheduleRunNote)}
      {checklistPanel(text.launchJudgmentRunT, fill(text.launchJudgmentRunS, {
        d: panels.launchJudgmentRun.done, t: panels.launchJudgmentRun.total, o: num(panels.launchJudgmentRun.membersTotal), t2: num(panels.launchJudgmentRun.errorsTotal),
      }), panels.launchJudgmentRun.steps,
      text.launchJudgmentRunSteps as Record<string, string>, text.launchJudgmentRunNote)}
    </section>
  );
}
