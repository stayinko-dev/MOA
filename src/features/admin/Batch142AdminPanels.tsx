import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB142LaunchDecision, summarizeB142BusinessInfo, summarizeB142SupportEmail, summarizeB142PrivacyOfficer, summarizeB142SignupAge, summarizeB142Retention, summarizeB142RefundPolicy, summarizeB142SanctionPeriod, summarizeB142Appeal, summarizeB142FollowerDisplay, summarizeB142Domain, summarizeB142SeedFocus,
} from '../batch/batch142Tools';
import { loadBatch142Data, type Batch142Data } from './batch142Data';

/** Batch unit 142 admin panels, lazy-loaded: launch decisions. */
export default function Batch142AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch142Tools;
  const [data, setData] = useState<Batch142Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch142Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { launchDecision: summarizeB142LaunchDecision(data), businessInfo: summarizeB142BusinessInfo(data), supportEmail: summarizeB142SupportEmail(data), privacyOfficer: summarizeB142PrivacyOfficer(data), signupAge: summarizeB142SignupAge(data), retention: summarizeB142Retention(data), refundPolicy: summarizeB142RefundPolicy(data), sanctionPeriod: summarizeB142SanctionPeriod(data), appeal: summarizeB142Appeal(data), followerDisplay: summarizeB142FollowerDisplay(data), domain: summarizeB142Domain(data), seedFocus: summarizeB142SeedFocus(data) } : null), [data]);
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
      {checklistPanel(text.launchDecisionT, fill(text.launchDecisionS, {
        d: panels.launchDecision.done, t: panels.launchDecision.total, o: num(panels.launchDecision.membersTotal), t2: num(panels.launchDecision.auditTotal),
      }), panels.launchDecision.steps,
      text.launchDecisionSteps as Record<string, string>, text.launchDecisionNote)}
      {checklistPanel(text.businessInfoT, fill(text.businessInfoS, {
        d: panels.businessInfo.done, t: panels.businessInfo.total, o: num(panels.businessInfo.supportTotal), t2: num(panels.businessInfo.membersTotal),
      }), panels.businessInfo.steps,
      text.businessInfoSteps as Record<string, string>, text.businessInfoNote)}
      {checklistPanel(text.supportEmailT, fill(text.supportEmailS, {
        d: panels.supportEmail.done, t: panels.supportEmail.total, o: num(panels.supportEmail.supportOpen), t2: num(panels.supportEmail.supportTotal),
      }), panels.supportEmail.steps,
      text.supportEmailSteps as Record<string, string>, text.supportEmailNote)}
      {checklistPanel(text.privacyOfficerT, fill(text.privacyOfficerS, {
        d: panels.privacyOfficer.done, t: panels.privacyOfficer.total, o: num(panels.privacyOfficer.dataExports), t2: num(panels.privacyOfficer.dataExports30d),
      }), panels.privacyOfficer.steps,
      text.privacyOfficerSteps as Record<string, string>, text.privacyOfficerNote)}
      {checklistPanel(text.signupAgeT, fill(text.signupAgeS, {
        d: panels.signupAge.done, t: panels.signupAge.total, o: num(panels.signupAge.onboardingCompleted), t2: num(panels.signupAge.onboardingSkipped),
      }), panels.signupAge.steps,
      text.signupAgeSteps as Record<string, string>, text.signupAgeNote)}
      {checklistPanel(text.retentionT, fill(text.retentionS, {
        d: panels.retention.done, t: panels.retention.total, o: num(panels.retention.auditOld90), t2: num(panels.retention.errorsOld90),
      }), panels.retention.steps,
      text.retentionSteps as Record<string, string>, text.retentionNote)}
      {checklistPanel(text.refundPolicyT, fill(text.refundPolicyS, {
        d: panels.refundPolicy.done, t: panels.refundPolicy.total, o: num(panels.refundPolicy.refundedPayments), t2: num(panels.refundPolicy.paidPayments),
      }), panels.refundPolicy.steps,
      text.refundPolicySteps as Record<string, string>, text.refundPolicyNote)}
      {checklistPanel(text.sanctionPeriodT, fill(text.sanctionPeriodS, {
        d: panels.sanctionPeriod.done, t: panels.sanctionPeriod.total, o: num(panels.sanctionPeriod.sanctionsTotal), t2: num(panels.sanctionPeriod.reportsTotal),
      }), panels.sanctionPeriod.steps,
      text.sanctionPeriodSteps as Record<string, string>, text.sanctionPeriodNote)}
      {checklistPanel(text.appealT, fill(text.appealS, {
        d: panels.appeal.done, t: panels.appeal.total, o: num(panels.appeal.reports30d), t2: num(panels.appeal.sanctionsTotal),
      }), panels.appeal.steps,
      text.appealSteps as Record<string, string>, text.appealNote)}
      {checklistPanel(text.followerDisplayT, fill(text.followerDisplayS, {
        d: panels.followerDisplay.done, t: panels.followerDisplay.total, o: num(panels.followerDisplay.followsTotal), t2: num(panels.followerDisplay.follows30d),
      }), panels.followerDisplay.steps,
      text.followerDisplaySteps as Record<string, string>, text.followerDisplayNote)}
      {checklistPanel(text.domainT, fill(text.domainS, {
        d: panels.domain.done, t: panels.domain.total, o: num(panels.domain.membersTotal), t2: num(panels.domain.groupsTotal),
      }), panels.domain.steps,
      text.domainSteps as Record<string, string>, text.domainNote)}
      {checklistPanel(text.seedFocusT, fill(text.seedFocusS, {
        d: panels.seedFocus.done, t: panels.seedFocus.total, o: num(panels.seedFocus.seedGroups), t2: num(panels.seedFocus.seedMeetups),
      }), panels.seedFocus.steps,
      text.seedFocusSteps as Record<string, string>, text.seedFocusNote)}
    </section>
  );
}
