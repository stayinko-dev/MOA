import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB132DocsRefresh, summarizeB132ChecklistRefresh, summarizeB132ReadmeRefresh, summarizeB132LaunchGate, summarizeB132BetaGate, summarizeB132TermsPlaceholder, summarizeB132PrivacyPlaceholder, summarizeB132BusinessInfo, summarizeB132SupportGate, summarizeB132AgePolicy, summarizeB132RetentionPolicy, summarizeB132RefundPolicy,
} from '../batch/batch132Tools';
import { loadBatch132Data, type Batch132Data } from './batch132Data';

/** Batch unit 132 admin panels, lazy-loaded: docs and launch gates. */
export default function Batch132AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch132Tools;
  const [data, setData] = useState<Batch132Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch132Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { docsRefresh: summarizeB132DocsRefresh(data), checklistRefresh: summarizeB132ChecklistRefresh(data), readmeRefresh: summarizeB132ReadmeRefresh(data), launchGate: summarizeB132LaunchGate(data), betaGate: summarizeB132BetaGate(data), termsPlaceholder: summarizeB132TermsPlaceholder(data), privacyPlaceholder: summarizeB132PrivacyPlaceholder(data), businessInfo: summarizeB132BusinessInfo(data), supportGate: summarizeB132SupportGate(data), agePolicy: summarizeB132AgePolicy(data), retentionPolicy: summarizeB132RetentionPolicy(data), refundPolicy: summarizeB132RefundPolicy(data) } : null), [data]);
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
        d: panels.checklistRefresh.done, t: panels.checklistRefresh.total, o: num(panels.checklistRefresh.groupsTotal), t2: num(panels.checklistRefresh.challengesTotal),
      }), panels.checklistRefresh.steps,
      text.checklistRefreshSteps as Record<string, string>, text.checklistRefreshNote)}
      {checklistPanel(text.readmeRefreshT, fill(text.readmeRefreshS, {
        d: panels.readmeRefresh.done, t: panels.readmeRefresh.total, o: num(panels.readmeRefresh.seedGroups), t2: num(panels.readmeRefresh.seedMeetups),
      }), panels.readmeRefresh.steps,
      text.readmeRefreshSteps as Record<string, string>, text.readmeRefreshNote)}
      {checklistPanel(text.launchGateT, fill(text.launchGateS, {
        d: panels.launchGate.done, t: panels.launchGate.total, o: num(panels.launchGate.auditTotal), t2: num(panels.launchGate.errorsTotal),
      }), panels.launchGate.steps,
      text.launchGateSteps as Record<string, string>, text.launchGateNote)}
      {checklistPanel(text.betaGateT, fill(text.betaGateS, {
        d: panels.betaGate.done, t: panels.betaGate.total, o: num(panels.betaGate.members7d), t2: num(panels.betaGate.posts7d),
      }), panels.betaGate.steps,
      text.betaGateSteps as Record<string, string>, text.betaGateNote)}
      {checklistPanel(text.termsPlaceholderT, fill(text.termsPlaceholderS, {
        d: panels.termsPlaceholder.done, t: panels.termsPlaceholder.total, o: num(panels.termsPlaceholder.termsPlaceholders), t2: num(panels.termsPlaceholder.knownDocs),
      }), panels.termsPlaceholder.steps,
      text.termsPlaceholderSteps as Record<string, string>, text.termsPlaceholderNote)}
      {checklistPanel(text.privacyPlaceholderT, fill(text.privacyPlaceholderS, {
        d: panels.privacyPlaceholder.done, t: panels.privacyPlaceholder.total, o: num(panels.privacyPlaceholder.privacyPlaceholders), t2: num(panels.privacyPlaceholder.knownDocs),
      }), panels.privacyPlaceholder.steps,
      text.privacyPlaceholderSteps as Record<string, string>, text.privacyPlaceholderNote)}
      {checklistPanel(text.businessInfoT, fill(text.businessInfoS, {
        d: panels.businessInfo.done, t: panels.businessInfo.total, o: num(panels.businessInfo.placeholdersTotal), t2: num(panels.businessInfo.knownDocs),
      }), panels.businessInfo.steps,
      text.businessInfoSteps as Record<string, string>, text.businessInfoNote)}
      {checklistPanel(text.supportGateT, fill(text.supportGateS, {
        d: panels.supportGate.done, t: panels.supportGate.total, o: num(panels.supportGate.supportTotal), t2: num(panels.supportGate.supportOpen),
      }), panels.supportGate.steps,
      text.supportGateSteps as Record<string, string>, text.supportGateNote)}
      {checklistPanel(text.agePolicyT, fill(text.agePolicyS, {
        d: panels.agePolicy.done, t: panels.agePolicy.total, o: num(panels.agePolicy.onboardingCompleted), t2: num(panels.agePolicy.membersTotal),
      }), panels.agePolicy.steps,
      text.agePolicySteps as Record<string, string>, text.agePolicyNote)}
      {checklistPanel(text.retentionPolicyT, fill(text.retentionPolicyS, {
        d: panels.retentionPolicy.done, t: panels.retentionPolicy.total, o: num(panels.retentionPolicy.auditOld90), t2: num(panels.retentionPolicy.errorsOld90),
      }), panels.retentionPolicy.steps,
      text.retentionPolicySteps as Record<string, string>, text.retentionPolicyNote)}
      {checklistPanel(text.refundPolicyT, fill(text.refundPolicyS, {
        d: panels.refundPolicy.done, t: panels.refundPolicy.total, o: num(panels.refundPolicy.refundedPayments), t2: num(panels.refundPolicy.paidPayments),
      }), panels.refundPolicy.steps,
      text.refundPolicySteps as Record<string, string>, text.refundPolicyNote)}
    </section>
  );
}
