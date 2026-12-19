import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB135BetaOps, summarizeB135BetaInvite, summarizeB135BetaFeedback, summarizeB135BetaSupport, summarizeB135BetaIncident, summarizeB135BetaMetrics, summarizeB135BetaSuccess, summarizeB135BetaFailure, summarizeB135BetaTransition, summarizeB135BetaSchedule, summarizeB135BetaNotice, summarizeB135BetaRetro,
} from '../batch/batch135Tools';
import { loadBatch135Data, type Batch135Data } from './batch135Data';

/** Batch unit 135 admin panels, lazy-loaded: beta operations readiness. */
export default function Batch135AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch135Tools;
  const [data, setData] = useState<Batch135Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch135Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { betaOps: summarizeB135BetaOps(data), betaInvite: summarizeB135BetaInvite(data), betaFeedback: summarizeB135BetaFeedback(data), betaSupport: summarizeB135BetaSupport(data), betaIncident: summarizeB135BetaIncident(data), betaMetrics: summarizeB135BetaMetrics(data), betaSuccess: summarizeB135BetaSuccess(data), betaFailure: summarizeB135BetaFailure(data), betaTransition: summarizeB135BetaTransition(data), betaSchedule: summarizeB135BetaSchedule(data), betaNotice: summarizeB135BetaNotice(data), betaRetro: summarizeB135BetaRetro(data) } : null), [data]);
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
      {checklistPanel(text.betaOpsT, fill(text.betaOpsS, {
        d: panels.betaOps.done, t: panels.betaOps.total, o: num(panels.betaOps.membersTotal), t2: num(panels.betaOps.members7d),
      }), panels.betaOps.steps,
      text.betaOpsSteps as Record<string, string>, text.betaOpsNote)}
      {checklistPanel(text.betaInviteT, fill(text.betaInviteS, {
        d: panels.betaInvite.done, t: panels.betaInvite.total, o: num(panels.betaInvite.referrals), t2: num(panels.betaInvite.referrals7d),
      }), panels.betaInvite.steps,
      text.betaInviteSteps as Record<string, string>, text.betaInviteNote)}
      {checklistPanel(text.betaFeedbackT, fill(text.betaFeedbackS, {
        d: panels.betaFeedback.done, t: panels.betaFeedback.total, o: num(panels.betaFeedback.postFeedback), t2: num(panels.betaFeedback.supportTotal),
      }), panels.betaFeedback.steps,
      text.betaFeedbackSteps as Record<string, string>, text.betaFeedbackNote)}
      {checklistPanel(text.betaSupportT, fill(text.betaSupportS, {
        d: panels.betaSupport.done, t: panels.betaSupport.total, o: num(panels.betaSupport.supportOpen), t2: num(panels.betaSupport.supportAnswered),
      }), panels.betaSupport.steps,
      text.betaSupportSteps as Record<string, string>, text.betaSupportNote)}
      {checklistPanel(text.betaIncidentT, fill(text.betaIncidentS, {
        d: panels.betaIncident.done, t: panels.betaIncident.total, o: num(panels.betaIncident.errors7d), t2: num(panels.betaIncident.errors24h),
      }), panels.betaIncident.steps,
      text.betaIncidentSteps as Record<string, string>, text.betaIncidentNote)}
      {checklistPanel(text.betaMetricsT, fill(text.betaMetricsS, {
        d: panels.betaMetrics.done, t: panels.betaMetrics.total, o: num(panels.betaMetrics.members30d), t2: num(panels.betaMetrics.posts30d),
      }), panels.betaMetrics.steps,
      text.betaMetricsSteps as Record<string, string>, text.betaMetricsNote)}
      {checklistPanel(text.betaSuccessT, fill(text.betaSuccessS, {
        d: panels.betaSuccess.done, t: panels.betaSuccess.total, o: num(panels.betaSuccess.onboardingCompleted), t2: num(panels.betaSuccess.rsvpsGoing),
      }), panels.betaSuccess.steps,
      text.betaSuccessSteps as Record<string, string>, text.betaSuccessNote)}
      {checklistPanel(text.betaFailureT, fill(text.betaFailureS, {
        d: panels.betaFailure.done, t: panels.betaFailure.total, o: num(panels.betaFailure.onboardingSkipped), t2: num(panels.betaFailure.reports30d),
      }), panels.betaFailure.steps,
      text.betaFailureSteps as Record<string, string>, text.betaFailureNote)}
      {checklistPanel(text.betaTransitionT, fill(text.betaTransitionS, {
        d: panels.betaTransition.done, t: panels.betaTransition.total, o: num(panels.betaTransition.groupsTotal), t2: num(panels.betaTransition.meetupsUpcoming),
      }), panels.betaTransition.steps,
      text.betaTransitionSteps as Record<string, string>, text.betaTransitionNote)}
      {checklistPanel(text.betaScheduleT, fill(text.betaScheduleS, {
        d: panels.betaSchedule.done, t: panels.betaSchedule.total, o: num(panels.betaSchedule.meetupsUpcoming), t2: num(panels.betaSchedule.challenges30d),
      }), panels.betaSchedule.steps,
      text.betaScheduleSteps as Record<string, string>, text.betaScheduleNote)}
      {checklistPanel(text.betaNoticeT, fill(text.betaNoticeS, {
        d: panels.betaNotice.done, t: panels.betaNotice.total, o: num(panels.betaNotice.notifications30d), t2: num(panels.betaNotice.notificationsUnread30d),
      }), panels.betaNotice.steps,
      text.betaNoticeSteps as Record<string, string>, text.betaNoticeNote)}
      {checklistPanel(text.betaRetroT, fill(text.betaRetroS, {
        d: panels.betaRetro.done, t: panels.betaRetro.total, o: num(panels.betaRetro.comments30d), t2: num(panels.betaRetro.likes30d),
      }), panels.betaRetro.steps,
      text.betaRetroSteps as Record<string, string>, text.betaRetroNote)}
    </section>
  );
}
