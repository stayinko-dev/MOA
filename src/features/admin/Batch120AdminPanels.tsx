import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB120AdPolicy, summarizeB120BetaFailure,
  summarizeB120BetaSchedule, summarizeB120BetaSuccess,
  summarizeB120BrandChallenge, summarizeB120BusinessInfo,
  summarizeB120LaunchTransition, summarizeB120Monetization,
  summarizeB120PaidMeetup, summarizeB120Premium,
} from '../batch/batch120Tools';
import { loadBatch120Data, type Batch120Data } from './batch120Data';

/**
 * Batch unit 120 admin panels, lazy-loaded out of the admin chunk:
 * launch-gate closing round 7 (beta schedule, beta success/failure
 * criteria, launch transition, monetization readiness state only,
 * premium benefits, paid meetup policy, brand challenges, ad
 * policy, business info). No payment is implemented here.
 */
export default function Batch120AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch120Tools;
  const [data, setData] = useState<Batch120Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch120Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const panels = useMemo(() => (data ? {
    schedule: summarizeB120BetaSchedule(data),
    success: summarizeB120BetaSuccess(data),
    failure: summarizeB120BetaFailure(data),
    transition: summarizeB120LaunchTransition(data),
    monetization: summarizeB120Monetization(data),
    premium: summarizeB120Premium(data),
    paid: summarizeB120PaidMeetup(data),
    brand: summarizeB120BrandChallenge(data),
    ad: summarizeB120AdPolicy(data),
    business: summarizeB120BusinessInfo(data),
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

      {checklistPanel(text.scheduleT, fill(text.scheduleS, {
        d: panels.schedule.done, t: panels.schedule.total,
        r: num(panels.schedule.referrals),
        s: num(panels.schedule.seedTotal),
      }), panels.schedule.steps,
      text.scheduleSteps as Record<string, string>, text.scheduleNote)}

      {checklistPanel(text.successT, fill(text.successS, {
        d: panels.success.done, t: panels.success.total,
        a: num(panels.success.activity7d),
        m: num(panels.success.meetupsUpcoming),
        o: num(panels.success.onboardingCompleted),
      }), panels.success.steps,
      text.successSteps as Record<string, string>, text.successNote)}

      {checklistPanel(text.failureT, fill(text.failureS, {
        d: panels.failure.done, t: panels.failure.total,
        l: level(panels.failure.level),
        e: num(panels.failure.errors24h),
        p: num(panels.failure.pendingReports),
        s: num(panels.failure.supportOpen),
      }), panels.failure.steps,
      text.failureSteps as Record<string, string>, text.failureNote)}

      {checklistPanel(text.transitionT, fill(text.transitionS, {
        d: panels.transition.done, t: panels.transition.total,
        g: panels.transition.gatesRemaining,
        m: panels.transition.masterReady,
        p: num(panels.transition.placeholders),
      }), panels.transition.steps,
      text.transitionSteps as Record<string, string>,
      text.transitionNote)}

      {checklistPanel(text.monetizationT, fill(text.monetizationS, {
        d: panels.monetization.done, t: panels.monetization.total,
        p: num(panels.monetization.premiumPlans),
        s: num(panels.monetization.subscriptions),
        y: num(panels.monetization.payments),
      }), panels.monetization.steps,
      text.monetizationSteps as Record<string, string>,
      text.monetizationNote)}

      {checklistPanel(text.premiumT, fill(text.premiumS, {
        d: panels.premium.done, t: panels.premium.total,
        p: num(panels.premium.premiumPlans),
        s: num(panels.premium.subscriptions),
      }), panels.premium.steps,
      text.premiumSteps as Record<string, string>, text.premiumNote)}

      {checklistPanel(text.paidT, fill(text.paidS, {
        d: panels.paid.done, t: panels.paid.total,
        p: num(panels.paid.paidMeetups),
        m: num(panels.paid.meetupsUpcoming),
        r: num(panels.paid.rsvpsGoing),
      }), panels.paid.steps,
      text.paidSteps as Record<string, string>, text.paidNote)}

      {checklistPanel(text.brandT, fill(text.brandS, {
        d: panels.brand.done, t: panels.brand.total,
        b: num(panels.brand.brandChallenges),
        c: num(panels.brand.challengesTotal),
      }), panels.brand.steps,
      text.brandSteps as Record<string, string>, text.brandNote)}

      {checklistPanel(text.adT, fill(text.adS, {
        d: panels.ad.done, t: panels.ad.total,
        s: num(panels.ad.sponsoredPosts),
        p: num(panels.ad.postsTotal),
      }), panels.ad.steps,
      text.adSteps as Record<string, string>, text.adNote)}

      {checklistPanel(text.businessT, fill(text.businessS, {
        d: panels.business.done, t: panels.business.total,
        p: num(panels.business.placeholders),
        u: panels.business.unknownPages,
      }), panels.business.steps,
      text.businessSteps as Record<string, string>, text.businessNote)}
    </section>
  );
}
