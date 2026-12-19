import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB149DocsRefresh, summarizeB149TermsRun, summarizeB149PrivacyRun, summarizeB149AgeRun, summarizeB149RetentionRun, summarizeB149RefundPolicyRun, summarizeB149SanctionPeriodRun, summarizeB149AppealRun, summarizeB149FollowerCountRun, summarizeB149DomainRun, summarizeB149SeedFocusRun, summarizeB149LegalReviewRun,
} from '../batch/batch149Tools';
import { loadBatch149Data, type Batch149Data } from './batch149Data';

/** Batch unit 149 admin panels, lazy-loaded: legal execution readiness. */
export default function Batch149AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch149Tools;
  const [data, setData] = useState<Batch149Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch149Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { docsRefresh: summarizeB149DocsRefresh(data), termsRun: summarizeB149TermsRun(data), privacyRun: summarizeB149PrivacyRun(data), ageRun: summarizeB149AgeRun(data), retentionRun: summarizeB149RetentionRun(data), refundPolicyRun: summarizeB149RefundPolicyRun(data), sanctionPeriodRun: summarizeB149SanctionPeriodRun(data), appealRun: summarizeB149AppealRun(data), followerCountRun: summarizeB149FollowerCountRun(data), domainRun: summarizeB149DomainRun(data), seedFocusRun: summarizeB149SeedFocusRun(data), legalReviewRun: summarizeB149LegalReviewRun(data) } : null), [data]);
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
        d: panels.docsRefresh.done, t: panels.docsRefresh.total, o: num(panels.docsRefresh.membersTotal), t2: num(panels.docsRefresh.groupsTotal),
      }), panels.docsRefresh.steps,
      text.docsRefreshSteps as Record<string, string>, text.docsRefreshNote)}
      {checklistPanel(text.termsRunT, fill(text.termsRunS, {
        d: panels.termsRun.done, t: panels.termsRun.total, o: num(panels.termsRun.membersTotal), t2: num(panels.termsRun.supportTotal),
      }), panels.termsRun.steps,
      text.termsRunSteps as Record<string, string>, text.termsRunNote)}
      {checklistPanel(text.privacyRunT, fill(text.privacyRunS, {
        d: panels.privacyRun.done, t: panels.privacyRun.total, o: num(panels.privacyRun.dataExports), t2: num(panels.privacyRun.membersTotal),
      }), panels.privacyRun.steps,
      text.privacyRunSteps as Record<string, string>, text.privacyRunNote)}
      {checklistPanel(text.ageRunT, fill(text.ageRunS, {
        d: panels.ageRun.done, t: panels.ageRun.total, o: num(panels.ageRun.membersTotal), t2: num(panels.ageRun.onboardingCompleted),
      }), panels.ageRun.steps,
      text.ageRunSteps as Record<string, string>, text.ageRunNote)}
      {checklistPanel(text.retentionRunT, fill(text.retentionRunS, {
        d: panels.retentionRun.done, t: panels.retentionRun.total, o: num(panels.retentionRun.notificationsOld90), t2: num(panels.retentionRun.auditOld90),
      }), panels.retentionRun.steps,
      text.retentionRunSteps as Record<string, string>, text.retentionRunNote)}
      {checklistPanel(text.refundPolicyRunT, fill(text.refundPolicyRunS, {
        d: panels.refundPolicyRun.done, t: panels.refundPolicyRun.total, o: num(panels.refundPolicyRun.refundedPayments), t2: num(panels.refundPolicyRun.paidPayments),
      }), panels.refundPolicyRun.steps,
      text.refundPolicyRunSteps as Record<string, string>, text.refundPolicyRunNote)}
      {checklistPanel(text.sanctionPeriodRunT, fill(text.sanctionPeriodRunS, {
        d: panels.sanctionPeriodRun.done, t: panels.sanctionPeriodRun.total, o: num(panels.sanctionPeriodRun.sanctionsTotal), t2: num(panels.sanctionPeriodRun.reportsTotal),
      }), panels.sanctionPeriodRun.steps,
      text.sanctionPeriodRunSteps as Record<string, string>, text.sanctionPeriodRunNote)}
      {checklistPanel(text.appealRunT, fill(text.appealRunS, {
        d: panels.appealRun.done, t: panels.appealRun.total, o: num(panels.appealRun.sanctionsTotal), t2: num(panels.appealRun.supportOpen),
      }), panels.appealRun.steps,
      text.appealRunSteps as Record<string, string>, text.appealRunNote)}
      {checklistPanel(text.followerCountRunT, fill(text.followerCountRunS, {
        d: panels.followerCountRun.done, t: panels.followerCountRun.total, o: num(panels.followerCountRun.followsTotal), t2: num(panels.followerCountRun.membersTotal),
      }), panels.followerCountRun.steps,
      text.followerCountRunSteps as Record<string, string>, text.followerCountRunNote)}
      {checklistPanel(text.domainRunT, fill(text.domainRunS, {
        d: panels.domainRun.done, t: panels.domainRun.total, o: num(panels.domainRun.membersTotal), t2: num(panels.domainRun.groupsTotal),
      }), panels.domainRun.steps,
      text.domainRunSteps as Record<string, string>, text.domainRunNote)}
      {checklistPanel(text.seedFocusRunT, fill(text.seedFocusRunS, {
        d: panels.seedFocusRun.done, t: panels.seedFocusRun.total, o: num(panels.seedFocusRun.seedGroups), t2: num(panels.seedFocusRun.seedMeetups),
      }), panels.seedFocusRun.steps,
      text.seedFocusRunSteps as Record<string, string>, text.seedFocusRunNote)}
      {checklistPanel(text.legalReviewRunT, fill(text.legalReviewRunS, {
        d: panels.legalReviewRun.done, t: panels.legalReviewRun.total, o: num(panels.legalReviewRun.supportTotal), t2: num(panels.legalReviewRun.reportsTotal),
      }), panels.legalReviewRun.steps,
      text.legalReviewRunSteps as Record<string, string>, text.legalReviewRunNote)}
    </section>
  );
}
