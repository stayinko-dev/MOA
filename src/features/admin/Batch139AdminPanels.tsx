import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB139SignupVars, summarizeB139EmailVerifyVars, summarizeB139LoginVars, summarizeB139OnboardingVars, summarizeB139HomeVars, summarizeB139ComposeVars, summarizeB139MeetupVars, summarizeB139MessageVars, summarizeB139ReportBlockVars, summarizeB139NotificationVars, summarizeB139LogoutVars, summarizeB139AccountDeleteVars,
} from '../batch/batch139Tools';
import { loadBatch139Data, type Batch139Data } from './batch139Data';

/** Batch unit 139 admin panels, lazy-loaded: signup-to-logout variables. */
export default function Batch139AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch139Tools;
  const [data, setData] = useState<Batch139Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch139Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { signupVars: summarizeB139SignupVars(data), emailVerifyVars: summarizeB139EmailVerifyVars(data), loginVars: summarizeB139LoginVars(data), onboardingVars: summarizeB139OnboardingVars(data), homeVars: summarizeB139HomeVars(data), composeVars: summarizeB139ComposeVars(data), meetupVars: summarizeB139MeetupVars(data), messageVars: summarizeB139MessageVars(data), reportBlockVars: summarizeB139ReportBlockVars(data), notificationVars: summarizeB139NotificationVars(data), logoutVars: summarizeB139LogoutVars(data), accountDeleteVars: summarizeB139AccountDeleteVars(data) } : null), [data]);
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
      {checklistPanel(text.signupVarsT, fill(text.signupVarsS, {
        d: panels.signupVars.done, t: panels.signupVars.total, o: num(panels.signupVars.members7d), t2: num(panels.signupVars.membersTotal),
      }), panels.signupVars.steps,
      text.signupVarsSteps as Record<string, string>, text.signupVarsNote)}
      {checklistPanel(text.emailVerifyVarsT, fill(text.emailVerifyVarsS, {
        d: panels.emailVerifyVars.done, t: panels.emailVerifyVars.total, o: num(panels.emailVerifyVars.members30d), t2: num(panels.emailVerifyVars.onboardingCompleted),
      }), panels.emailVerifyVars.steps,
      text.emailVerifyVarsSteps as Record<string, string>, text.emailVerifyVarsNote)}
      {checklistPanel(text.loginVarsT, fill(text.loginVarsS, {
        d: panels.loginVars.done, t: panels.loginVars.total, o: num(panels.loginVars.members7d), t2: num(panels.loginVars.errors7d),
      }), panels.loginVars.steps,
      text.loginVarsSteps as Record<string, string>, text.loginVarsNote)}
      {checklistPanel(text.onboardingVarsT, fill(text.onboardingVarsS, {
        d: panels.onboardingVars.done, t: panels.onboardingVars.total, o: num(panels.onboardingVars.onboardingCompleted), t2: num(panels.onboardingVars.onboardingSkipped),
      }), panels.onboardingVars.steps,
      text.onboardingVarsSteps as Record<string, string>, text.onboardingVarsNote)}
      {checklistPanel(text.homeVarsT, fill(text.homeVarsS, {
        d: panels.homeVars.done, t: panels.homeVars.total, o: num(panels.homeVars.posts7d), t2: num(panels.homeVars.meetupsUpcoming),
      }), panels.homeVars.steps,
      text.homeVarsSteps as Record<string, string>, text.homeVarsNote)}
      {checklistPanel(text.composeVarsT, fill(text.composeVarsS, {
        d: panels.composeVars.done, t: panels.composeVars.total, o: num(panels.composeVars.posts7d), t2: num(panels.composeVars.draftPosts),
      }), panels.composeVars.steps,
      text.composeVarsSteps as Record<string, string>, text.composeVarsNote)}
      {checklistPanel(text.meetupVarsT, fill(text.meetupVarsS, {
        d: panels.meetupVars.done, t: panels.meetupVars.total, o: num(panels.meetupVars.meetupsUpcoming), t2: num(panels.meetupVars.rsvpsGoing),
      }), panels.meetupVars.steps,
      text.meetupVarsSteps as Record<string, string>, text.meetupVarsNote)}
      {checklistPanel(text.messageVarsT, fill(text.messageVarsS, {
        d: panels.messageVars.done, t: panels.messageVars.total, o: num(panels.messageVars.messagesTotal), t2: num(panels.messageVars.messageReplies),
      }), panels.messageVars.steps,
      text.messageVarsSteps as Record<string, string>, text.messageVarsNote)}
      {checklistPanel(text.reportBlockVarsT, fill(text.reportBlockVarsS, {
        d: panels.reportBlockVars.done, t: panels.reportBlockVars.total, o: num(panels.reportBlockVars.reportsTotal), t2: num(panels.reportBlockVars.blocks),
      }), panels.reportBlockVars.steps,
      text.reportBlockVarsSteps as Record<string, string>, text.reportBlockVarsNote)}
      {checklistPanel(text.notificationVarsT, fill(text.notificationVarsS, {
        d: panels.notificationVars.done, t: panels.notificationVars.total, o: num(panels.notificationVars.notificationsTotal), t2: num(panels.notificationVars.notificationsUnread30d),
      }), panels.notificationVars.steps,
      text.notificationVarsSteps as Record<string, string>, text.notificationVarsNote)}
      {checklistPanel(text.logoutVarsT, fill(text.logoutVarsS, {
        d: panels.logoutVars.done, t: panels.logoutVars.total, o: num(panels.logoutVars.membersTotal), t2: num(panels.logoutVars.pushCount),
      }), panels.logoutVars.steps,
      text.logoutVarsSteps as Record<string, string>, text.logoutVarsNote)}
      {checklistPanel(text.accountDeleteVarsT, fill(text.accountDeleteVarsS, {
        d: panels.accountDeleteVars.done, t: panels.accountDeleteVars.total, o: num(panels.accountDeleteVars.dataExports), t2: num(panels.accountDeleteVars.membersTotal),
      }), panels.accountDeleteVars.steps,
      text.accountDeleteVarsSteps as Record<string, string>, text.accountDeleteVarsNote)}
    </section>
  );
}
