import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB143DocsUpdate, summarizeB143LaunchChecklist, summarizeB143ReadmeUpdate, summarizeB143FinalGate, summarizeB143BetaGateFinal, summarizeB143FeatureGate, summarizeB143AdminGate, summarizeB143VerificationGate, summarizeB143DecisionGate, summarizeB143OperationsGate, summarizeB143SecurityGate, summarizeB143LaunchJudgment,
} from '../batch/batch143Tools';
import { loadBatch143Data, type Batch143Data } from './batch143Data';

/** Batch unit 143 admin panels, lazy-loaded: docs and final gates. */
export default function Batch143AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch143Tools;
  const [data, setData] = useState<Batch143Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch143Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { docsUpdate: summarizeB143DocsUpdate(data), launchChecklist: summarizeB143LaunchChecklist(data), readmeUpdate: summarizeB143ReadmeUpdate(data), finalGate: summarizeB143FinalGate(data), betaGateFinal: summarizeB143BetaGateFinal(data), featureGate: summarizeB143FeatureGate(data), adminGate: summarizeB143AdminGate(data), verificationGate: summarizeB143VerificationGate(data), decisionGate: summarizeB143DecisionGate(data), operationsGate: summarizeB143OperationsGate(data), securityGate: summarizeB143SecurityGate(data), launchJudgment: summarizeB143LaunchJudgment(data) } : null), [data]);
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
      {checklistPanel(text.docsUpdateT, fill(text.docsUpdateS, {
        d: panels.docsUpdate.done, t: panels.docsUpdate.total, o: num(panels.docsUpdate.membersTotal), t2: num(panels.docsUpdate.postsTotal),
      }), panels.docsUpdate.steps,
      text.docsUpdateSteps as Record<string, string>, text.docsUpdateNote)}
      {checklistPanel(text.launchChecklistT, fill(text.launchChecklistS, {
        d: panels.launchChecklist.done, t: panels.launchChecklist.total, o: num(panels.launchChecklist.auditTotal), t2: num(panels.launchChecklist.errorsTotal),
      }), panels.launchChecklist.steps,
      text.launchChecklistSteps as Record<string, string>, text.launchChecklistNote)}
      {checklistPanel(text.readmeUpdateT, fill(text.readmeUpdateS, {
        d: panels.readmeUpdate.done, t: panels.readmeUpdate.total, o: num(panels.readmeUpdate.groupsTotal), t2: num(panels.readmeUpdate.challengesTotal),
      }), panels.readmeUpdate.steps,
      text.readmeUpdateSteps as Record<string, string>, text.readmeUpdateNote)}
      {checklistPanel(text.finalGateT, fill(text.finalGateS, {
        d: panels.finalGate.done, t: panels.finalGate.total, o: num(panels.finalGate.membersTotal), t2: num(panels.finalGate.auditTotal),
      }), panels.finalGate.steps,
      text.finalGateSteps as Record<string, string>, text.finalGateNote)}
      {checklistPanel(text.betaGateFinalT, fill(text.betaGateFinalS, {
        d: panels.betaGateFinal.done, t: panels.betaGateFinal.total, o: num(panels.betaGateFinal.members7d), t2: num(panels.betaGateFinal.posts7d),
      }), panels.betaGateFinal.steps,
      text.betaGateFinalSteps as Record<string, string>, text.betaGateFinalNote)}
      {checklistPanel(text.featureGateT, fill(text.featureGateS, {
        d: panels.featureGate.done, t: panels.featureGate.total, o: num(panels.featureGate.postsTotal), t2: num(panels.featureGate.meetupsUpcoming),
      }), panels.featureGate.steps,
      text.featureGateSteps as Record<string, string>, text.featureGateNote)}
      {checklistPanel(text.adminGateT, fill(text.adminGateS, {
        d: panels.adminGate.done, t: panels.adminGate.total, o: num(panels.adminGate.auditTotal), t2: num(panels.adminGate.supportOpen),
      }), panels.adminGate.steps,
      text.adminGateSteps as Record<string, string>, text.adminGateNote)}
      {checklistPanel(text.verificationGateT, fill(text.verificationGateS, {
        d: panels.verificationGate.done, t: panels.verificationGate.total, o: num(panels.verificationGate.onboardingCompleted), t2: num(panels.verificationGate.rsvpsGoing),
      }), panels.verificationGate.steps,
      text.verificationGateSteps as Record<string, string>, text.verificationGateNote)}
      {checklistPanel(text.decisionGateT, fill(text.decisionGateS, {
        d: panels.decisionGate.done, t: panels.decisionGate.total, o: num(panels.decisionGate.supportTotal), t2: num(panels.decisionGate.sanctionsTotal),
      }), panels.decisionGate.steps,
      text.decisionGateSteps as Record<string, string>, text.decisionGateNote)}
      {checklistPanel(text.operationsGateT, fill(text.operationsGateS, {
        d: panels.operationsGate.done, t: panels.operationsGate.total, o: num(panels.operationsGate.supportOpen), t2: num(panels.operationsGate.errors24h),
      }), panels.operationsGate.steps,
      text.operationsGateSteps as Record<string, string>, text.operationsGateNote)}
      {checklistPanel(text.securityGateT, fill(text.securityGateS, {
        d: panels.securityGate.done, t: panels.securityGate.total, o: num(panels.securityGate.reportsTotal), t2: num(panels.securityGate.blocks),
      }), panels.securityGate.steps,
      text.securityGateSteps as Record<string, string>, text.securityGateNote)}
      {checklistPanel(text.launchJudgmentT, fill(text.launchJudgmentS, {
        d: panels.launchJudgment.done, t: panels.launchJudgment.total, o: num(panels.launchJudgment.membersTotal), t2: num(panels.launchJudgment.errorsTotal),
      }), panels.launchJudgment.steps,
      text.launchJudgmentSteps as Record<string, string>, text.launchJudgmentNote)}
    </section>
  );
}
