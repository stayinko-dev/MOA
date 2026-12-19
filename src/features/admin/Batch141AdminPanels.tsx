import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB141AccountRun, summarizeB141Essential13Run, summarizeB141SignupRun, summarizeB141EmailRun, summarizeB141OnboardingRun, summarizeB141ComposeRun, summarizeB141MeetupRun, summarizeB141MessageRun, summarizeB141ReportRun, summarizeB141BlockRun, summarizeB141LogoutRun, summarizeB141DeletionRun,
} from '../batch/batch141Tools';
import { loadBatch141Data, type Batch141Data } from './batch141Data';

/** Batch unit 141 admin panels, lazy-loaded: real-account run. */
export default function Batch141AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch141Tools;
  const [data, setData] = useState<Batch141Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch141Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { accountRun: summarizeB141AccountRun(data), essential13Run: summarizeB141Essential13Run(data), signupRun: summarizeB141SignupRun(data), emailRun: summarizeB141EmailRun(data), onboardingRun: summarizeB141OnboardingRun(data), composeRun: summarizeB141ComposeRun(data), meetupRun: summarizeB141MeetupRun(data), messageRun: summarizeB141MessageRun(data), reportRun: summarizeB141ReportRun(data), blockRun: summarizeB141BlockRun(data), logoutRun: summarizeB141LogoutRun(data), deletionRun: summarizeB141DeletionRun(data) } : null), [data]);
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
      {checklistPanel(text.accountRunT, fill(text.accountRunS, {
        d: panels.accountRun.done, t: panels.accountRun.total, o: num(panels.accountRun.membersTotal), t2: num(panels.accountRun.posts7d),
      }), panels.accountRun.steps,
      text.accountRunSteps as Record<string, string>, text.accountRunNote)}
      {checklistPanel(text.essential13RunT, fill(text.essential13RunS, {
        d: panels.essential13Run.done, t: panels.essential13Run.total, o: num(panels.essential13Run.onboardingCompleted), t2: num(panels.essential13Run.rsvpsGoing),
      }), panels.essential13Run.steps,
      text.essential13RunSteps as Record<string, string>, text.essential13RunNote)}
      {checklistPanel(text.signupRunT, fill(text.signupRunS, {
        d: panels.signupRun.done, t: panels.signupRun.total, o: num(panels.signupRun.members7d), t2: num(panels.signupRun.members30d),
      }), panels.signupRun.steps,
      text.signupRunSteps as Record<string, string>, text.signupRunNote)}
      {checklistPanel(text.emailRunT, fill(text.emailRunS, {
        d: panels.emailRun.done, t: panels.emailRun.total, o: num(panels.emailRun.members30d), t2: num(panels.emailRun.onboardingCompleted),
      }), panels.emailRun.steps,
      text.emailRunSteps as Record<string, string>, text.emailRunNote)}
      {checklistPanel(text.onboardingRunT, fill(text.onboardingRunS, {
        d: panels.onboardingRun.done, t: panels.onboardingRun.total, o: num(panels.onboardingRun.onboardingCompleted), t2: num(panels.onboardingRun.onboardingSkipped),
      }), panels.onboardingRun.steps,
      text.onboardingRunSteps as Record<string, string>, text.onboardingRunNote)}
      {checklistPanel(text.composeRunT, fill(text.composeRunS, {
        d: panels.composeRun.done, t: panels.composeRun.total, o: num(panels.composeRun.posts7d), t2: num(panels.composeRun.draftPosts),
      }), panels.composeRun.steps,
      text.composeRunSteps as Record<string, string>, text.composeRunNote)}
      {checklistPanel(text.meetupRunT, fill(text.meetupRunS, {
        d: panels.meetupRun.done, t: panels.meetupRun.total, o: num(panels.meetupRun.meetupsUpcoming), t2: num(panels.meetupRun.rsvpsGoing),
      }), panels.meetupRun.steps,
      text.meetupRunSteps as Record<string, string>, text.meetupRunNote)}
      {checklistPanel(text.messageRunT, fill(text.messageRunS, {
        d: panels.messageRun.done, t: panels.messageRun.total, o: num(panels.messageRun.messagesTotal), t2: num(panels.messageRun.messageReplies),
      }), panels.messageRun.steps,
      text.messageRunSteps as Record<string, string>, text.messageRunNote)}
      {checklistPanel(text.reportRunT, fill(text.reportRunS, {
        d: panels.reportRun.done, t: panels.reportRun.total, o: num(panels.reportRun.reportsTotal), t2: num(panels.reportRun.reports30d),
      }), panels.reportRun.steps,
      text.reportRunSteps as Record<string, string>, text.reportRunNote)}
      {checklistPanel(text.blockRunT, fill(text.blockRunS, {
        d: panels.blockRun.done, t: panels.blockRun.total, o: num(panels.blockRun.blocks), t2: num(panels.blockRun.blocks30d),
      }), panels.blockRun.steps,
      text.blockRunSteps as Record<string, string>, text.blockRunNote)}
      {checklistPanel(text.logoutRunT, fill(text.logoutRunS, {
        d: panels.logoutRun.done, t: panels.logoutRun.total, o: num(panels.logoutRun.membersTotal), t2: num(panels.logoutRun.pushCount),
      }), panels.logoutRun.steps,
      text.logoutRunSteps as Record<string, string>, text.logoutRunNote)}
      {checklistPanel(text.deletionRunT, fill(text.deletionRunS, {
        d: panels.deletionRun.done, t: panels.deletionRun.total, o: num(panels.deletionRun.dataExports), t2: num(panels.deletionRun.membersTotal),
      }), panels.deletionRun.steps,
      text.deletionRunSteps as Record<string, string>, text.deletionRunNote)}
    </section>
  );
}
