import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB160BetaRun, summarizeB160InviteRun, summarizeB160NoticeRun, summarizeB160SupportRun, summarizeB160FeedbackRun, summarizeB160MetricsRun, summarizeB160IncidentRun, summarizeB160RetroRun, summarizeB160TransitionRun, summarizeB160ScheduleRun, summarizeB160SuccessRun, summarizeB160FailureRun,
} from '../batch/batch160Tools';
import { loadBatch160Data, type Batch160Data } from './batch160Data';

/** Batch unit 160 admin panels, lazy-loaded: beta execution readiness. */
export default function Batch160AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch160Tools;
  const [data, setData] = useState<Batch160Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch160Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { betaRun: summarizeB160BetaRun(data), inviteRun: summarizeB160InviteRun(data), noticeRun: summarizeB160NoticeRun(data), supportRun: summarizeB160SupportRun(data), feedbackRun: summarizeB160FeedbackRun(data), metricsRun: summarizeB160MetricsRun(data), incidentRun: summarizeB160IncidentRun(data), retroRun: summarizeB160RetroRun(data), transitionRun: summarizeB160TransitionRun(data), scheduleRun: summarizeB160ScheduleRun(data), successRun: summarizeB160SuccessRun(data), failureRun: summarizeB160FailureRun(data) } : null), [data]);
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
        d: panels.betaRun.done, t: panels.betaRun.total, o: num(panels.betaRun.membersTotal), t2: num(panels.betaRun.supportOpen),
      }), panels.betaRun.steps,
      text.betaRunSteps as Record<string, string>, text.betaRunNote)}
      {checklistPanel(text.inviteRunT, fill(text.inviteRunS, {
        d: panels.inviteRun.done, t: panels.inviteRun.total, o: num(panels.inviteRun.referrals), t2: num(panels.inviteRun.referrals30d),
      }), panels.inviteRun.steps,
      text.inviteRunSteps as Record<string, string>, text.inviteRunNote)}
      {checklistPanel(text.noticeRunT, fill(text.noticeRunS, {
        d: panels.noticeRun.done, t: panels.noticeRun.total, o: num(panels.noticeRun.challengeAnnouncements), t2: num(panels.noticeRun.groupPinnedPosts),
      }), panels.noticeRun.steps,
      text.noticeRunSteps as Record<string, string>, text.noticeRunNote)}
      {checklistPanel(text.supportRunT, fill(text.supportRunS, {
        d: panels.supportRun.done, t: panels.supportRun.total, o: num(panels.supportRun.supportOpen), t2: num(panels.supportRun.supportTotal),
      }), panels.supportRun.steps,
      text.supportRunSteps as Record<string, string>, text.supportRunNote)}
      {checklistPanel(text.feedbackRunT, fill(text.feedbackRunS, {
        d: panels.feedbackRun.done, t: panels.feedbackRun.total, o: num(panels.feedbackRun.postFeedback), t2: num(panels.feedbackRun.support30d),
      }), panels.feedbackRun.steps,
      text.feedbackRunSteps as Record<string, string>, text.feedbackRunNote)}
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
      {checklistPanel(text.successRunT, fill(text.successRunS, {
        d: panels.successRun.done, t: panels.successRun.total, o: num(panels.successRun.onboardingCompleted), t2: num(panels.successRun.posts30d),
      }), panels.successRun.steps,
      text.successRunSteps as Record<string, string>, text.successRunNote)}
      {checklistPanel(text.failureRunT, fill(text.failureRunS, {
        d: panels.failureRun.done, t: panels.failureRun.total, o: num(panels.failureRun.errorsTotal), t2: num(panels.failureRun.supportOpen),
      }), panels.failureRun.steps,
      text.failureRunSteps as Record<string, string>, text.failureRunNote)}
    </section>
  );
}
