import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB119Accessibility,
  summarizeB119AnalyticsDict,
  summarizeB119Experiments,
  summarizeB119FeatureFlags,
  summarizeB119FinalVerdict,
  summarizeB119Handover,
  summarizeB119Performance,
  summarizeB119PrivacyImpact,
  summarizeB119ReleaseNotes,
  summarizeB119Rollback,
  summarizeB119Security,
  summarizeB119VersionMgmt,
} from '../batch/batch119Tools';
import { loadBatch119Data, type Batch119Data } from './batch119Data';

/**
 * Batch unit 119 admin panels, lazy-loaded out of the admin chunk:
 * launch-gate closing round 6 (handover, release notes, version
 * management, rollback, feature flags, experiments, analytics
 * dictionary, privacy impact, accessibility / performance /
 * security launch checks, final launch verdict).
 */
export default function Batch119AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch119Tools;
  const [data, setData] = useState<Batch119Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch119Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const panels = useMemo(() => (data ? {
    handover: summarizeB119Handover(data),
    notes: summarizeB119ReleaseNotes(data),
    version: summarizeB119VersionMgmt(data),
    rollback: summarizeB119Rollback(data),
    flags: summarizeB119FeatureFlags(data),
    experiments: summarizeB119Experiments(data),
    dict: summarizeB119AnalyticsDict(data),
    privacy: summarizeB119PrivacyImpact(data),
    a11y: summarizeB119Accessibility(data),
    perf: summarizeB119Performance(data),
    security: summarizeB119Security(data),
    verdict: summarizeB119FinalVerdict(data),
  } : null), [data]);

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
  const level = (value: string | null) => (
    value === null ? text.unknown
      : (text.levels as Record<string, string>)[value] ?? value);

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      {note(text.body)}

      {checklistPanel(text.handoverT, fill(text.handoverS, {
        d: panels.handover.done, t: panels.handover.total,
        h: panels.handover.handbookDone, a: num(panels.handover.auditRows),
      }), panels.handover.steps,
      text.handoverSteps as Record<string, string>, text.handoverNote)}

      {checklistPanel(text.notesT, fill(text.notesS, {
        d: panels.notes.done, t: panels.notes.total,
        v: num(panels.notes.versions),
        lv: panels.notes.latestVersion ?? text.unknown,
      }), panels.notes.steps,
      text.notesSteps as Record<string, string>, text.notesNote)}

      {checklistPanel(text.versionT, fill(text.versionS, {
        d: panels.version.done, t: panels.version.total,
        v: num(panels.version.versions),
      }), panels.version.steps,
      text.versionSteps as Record<string, string>, text.versionNote)}

      {checklistPanel(text.rollbackT, fill(text.rollbackS, {
        d: panels.rollback.done, t: panels.rollback.total,
        m: panels.rollback.masterReady, b: panels.rollback.masterBlocked,
        l: level(panels.rollback.level), e: num(panels.rollback.errors24h),
      }), panels.rollback.steps,
      text.rollbackSteps as Record<string, string>, text.rollbackNote)}

      {checklistPanel(text.flagsT, fill(text.flagsS, {
        d: panels.flags.done, t: panels.flags.total,
        r: panels.flags.readable, p: panels.flags.probes,
      }), panels.flags.steps,
      text.flagsSteps as Record<string, string>, text.flagsNote)}

      {checklistPanel(text.experimentsT, fill(text.experimentsS, {
        d: panels.experiments.done, t: panels.experiments.total,
        m: num(panels.experiments.members30d),
        p: num(panels.experiments.posts30d),
        v: num(panels.experiments.volume30d),
      }), panels.experiments.steps,
      text.experimentsSteps as Record<string, string>,
      text.experimentsNote)}

      {checklistPanel(text.dictT, fill(text.dictS, {
        d: panels.dict.done, t: panels.dict.total,
        m: num(panels.dict.membersTotal), p: num(panels.dict.postsTotal),
        c: num(panels.dict.comments30d), l: num(panels.dict.likes30d),
      }), panels.dict.steps,
      text.dictSteps as Record<string, string>, text.dictNote)}

      {checklistPanel(text.privacyT, fill(text.privacyS, {
        d: panels.privacy.done, t: panels.privacy.total,
        p: num(panels.privacy.placeholders),
        u: panels.privacy.unknownPages,
        e: num(panels.privacy.exports), b: num(panels.privacy.blocks),
      }), panels.privacy.steps,
      text.privacySteps as Record<string, string>, text.privacyNote)}

      {checklistPanel(text.a11yT, fill(text.a11yS, {
        d: panels.a11y.done, t: panels.a11y.total,
        c: num(panels.a11y.onboardingCompleted),
        s: num(panels.a11y.onboardingSkipped),
      }), panels.a11y.steps,
      text.a11ySteps as Record<string, string>, text.a11yNote)}

      {checklistPanel(text.perfT, fill(text.perfS, {
        d: panels.perf.done, t: panels.perf.total,
        p: num(panels.perf.postsTotal), m: num(panels.perf.posts30d),
      }), panels.perf.steps,
      text.perfSteps as Record<string, string>, text.perfNote)}

      {checklistPanel(text.securityT, fill(text.securityS, {
        d: panels.security.done, t: panels.security.total,
        b: num(panels.security.blocks),
        s: num(panels.security.sanctions),
        a: num(panels.security.auditRows),
      }), panels.security.steps,
      text.securitySteps as Record<string, string>, text.securityNote)}

      {checklistPanel(text.verdictT, fill(text.verdictS, {
        d: panels.verdict.done, t: panels.verdict.total,
        g: panels.verdict.gatesRemaining,
        m: panels.verdict.masterReady,
        p: num(panels.verdict.placeholders),
        l: level(panels.verdict.level),
        r: panels.verdict.ready ? text.verdictReady : text.verdictNotReady,
      }), panels.verdict.steps,
      text.verdictSteps as Record<string, string>, text.verdictNote)}
    </section>
  );
}
