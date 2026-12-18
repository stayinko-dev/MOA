import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB121Refund, summarizeB121MailOrder, summarizeB121TaxSettlement, summarizeB121SupportSla, summarizeB121Dispute, summarizeB121Youth, summarizeB121AdultVerification, summarizeB121Location, summarizeB121Marketing, summarizeB121Cookie, summarizeB121Licenses, summarizeB121LegalReview,
} from '../batch/batch121Tools';
import { loadBatch121Data, type Batch121Data } from './batch121Data';

/**
 * Batch unit 121 admin panels, lazy-loaded out of the admin chunk:
 * launch-gate closing round 8 (refund, mail-order, tax/settlement,
 * support SLA, disputes, youth, adult verification, location,
 * marketing consent, cookies, licenses, legal review). Preparation
 * state only: no payment, registration or age check happens here.
 */
export default function Batch121AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch121Tools;
  const [data, setData] = useState<Batch121Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch121Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const panels = useMemo(() => (data ? {
    refund: summarizeB121Refund(data),
    mailOrder: summarizeB121MailOrder(data),
    tax: summarizeB121TaxSettlement(data),
    sla: summarizeB121SupportSla(data),
    dispute: summarizeB121Dispute(data),
    youth: summarizeB121Youth(data),
    adult: summarizeB121AdultVerification(data),
    location: summarizeB121Location(data),
    marketing: summarizeB121Marketing(data),
    cookie: summarizeB121Cookie(data),
    licenses: summarizeB121Licenses(data),
    legal: summarizeB121LegalReview(data),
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

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      {note(text.body)}

      {checklistPanel(text.refundT, fill(text.refundS, {
        d: panels.refund.done, t: panels.refund.total, p: num(panels.refund.payments), r: num(panels.refund.refundedPayments),
      }), panels.refund.steps,
      text.refundSteps as Record<string, string>, text.refundNote)}
      {checklistPanel(text.mailOrderT, fill(text.mailOrderS, {
        d: panels.mailOrder.done, t: panels.mailOrder.total, p: num(panels.mailOrder.placeholders), u: panels.mailOrder.unknownPages,
      }), panels.mailOrder.steps,
      text.mailOrderSteps as Record<string, string>, text.mailOrderNote)}
      {checklistPanel(text.taxT, fill(text.taxS, {
        d: panels.tax.done, t: panels.tax.total, p: num(panels.tax.paidPayments), s: num(panels.tax.subscriptions),
      }), panels.tax.steps,
      text.taxSteps as Record<string, string>, text.taxNote)}
      {checklistPanel(text.slaT, fill(text.slaS, {
        d: panels.sla.done, t: panels.sla.total, o: num(panels.sla.supportOpen), a: num(panels.sla.supportAnswered),
      }), panels.sla.steps,
      text.slaSteps as Record<string, string>, text.slaNote)}
      {checklistPanel(text.disputeT, fill(text.disputeS, {
        d: panels.dispute.done, t: panels.dispute.total, p: num(panels.dispute.pendingReports), s: num(panels.dispute.activeSanctions),
      }), panels.dispute.steps,
      text.disputeSteps as Record<string, string>, text.disputeNote)}
      {checklistPanel(text.youthT, fill(text.youthS, {
        d: panels.youth.done, t: panels.youth.total, m: num(panels.youth.membersTotal), o: num(panels.youth.onboardingCompleted),
      }), panels.youth.steps,
      text.youthSteps as Record<string, string>, text.youthNote)}
      {checklistPanel(text.adultT, fill(text.adultS, {
        d: panels.adult.done, t: panels.adult.total, m: num(panels.adult.membersTotal), u: num(panels.adult.meetupsUpcoming),
      }), panels.adult.steps,
      text.adultSteps as Record<string, string>, text.adultNote)}
      {checklistPanel(text.locationT, fill(text.locationS, {
        d: panels.location.done, t: panels.location.total, u: num(panels.location.meetupsUpcoming), m: num(panels.location.meetups30d),
      }), panels.location.steps,
      text.locationSteps as Record<string, string>, text.locationNote)}
      {checklistPanel(text.marketingT, fill(text.marketingS, {
        d: panels.marketing.done, t: panels.marketing.total, p: num(panels.marketing.notificationPrefs), u: num(panels.marketing.pushCount),
      }), panels.marketing.steps,
      text.marketingSteps as Record<string, string>, text.marketingNote)}
      {checklistPanel(text.cookieT, fill(text.cookieS, {
        d: panels.cookie.done, t: panels.cookie.total, p: num(panels.cookie.placeholders), u: panels.cookie.unknownPages,
      }), panels.cookie.steps,
      text.cookieSteps as Record<string, string>, text.cookieNote)}
      {checklistPanel(text.licenseT, fill(text.licenseS, {
        d: panels.licenses.done, t: panels.licenses.total, p: num(panels.licenses.placeholders), u: panels.licenses.unknownPages,
      }), panels.licenses.steps,
      text.licenseSteps as Record<string, string>, text.licenseNote)}
      {checklistPanel(text.legalT, fill(text.legalS, {
        d: panels.legal.done, t: panels.legal.total, p: num(panels.legal.placeholders), g: panels.legal.gatesRemaining,
      }), panels.legal.steps,
      text.legalSteps as Record<string, string>, text.legalNote)}
    </section>
  );
}
