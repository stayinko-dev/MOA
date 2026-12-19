import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB157VerifyOrderRun, summarizeB157Essential13Run, summarizeB157SignupRun, summarizeB157MailRun, summarizeB157OnboardingRun, summarizeB157PostRun, summarizeB157MeetupRun, summarizeB157MessageRun, summarizeB157ReportRun, summarizeB157BlockRun, summarizeB157LogoutRun, summarizeB157DeleteRun,
} from '../batch/batch157Tools';
import { loadBatch157Data, type Batch157Data } from './batch157Data';

/** Batch unit 157 admin panels, lazy-loaded: verification execution readiness. */
export default function Batch157AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch157Tools;
  const [data, setData] = useState<Batch157Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch157Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { verifyOrderRun: summarizeB157VerifyOrderRun(data), essential13Run: summarizeB157Essential13Run(data), signupRun: summarizeB157SignupRun(data), mailRun: summarizeB157MailRun(data), onboardingRun: summarizeB157OnboardingRun(data), postRun: summarizeB157PostRun(data), meetupRun: summarizeB157MeetupRun(data), messageRun: summarizeB157MessageRun(data), reportRun: summarizeB157ReportRun(data), blockRun: summarizeB157BlockRun(data), logoutRun: summarizeB157LogoutRun(data), deleteRun: summarizeB157DeleteRun(data) } : null), [data]);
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
      {checklistPanel(text.verifyOrderRunT, fill(text.verifyOrderRunS, {
        d: panels.verifyOrderRun.done, t: panels.verifyOrderRun.total, o: num(panels.verifyOrderRun.membersTotal), t2: num(panels.verifyOrderRun.groupsTotal),
      }), panels.verifyOrderRun.steps,
      text.verifyOrderRunSteps as Record<string, string>, text.verifyOrderRunNote)}
      {checklistPanel(text.essential13RunT, fill(text.essential13RunS, {
        d: panels.essential13Run.done, t: panels.essential13Run.total, o: num(panels.essential13Run.membersTotal), t2: num(panels.essential13Run.supportOpen),
      }), panels.essential13Run.steps,
      text.essential13RunSteps as Record<string, string>, text.essential13RunNote)}
      {checklistPanel(text.signupRunT, fill(text.signupRunS, {
        d: panels.signupRun.done, t: panels.signupRun.total, o: num(panels.signupRun.members30d), t2: num(panels.signupRun.members7d),
      }), panels.signupRun.steps,
      text.signupRunSteps as Record<string, string>, text.signupRunNote)}
      {checklistPanel(text.mailRunT, fill(text.mailRunS, {
        d: panels.mailRun.done, t: panels.mailRun.total, o: num(panels.mailRun.onboardingCompleted), t2: num(panels.mailRun.members30d),
      }), panels.mailRun.steps,
      text.mailRunSteps as Record<string, string>, text.mailRunNote)}
      {checklistPanel(text.onboardingRunT, fill(text.onboardingRunS, {
        d: panels.onboardingRun.done, t: panels.onboardingRun.total, o: num(panels.onboardingRun.onboardingCompleted), t2: num(panels.onboardingRun.onboardingSkipped),
      }), panels.onboardingRun.steps,
      text.onboardingRunSteps as Record<string, string>, text.onboardingRunNote)}
      {checklistPanel(text.postRunT, fill(text.postRunS, {
        d: panels.postRun.done, t: panels.postRun.total, o: num(panels.postRun.postsTotal), t2: num(panels.postRun.posts30d),
      }), panels.postRun.steps,
      text.postRunSteps as Record<string, string>, text.postRunNote)}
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
        d: panels.logoutRun.done, t: panels.logoutRun.total, o: num(panels.logoutRun.members7d), t2: num(panels.logoutRun.membersTotal),
      }), panels.logoutRun.steps,
      text.logoutRunSteps as Record<string, string>, text.logoutRunNote)}
      {checklistPanel(text.deleteRunT, fill(text.deleteRunS, {
        d: panels.deleteRun.done, t: panels.deleteRun.total, o: num(panels.deleteRun.dataExports), t2: num(panels.deleteRun.dataExports30d),
      }), panels.deleteRun.steps,
      text.deleteRunSteps as Record<string, string>, text.deleteRunNote)}
    </section>
  );
}
