import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB150FinalGateRun, summarizeB150BetaGateRun, summarizeB150FeatureGateRun, summarizeB150AdminGateRun, summarizeB150VerifyGateRun, summarizeB150DecisionGateRun, summarizeB150OpsGateRun, summarizeB150SecurityGateRun, summarizeB150MonetizationGateRun, summarizeB150LegalGateRun, summarizeB150LaunchGateRun, summarizeB150LaunchJudgmentRun,
} from '../batch/batch150Tools';
import { loadBatch150Data, type Batch150Data } from './batch150Data';

/** Batch unit 150 admin panels, lazy-loaded: gate execution readiness. */
export default function Batch150AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch150Tools;
  const [data, setData] = useState<Batch150Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch150Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { finalGateRun: summarizeB150FinalGateRun(data), betaGateRun: summarizeB150BetaGateRun(data), featureGateRun: summarizeB150FeatureGateRun(data), adminGateRun: summarizeB150AdminGateRun(data), verifyGateRun: summarizeB150VerifyGateRun(data), decisionGateRun: summarizeB150DecisionGateRun(data), opsGateRun: summarizeB150OpsGateRun(data), securityGateRun: summarizeB150SecurityGateRun(data), monetizationGateRun: summarizeB150MonetizationGateRun(data), legalGateRun: summarizeB150LegalGateRun(data), launchGateRun: summarizeB150LaunchGateRun(data), launchJudgmentRun: summarizeB150LaunchJudgmentRun(data) } : null), [data]);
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
      {checklistPanel(text.finalGateRunT, fill(text.finalGateRunS, {
        d: panels.finalGateRun.done, t: panels.finalGateRun.total, o: num(panels.finalGateRun.membersTotal), t2: num(panels.finalGateRun.groupsTotal),
      }), panels.finalGateRun.steps,
      text.finalGateRunSteps as Record<string, string>, text.finalGateRunNote)}
      {checklistPanel(text.betaGateRunT, fill(text.betaGateRunS, {
        d: panels.betaGateRun.done, t: panels.betaGateRun.total, o: num(panels.betaGateRun.membersTotal), t2: num(panels.betaGateRun.supportTotal),
      }), panels.betaGateRun.steps,
      text.betaGateRunSteps as Record<string, string>, text.betaGateRunNote)}
      {checklistPanel(text.featureGateRunT, fill(text.featureGateRunS, {
        d: panels.featureGateRun.done, t: panels.featureGateRun.total, o: num(panels.featureGateRun.postsTotal), t2: num(panels.featureGateRun.meetupsUpcoming),
      }), panels.featureGateRun.steps,
      text.featureGateRunSteps as Record<string, string>, text.featureGateRunNote)}
      {checklistPanel(text.adminGateRunT, fill(text.adminGateRunS, {
        d: panels.adminGateRun.done, t: panels.adminGateRun.total, o: num(panels.adminGateRun.auditTotal), t2: num(panels.adminGateRun.reportsTotal),
      }), panels.adminGateRun.steps,
      text.adminGateRunSteps as Record<string, string>, text.adminGateRunNote)}
      {checklistPanel(text.verifyGateRunT, fill(text.verifyGateRunS, {
        d: panels.verifyGateRun.done, t: panels.verifyGateRun.total, o: num(panels.verifyGateRun.onboardingCompleted), t2: num(panels.verifyGateRun.membersTotal),
      }), panels.verifyGateRun.steps,
      text.verifyGateRunSteps as Record<string, string>, text.verifyGateRunNote)}
      {checklistPanel(text.decisionGateRunT, fill(text.decisionGateRunS, {
        d: panels.decisionGateRun.done, t: panels.decisionGateRun.total, o: num(panels.decisionGateRun.supportTotal), t2: num(panels.decisionGateRun.reportsTotal),
      }), panels.decisionGateRun.steps,
      text.decisionGateRunSteps as Record<string, string>, text.decisionGateRunNote)}
      {checklistPanel(text.opsGateRunT, fill(text.opsGateRunS, {
        d: panels.opsGateRun.done, t: panels.opsGateRun.total, o: num(panels.opsGateRun.supportOpen), t2: num(panels.opsGateRun.errorsTotal),
      }), panels.opsGateRun.steps,
      text.opsGateRunSteps as Record<string, string>, text.opsGateRunNote)}
      {checklistPanel(text.securityGateRunT, fill(text.securityGateRunS, {
        d: panels.securityGateRun.done, t: panels.securityGateRun.total, o: num(panels.securityGateRun.sanctionsTotal), t2: num(panels.securityGateRun.blocks),
      }), panels.securityGateRun.steps,
      text.securityGateRunSteps as Record<string, string>, text.securityGateRunNote)}
      {checklistPanel(text.monetizationGateRunT, fill(text.monetizationGateRunS, {
        d: panels.monetizationGateRun.done, t: panels.monetizationGateRun.total, o: num(panels.monetizationGateRun.premiumPlans), t2: num(panels.monetizationGateRun.paidMeetups),
      }), panels.monetizationGateRun.steps,
      text.monetizationGateRunSteps as Record<string, string>, text.monetizationGateRunNote)}
      {checklistPanel(text.legalGateRunT, fill(text.legalGateRunS, {
        d: panels.legalGateRun.done, t: panels.legalGateRun.total, o: num(panels.legalGateRun.supportTotal), t2: num(panels.legalGateRun.dataExports),
      }), panels.legalGateRun.steps,
      text.legalGateRunSteps as Record<string, string>, text.legalGateRunNote)}
      {checklistPanel(text.launchGateRunT, fill(text.launchGateRunS, {
        d: panels.launchGateRun.done, t: panels.launchGateRun.total, o: num(panels.launchGateRun.membersTotal), t2: num(panels.launchGateRun.groupsTotal),
      }), panels.launchGateRun.steps,
      text.launchGateRunSteps as Record<string, string>, text.launchGateRunNote)}
      {checklistPanel(text.launchJudgmentRunT, fill(text.launchJudgmentRunS, {
        d: panels.launchJudgmentRun.done, t: panels.launchJudgmentRun.total, o: num(panels.launchJudgmentRun.membersTotal), t2: num(panels.launchJudgmentRun.supportOpen),
      }), panels.launchJudgmentRun.steps,
      text.launchJudgmentRunSteps as Record<string, string>, text.launchJudgmentRunNote)}
    </section>
  );
}
