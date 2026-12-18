import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB131VerifyOrder, summarizeB131SignupVerify, summarizeB131MailVerify, summarizeB131OnboardingVerify, summarizeB131PostVerify, summarizeB131MeetupVerify, summarizeB131ChallengeVerify, summarizeB131MessageVerify, summarizeB131ReportVerify, summarizeB131BlockVerify, summarizeB131DeleteVerify, summarizeB131AdminVerify,
} from '../batch/batch131Tools';
import { loadBatch131Data, type Batch131Data } from './batch131Data';

/** Batch unit 131 admin panels, lazy-loaded: verification prep. */
export default function Batch131AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch131Tools;
  const [data, setData] = useState<Batch131Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch131Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { verifyOrder: summarizeB131VerifyOrder(data), signupVerify: summarizeB131SignupVerify(data), mailVerify: summarizeB131MailVerify(data), onboardingVerify: summarizeB131OnboardingVerify(data), postVerify: summarizeB131PostVerify(data), meetupVerify: summarizeB131MeetupVerify(data), challengeVerify: summarizeB131ChallengeVerify(data), messageVerify: summarizeB131MessageVerify(data), reportVerify: summarizeB131ReportVerify(data), blockVerify: summarizeB131BlockVerify(data), deleteVerify: summarizeB131DeleteVerify(data), adminVerify: summarizeB131AdminVerify(data) } : null), [data]);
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
      {checklistPanel(text.verifyOrderT, fill(text.verifyOrderS, {
        d: panels.verifyOrder.done, t: panels.verifyOrder.total, o: num(panels.verifyOrder.membersTotal), t2: num(panels.verifyOrder.posts30d),
      }), panels.verifyOrder.steps,
      text.verifyOrderSteps as Record<string, string>, text.verifyOrderNote)}
      {checklistPanel(text.signupVerifyT, fill(text.signupVerifyS, {
        d: panels.signupVerify.done, t: panels.signupVerify.total, o: num(panels.signupVerify.members7d), t2: num(panels.signupVerify.membersTotal),
      }), panels.signupVerify.steps,
      text.signupVerifySteps as Record<string, string>, text.signupVerifyNote)}
      {checklistPanel(text.mailVerifyT, fill(text.mailVerifyS, {
        d: panels.mailVerify.done, t: panels.mailVerify.total, o: num(panels.mailVerify.members30d), t2: num(panels.mailVerify.onboardingCompleted),
      }), panels.mailVerify.steps,
      text.mailVerifySteps as Record<string, string>, text.mailVerifyNote)}
      {checklistPanel(text.onboardingVerifyT, fill(text.onboardingVerifyS, {
        d: panels.onboardingVerify.done, t: panels.onboardingVerify.total, o: num(panels.onboardingVerify.onboardingCompleted), t2: num(panels.onboardingVerify.onboardingSkipped),
      }), panels.onboardingVerify.steps,
      text.onboardingVerifySteps as Record<string, string>, text.onboardingVerifyNote)}
      {checklistPanel(text.postVerifyT, fill(text.postVerifyS, {
        d: panels.postVerify.done, t: panels.postVerify.total, o: num(panels.postVerify.posts7d), t2: num(panels.postVerify.posts30d),
      }), panels.postVerify.steps,
      text.postVerifySteps as Record<string, string>, text.postVerifyNote)}
      {checklistPanel(text.meetupVerifyT, fill(text.meetupVerifyS, {
        d: panels.meetupVerify.done, t: panels.meetupVerify.total, o: num(panels.meetupVerify.meetupsUpcoming), t2: num(panels.meetupVerify.rsvpsGoing),
      }), panels.meetupVerify.steps,
      text.meetupVerifySteps as Record<string, string>, text.meetupVerifyNote)}
      {checklistPanel(text.challengeVerifyT, fill(text.challengeVerifyS, {
        d: panels.challengeVerify.done, t: panels.challengeVerify.total, o: num(panels.challengeVerify.challengesTotal), t2: num(panels.challengeVerify.challenges30d),
      }), panels.challengeVerify.steps,
      text.challengeVerifySteps as Record<string, string>, text.challengeVerifyNote)}
      {checklistPanel(text.messageVerifyT, fill(text.messageVerifyS, {
        d: panels.messageVerify.done, t: panels.messageVerify.total, o: num(panels.messageVerify.messagesTotal), t2: num(panels.messageVerify.messageReplies),
      }), panels.messageVerify.steps,
      text.messageVerifySteps as Record<string, string>, text.messageVerifyNote)}
      {checklistPanel(text.reportVerifyT, fill(text.reportVerifyS, {
        d: panels.reportVerify.done, t: panels.reportVerify.total, o: num(panels.reportVerify.reportsTotal), t2: num(panels.reportVerify.reports30d),
      }), panels.reportVerify.steps,
      text.reportVerifySteps as Record<string, string>, text.reportVerifyNote)}
      {checklistPanel(text.blockVerifyT, fill(text.blockVerifyS, {
        d: panels.blockVerify.done, t: panels.blockVerify.total, o: num(panels.blockVerify.blocks), t2: num(panels.blockVerify.sanctionsTotal),
      }), panels.blockVerify.steps,
      text.blockVerifySteps as Record<string, string>, text.blockVerifyNote)}
      {checklistPanel(text.deleteVerifyT, fill(text.deleteVerifyS, {
        d: panels.deleteVerify.done, t: panels.deleteVerify.total, o: num(panels.deleteVerify.dataExports), t2: num(panels.deleteVerify.membersTotal),
      }), panels.deleteVerify.steps,
      text.deleteVerifySteps as Record<string, string>, text.deleteVerifyNote)}
      {checklistPanel(text.adminVerifyT, fill(text.adminVerifyS, {
        d: panels.adminVerify.done, t: panels.adminVerify.total, o: num(panels.adminVerify.auditTotal), t2: num(panels.adminVerify.errorsTotal),
      }), panels.adminVerify.steps,
      text.adminVerifySteps as Record<string, string>, text.adminVerifyNote)}
    </section>
  );
}
