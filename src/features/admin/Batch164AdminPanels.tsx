import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB164LaunchRun, summarizeB164NoticeRun, summarizeB164SupportRun, summarizeB164MetricsRun, summarizeB164IncidentRun, summarizeB164RetroRun, summarizeB164TransitionRun, summarizeB164ScheduleRun, summarizeB164JudgmentRun, summarizeB164GateRun, summarizeB164BetaTransitionRun, summarizeB164LaunchJudgmentRun,
} from '../batch/batch164Tools';
import { loadBatch164Data, type Batch164Data } from './batch164Data';

/** Batch unit 163 admin panels, lazy-loaded: launch execution readiness. */
export default function Batch164AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch164Tools;
  const [data, setData] = useState<Batch164Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch164Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { launchRun: summarizeB164LaunchRun(data), noticeRun: summarizeB164NoticeRun(data), supportRun: summarizeB164SupportRun(data), metricsRun: summarizeB164MetricsRun(data), incidentRun: summarizeB164IncidentRun(data), retroRun: summarizeB164RetroRun(data), transitionRun: summarizeB164TransitionRun(data), scheduleRun: summarizeB164ScheduleRun(data), judgmentRun: summarizeB164JudgmentRun(data), gateRun: summarizeB164GateRun(data), betaTransitionRun: summarizeB164BetaTransitionRun(data), launchJudgmentRun: summarizeB164LaunchJudgmentRun(data) } : null), [data]);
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
      {checklistPanel(text.launchRunT, fill(text.launchRunS, {
        d: panels.launchRun.done, t: panels.launchRun.total, o: num(panels.launchRun.membersTotal), t2: num(panels.launchRun.supportOpen),
      }), panels.launchRun.steps,
      text.launchRunSteps as Record<string, string>, text.launchRunNote)}
      {checklistPanel(text.noticeRunT, fill(text.noticeRunS, {
        d: panels.noticeRun.done, t: panels.noticeRun.total, o: num(panels.noticeRun.challengeAnnouncements), t2: num(panels.noticeRun.groupPinnedPosts),
      }), panels.noticeRun.steps,
      text.noticeRunSteps as Record<string, string>, text.noticeRunNote)}
      {checklistPanel(text.supportRunT, fill(text.supportRunS, {
        d: panels.supportRun.done, t: panels.supportRun.total, o: num(panels.supportRun.supportOpen), t2: num(panels.supportRun.supportTotal),
      }), panels.supportRun.steps,
      text.supportRunSteps as Record<string, string>, text.supportRunNote)}
      {checklistPanel(text.metricsRunT, fill(text.metricsRunS, {
        d: panels.metricsRun.done, t: panels.metricsRun.total, o: num(panels.metricsRun.membersTotal), t2: num(panels.metricsRun.postsTotal),
      }), panels.metricsRun.steps,
      text.metricsRunSteps as Record<string, string>, text.metricsRunNote)}
      {checklistPanel(text.incidentRunT, fill(text.incidentRunS, {
        d: panels.incidentRun.done, t: panels.incidentRun.total, o: num(panels.incidentRun.errors24h), t2: num(panels.incidentRun.supportOpen),
      }), panels.incidentRun.steps,
      text.incidentRunSteps as Record<string, string>, text.incidentRunNote)}
      {checklistPanel(text.retroRunT, fill(text.retroRunS, {
        d: panels.retroRun.done, t: panels.retroRun.total, o: num(panels.retroRun.supportTotal), t2: num(panels.retroRun.reportsTotal),
      }), panels.retroRun.steps,
      text.retroRunSteps as Record<string, string>, text.retroRunNote)}
      {checklistPanel(text.transitionRunT, fill(text.transitionRunS, {
        d: panels.transitionRun.done, t: panels.transitionRun.total, o: num(panels.transitionRun.onboardingCompleted), t2: num(panels.transitionRun.membersTotal),
      }), panels.transitionRun.steps,
      text.transitionRunSteps as Record<string, string>, text.transitionRunNote)}
      {checklistPanel(text.scheduleRunT, fill(text.scheduleRunS, {
        d: panels.scheduleRun.done, t: panels.scheduleRun.total, o: num(panels.scheduleRun.meetupsUpcoming), t2: num(panels.scheduleRun.rsvpsGoing),
      }), panels.scheduleRun.steps,
      text.scheduleRunSteps as Record<string, string>, text.scheduleRunNote)}
      {checklistPanel(text.judgmentRunT, fill(text.judgmentRunS, {
        d: panels.judgmentRun.done, t: panels.judgmentRun.total, o: num(panels.judgmentRun.membersTotal), t2: num(panels.judgmentRun.supportOpen),
      }), panels.judgmentRun.steps,
      text.judgmentRunSteps as Record<string, string>, text.judgmentRunNote)}
      {checklistPanel(text.gateRunT, fill(text.gateRunS, {
        d: panels.gateRun.done, t: panels.gateRun.total, o: num(panels.gateRun.membersTotal), t2: num(panels.gateRun.groupsTotal),
      }), panels.gateRun.steps,
      text.gateRunSteps as Record<string, string>, text.gateRunNote)}
      {checklistPanel(text.betaTransitionRunT, fill(text.betaTransitionRunS, {
        d: panels.betaTransitionRun.done, t: panels.betaTransitionRun.total, o: num(panels.betaTransitionRun.onboardingCompleted), t2: num(panels.betaTransitionRun.posts30d),
      }), panels.betaTransitionRun.steps,
      text.betaTransitionRunSteps as Record<string, string>, text.betaTransitionRunNote)}
      {checklistPanel(text.launchJudgmentRunT, fill(text.launchJudgmentRunS, {
        d: panels.launchJudgmentRun.done, t: panels.launchJudgmentRun.total, o: num(panels.launchJudgmentRun.membersTotal), t2: num(panels.launchJudgmentRun.errorsTotal),
      }), panels.launchJudgmentRun.steps,
      text.launchJudgmentRunSteps as Record<string, string>, text.launchJudgmentRunNote)}
    </section>
  );
}
