import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB148MonetizationRun, summarizeB148PremiumRun, summarizeB148PaidMeetupRun, summarizeB148BrandChallengeRun, summarizeB148AdRun, summarizeB148RefundRun, summarizeB148SettlementRun, summarizeB148TaxRun, summarizeB148MailOrderRun, summarizeB148BusinessRun, summarizeB148PriceRun, summarizeB148CommissionRun,
} from '../batch/batch148Tools';
import { loadBatch148Data, type Batch148Data } from './batch148Data';

/** Batch unit 147 admin panels, lazy-loaded: monetization execution readiness. */
export default function Batch148AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch148Tools;
  const [data, setData] = useState<Batch148Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch148Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { monetizationRun: summarizeB148MonetizationRun(data), premiumRun: summarizeB148PremiumRun(data), paidMeetupRun: summarizeB148PaidMeetupRun(data), brandChallengeRun: summarizeB148BrandChallengeRun(data), adRun: summarizeB148AdRun(data), refundRun: summarizeB148RefundRun(data), settlementRun: summarizeB148SettlementRun(data), taxRun: summarizeB148TaxRun(data), mailOrderRun: summarizeB148MailOrderRun(data), businessRun: summarizeB148BusinessRun(data), priceRun: summarizeB148PriceRun(data), commissionRun: summarizeB148CommissionRun(data) } : null), [data]);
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
      {checklistPanel(text.monetizationRunT, fill(text.monetizationRunS, {
        d: panels.monetizationRun.done, t: panels.monetizationRun.total, o: num(panels.monetizationRun.premiumPlans), t2: num(panels.monetizationRun.subscriptions),
      }), panels.monetizationRun.steps,
      text.monetizationRunSteps as Record<string, string>, text.monetizationRunNote)}
      {checklistPanel(text.premiumRunT, fill(text.premiumRunS, {
        d: panels.premiumRun.done, t: panels.premiumRun.total, o: num(panels.premiumRun.premiumPlans), t2: num(panels.premiumRun.membersTotal),
      }), panels.premiumRun.steps,
      text.premiumRunSteps as Record<string, string>, text.premiumRunNote)}
      {checklistPanel(text.paidMeetupRunT, fill(text.paidMeetupRunS, {
        d: panels.paidMeetupRun.done, t: panels.paidMeetupRun.total, o: num(panels.paidMeetupRun.paidMeetups), t2: num(panels.paidMeetupRun.meetupsUpcoming),
      }), panels.paidMeetupRun.steps,
      text.paidMeetupRunSteps as Record<string, string>, text.paidMeetupRunNote)}
      {checklistPanel(text.brandChallengeRunT, fill(text.brandChallengeRunS, {
        d: panels.brandChallengeRun.done, t: panels.brandChallengeRun.total, o: num(panels.brandChallengeRun.brandChallenges), t2: num(panels.brandChallengeRun.challengesTotal),
      }), panels.brandChallengeRun.steps,
      text.brandChallengeRunSteps as Record<string, string>, text.brandChallengeRunNote)}
      {checklistPanel(text.adRunT, fill(text.adRunS, {
        d: panels.adRun.done, t: panels.adRun.total, o: num(panels.adRun.sponsoredPosts), t2: num(panels.adRun.postsTotal),
      }), panels.adRun.steps,
      text.adRunSteps as Record<string, string>, text.adRunNote)}
      {checklistPanel(text.refundRunT, fill(text.refundRunS, {
        d: panels.refundRun.done, t: panels.refundRun.total, o: num(panels.refundRun.refundedPayments), t2: num(panels.refundRun.paidPayments),
      }), panels.refundRun.steps,
      text.refundRunSteps as Record<string, string>, text.refundRunNote)}
      {checklistPanel(text.settlementRunT, fill(text.settlementRunS, {
        d: panels.settlementRun.done, t: panels.settlementRun.total, o: num(panels.settlementRun.paidPayments), t2: num(panels.settlementRun.payments),
      }), panels.settlementRun.steps,
      text.settlementRunSteps as Record<string, string>, text.settlementRunNote)}
      {checklistPanel(text.taxRunT, fill(text.taxRunS, {
        d: panels.taxRun.done, t: panels.taxRun.total, o: num(panels.taxRun.payments), t2: num(panels.taxRun.supportTotal),
      }), panels.taxRun.steps,
      text.taxRunSteps as Record<string, string>, text.taxRunNote)}
      {checklistPanel(text.mailOrderRunT, fill(text.mailOrderRunS, {
        d: panels.mailOrderRun.done, t: panels.mailOrderRun.total, o: num(panels.mailOrderRun.supportTotal), t2: num(panels.mailOrderRun.membersTotal),
      }), panels.mailOrderRun.steps,
      text.mailOrderRunSteps as Record<string, string>, text.mailOrderRunNote)}
      {checklistPanel(text.businessRunT, fill(text.businessRunS, {
        d: panels.businessRun.done, t: panels.businessRun.total, o: num(panels.businessRun.membersTotal), t2: num(panels.businessRun.groupsTotal),
      }), panels.businessRun.steps,
      text.businessRunSteps as Record<string, string>, text.businessRunNote)}
      {checklistPanel(text.priceRunT, fill(text.priceRunS, {
        d: panels.priceRun.done, t: panels.priceRun.total, o: num(panels.priceRun.premiumPlans), t2: num(panels.priceRun.paidMeetups),
      }), panels.priceRun.steps,
      text.priceRunSteps as Record<string, string>, text.priceRunNote)}
      {checklistPanel(text.commissionRunT, fill(text.commissionRunS, {
        d: panels.commissionRun.done, t: panels.commissionRun.total, o: num(panels.commissionRun.paidMeetups), t2: num(panels.commissionRun.brandChallenges),
      }), panels.commissionRun.steps,
      text.commissionRunSteps as Record<string, string>, text.commissionRunNote)}
    </section>
  );
}
