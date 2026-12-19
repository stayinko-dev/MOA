import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB144BetaRun, summarizeB144BetaInviteRun, summarizeB144BetaNoticeRun, summarizeB144BetaSupportRun, summarizeB144BetaFeedbackRun, summarizeB144BetaMetricsRun, summarizeB144BetaIncidentRun, summarizeB144BetaRetroRun, summarizeB144BetaTransitionRun, summarizeB144BetaScheduleRun, summarizeB144BetaSuccessRun, summarizeB144BetaFailureRun,
} from '../batch/batch144Tools';
import { loadBatch144Data, type Batch144Data } from './batch144Data';

/** Batch unit 143 admin panels, lazy-loaded: beta execution readiness. */
export default function Batch144AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch144Tools;
  const [data, setData] = useState<Batch144Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch144Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { betaRun: summarizeB144BetaRun(data), betaInviteRun: summarizeB144BetaInviteRun(data), betaNoticeRun: summarizeB144BetaNoticeRun(data), betaSupportRun: summarizeB144BetaSupportRun(data), betaFeedbackRun: summarizeB144BetaFeedbackRun(data), betaMetricsRun: summarizeB144BetaMetricsRun(data), betaIncidentRun: summarizeB144BetaIncidentRun(data), betaRetroRun: summarizeB144BetaRetroRun(data), betaTransitionRun: summarizeB144BetaTransitionRun(data), betaScheduleRun: summarizeB144BetaScheduleRun(data), betaSuccessRun: summarizeB144BetaSuccessRun(data), betaFailureRun: summarizeB144BetaFailureRun(data) } : null), [data]);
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
      {checklistPanel(text.betaRunT, fill(text.betaRunS, {
        d: panels.betaRun.done, t: panels.betaRun.total, o: num(panels.betaRun.membersTotal), t2: num(panels.betaRun.members7d),
      }), panels.betaRun.steps,
      text.betaRunSteps as Record<string, string>, text.betaRunNote)}
      {checklistPanel(text.betaInviteRunT, fill(text.betaInviteRunS, {
        d: panels.betaInviteRun.done, t: panels.betaInviteRun.total, o: num(panels.betaInviteRun.referrals), t2: num(panels.betaInviteRun.referrals7d),
      }), panels.betaInviteRun.steps,
      text.betaInviteRunSteps as Record<string, string>, text.betaInviteRunNote)}
      {checklistPanel(text.betaNoticeRunT, fill(text.betaNoticeRunS, {
        d: panels.betaNoticeRun.done, t: panels.betaNoticeRun.total, o: num(panels.betaNoticeRun.notifications30d), t2: num(panels.betaNoticeRun.notificationsUnread30d),
      }), panels.betaNoticeRun.steps,
      text.betaNoticeRunSteps as Record<string, string>, text.betaNoticeRunNote)}
      {checklistPanel(text.betaSupportRunT, fill(text.betaSupportRunS, {
        d: panels.betaSupportRun.done, t: panels.betaSupportRun.total, o: num(panels.betaSupportRun.supportOpen), t2: num(panels.betaSupportRun.supportAnswered),
      }), panels.betaSupportRun.steps,
      text.betaSupportRunSteps as Record<string, string>, text.betaSupportRunNote)}
      {checklistPanel(text.betaFeedbackRunT, fill(text.betaFeedbackRunS, {
        d: panels.betaFeedbackRun.done, t: panels.betaFeedbackRun.total, o: num(panels.betaFeedbackRun.postFeedback), t2: num(panels.betaFeedbackRun.supportTotal),
      }), panels.betaFeedbackRun.steps,
      text.betaFeedbackRunSteps as Record<string, string>, text.betaFeedbackRunNote)}
      {checklistPanel(text.betaMetricsRunT, fill(text.betaMetricsRunS, {
        d: panels.betaMetricsRun.done, t: panels.betaMetricsRun.total, o: num(panels.betaMetricsRun.members30d), t2: num(panels.betaMetricsRun.posts30d),
      }), panels.betaMetricsRun.steps,
      text.betaMetricsRunSteps as Record<string, string>, text.betaMetricsRunNote)}
      {checklistPanel(text.betaIncidentRunT, fill(text.betaIncidentRunS, {
        d: panels.betaIncidentRun.done, t: panels.betaIncidentRun.total, o: num(panels.betaIncidentRun.errors7d), t2: num(panels.betaIncidentRun.errors24h),
      }), panels.betaIncidentRun.steps,
      text.betaIncidentRunSteps as Record<string, string>, text.betaIncidentRunNote)}
      {checklistPanel(text.betaRetroRunT, fill(text.betaRetroRunS, {
        d: panels.betaRetroRun.done, t: panels.betaRetroRun.total, o: num(panels.betaRetroRun.comments30d), t2: num(panels.betaRetroRun.likes30d),
      }), panels.betaRetroRun.steps,
      text.betaRetroRunSteps as Record<string, string>, text.betaRetroRunNote)}
      {checklistPanel(text.betaTransitionRunT, fill(text.betaTransitionRunS, {
        d: panels.betaTransitionRun.done, t: panels.betaTransitionRun.total, o: num(panels.betaTransitionRun.groupsTotal), t2: num(panels.betaTransitionRun.meetupsUpcoming),
      }), panels.betaTransitionRun.steps,
      text.betaTransitionRunSteps as Record<string, string>, text.betaTransitionRunNote)}
      {checklistPanel(text.betaScheduleRunT, fill(text.betaScheduleRunS, {
        d: panels.betaScheduleRun.done, t: panels.betaScheduleRun.total, o: num(panels.betaScheduleRun.meetupsUpcoming), t2: num(panels.betaScheduleRun.challenges30d),
      }), panels.betaScheduleRun.steps,
      text.betaScheduleRunSteps as Record<string, string>, text.betaScheduleRunNote)}
      {checklistPanel(text.betaSuccessRunT, fill(text.betaSuccessRunS, {
        d: panels.betaSuccessRun.done, t: panels.betaSuccessRun.total, o: num(panels.betaSuccessRun.onboardingCompleted), t2: num(panels.betaSuccessRun.rsvpsGoing),
      }), panels.betaSuccessRun.steps,
      text.betaSuccessRunSteps as Record<string, string>, text.betaSuccessRunNote)}
      {checklistPanel(text.betaFailureRunT, fill(text.betaFailureRunS, {
        d: panels.betaFailureRun.done, t: panels.betaFailureRun.total, o: num(panels.betaFailureRun.onboardingSkipped), t2: num(panels.betaFailureRun.reports30d),
      }), panels.betaFailureRun.steps,
      text.betaFailureRunSteps as Record<string, string>, text.betaFailureRunNote)}
    </section>
  );
}
