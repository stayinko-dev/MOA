import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB153CapacityRun, summarizeB153StorageRun, summarizeB153BandwidthRun, summarizeB153CostRun, summarizeB153PlanRun, summarizeB153LimitRun, summarizeB153QuotaRun, summarizeB153RateLimitRun, summarizeB153CacheRun, summarizeB153CdnRun, summarizeB153ImageRun, summarizeB153BundleRun,
} from '../batch/batch153Tools';
import { loadBatch153Data, type Batch153Data } from './batch153Data';

/** Batch unit 153 admin panels, lazy-loaded: capacity execution readiness. */
export default function Batch153AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch153Tools;
  const [data, setData] = useState<Batch153Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch153Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { capacityRun: summarizeB153CapacityRun(data), storageRun: summarizeB153StorageRun(data), bandwidthRun: summarizeB153BandwidthRun(data), costRun: summarizeB153CostRun(data), planRun: summarizeB153PlanRun(data), limitRun: summarizeB153LimitRun(data), quotaRun: summarizeB153QuotaRun(data), rateLimitRun: summarizeB153RateLimitRun(data), cacheRun: summarizeB153CacheRun(data), cdnRun: summarizeB153CdnRun(data), imageRun: summarizeB153ImageRun(data), bundleRun: summarizeB153BundleRun(data) } : null), [data]);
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
      {checklistPanel(text.capacityRunT, fill(text.capacityRunS, {
        d: panels.capacityRun.done, t: panels.capacityRun.total, o: num(panels.capacityRun.mediaTotal), t2: num(panels.capacityRun.postsTotal),
      }), panels.capacityRun.steps,
      text.capacityRunSteps as Record<string, string>, text.capacityRunNote)}
      {checklistPanel(text.storageRunT, fill(text.storageRunS, {
        d: panels.storageRun.done, t: panels.storageRun.total, o: num(panels.storageRun.mediaTotal), t2: num(panels.storageRun.mediaOld90),
      }), panels.storageRun.steps,
      text.storageRunSteps as Record<string, string>, text.storageRunNote)}
      {checklistPanel(text.bandwidthRunT, fill(text.bandwidthRunS, {
        d: panels.bandwidthRun.done, t: panels.bandwidthRun.total, o: num(panels.bandwidthRun.media30d), t2: num(panels.bandwidthRun.posts30d),
      }), panels.bandwidthRun.steps,
      text.bandwidthRunSteps as Record<string, string>, text.bandwidthRunNote)}
      {checklistPanel(text.costRunT, fill(text.costRunS, {
        d: panels.costRun.done, t: panels.costRun.total, o: num(panels.costRun.membersTotal), t2: num(panels.costRun.mediaTotal),
      }), panels.costRun.steps,
      text.costRunSteps as Record<string, string>, text.costRunNote)}
      {checklistPanel(text.planRunT, fill(text.planRunS, {
        d: panels.planRun.done, t: panels.planRun.total, o: num(panels.planRun.premiumPlans), t2: num(panels.planRun.subscriptions),
      }), panels.planRun.steps,
      text.planRunSteps as Record<string, string>, text.planRunNote)}
      {checklistPanel(text.limitRunT, fill(text.limitRunS, {
        d: panels.limitRun.done, t: panels.limitRun.total, o: num(panels.limitRun.posts30d), t2: num(panels.limitRun.comments30d),
      }), panels.limitRun.steps,
      text.limitRunSteps as Record<string, string>, text.limitRunNote)}
      {checklistPanel(text.quotaRunT, fill(text.quotaRunS, {
        d: panels.quotaRun.done, t: panels.quotaRun.total, o: num(panels.quotaRun.mediaImages), t2: num(panels.quotaRun.mediaTotal),
      }), panels.quotaRun.steps,
      text.quotaRunSteps as Record<string, string>, text.quotaRunNote)}
      {checklistPanel(text.rateLimitRunT, fill(text.rateLimitRunS, {
        d: panels.rateLimitRun.done, t: panels.rateLimitRun.total, o: num(panels.rateLimitRun.errors24h), t2: num(panels.rateLimitRun.messages30d),
      }), panels.rateLimitRun.steps,
      text.rateLimitRunSteps as Record<string, string>, text.rateLimitRunNote)}
      {checklistPanel(text.cacheRunT, fill(text.cacheRunS, {
        d: panels.cacheRun.done, t: panels.cacheRun.total, o: num(panels.cacheRun.posts7d), t2: num(panels.cacheRun.members7d),
      }), panels.cacheRun.steps,
      text.cacheRunSteps as Record<string, string>, text.cacheRunNote)}
      {checklistPanel(text.cdnRunT, fill(text.cdnRunS, {
        d: panels.cdnRun.done, t: panels.cdnRun.total, o: num(panels.cdnRun.mediaImages), t2: num(panels.cdnRun.shortsTotal),
      }), panels.cdnRun.steps,
      text.cdnRunSteps as Record<string, string>, text.cdnRunNote)}
      {checklistPanel(text.imageRunT, fill(text.imageRunS, {
        d: panels.imageRun.done, t: panels.imageRun.total, o: num(panels.imageRun.mediaImages), t2: num(panels.imageRun.profilesWithAvatar),
      }), panels.imageRun.steps,
      text.imageRunSteps as Record<string, string>, text.imageRunNote)}
      {checklistPanel(text.bundleRunT, fill(text.bundleRunS, {
        d: panels.bundleRun.done, t: panels.bundleRun.total, o: num(panels.bundleRun.postsTotal), t2: num(panels.bundleRun.groupsTotal),
      }), panels.bundleRun.steps,
      text.bundleRunSteps as Record<string, string>, text.bundleRunNote)}
    </section>
  );
}
