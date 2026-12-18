import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB126Capacity, summarizeB126Storage, summarizeB126Bandwidth, summarizeB126Cost, summarizeB126Plan, summarizeB126Limits, summarizeB126Quota, summarizeB126RateLimit, summarizeB126Cache, summarizeB126Cdn, summarizeB126ImageOpt, summarizeB126Bundle,
} from '../batch/batch126Tools';
import { loadBatch126Data, type Batch126Data } from './batch126Data';

/** Batch unit 126 admin panels, lazy-loaded: capacity, storage,
 *  bandwidth, cost, plan, limits, quota, rate limit, cache, CDN,
 *  image optimization and bundle checks. */
export default function Batch126AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch126Tools;
  const [data, setData] = useState<Batch126Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch126Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { capacity: summarizeB126Capacity(data), storage: summarizeB126Storage(data), bandwidth: summarizeB126Bandwidth(data), cost: summarizeB126Cost(data), plan: summarizeB126Plan(data), limits: summarizeB126Limits(data), quota: summarizeB126Quota(data), rateLimit: summarizeB126RateLimit(data), cache: summarizeB126Cache(data), cdn: summarizeB126Cdn(data), imageOpt: summarizeB126ImageOpt(data), bundle: summarizeB126Bundle(data) } : null), [data]);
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
      {checklistPanel(text.capacityT, fill(text.capacityS, {
        d: panels.capacity.done, t: panels.capacity.total, o: num(panels.capacity.rowsTotal), t2: num(panels.capacity.postsTotal),
      }), panels.capacity.steps,
      text.capacitySteps as Record<string, string>, text.capacityNote)}
      {checklistPanel(text.storageT, fill(text.storageS, {
        d: panels.storage.done, t: panels.storage.total, o: num(panels.storage.mediaTotal), t2: num(panels.storage.media30d),
      }), panels.storage.steps,
      text.storageSteps as Record<string, string>, text.storageNote)}
      {checklistPanel(text.bandwidthT, fill(text.bandwidthS, {
        d: panels.bandwidth.done, t: panels.bandwidth.total, o: num(panels.bandwidth.media30d), t2: num(panels.bandwidth.notifications30d),
      }), panels.bandwidth.steps,
      text.bandwidthSteps as Record<string, string>, text.bandwidthNote)}
      {checklistPanel(text.costT, fill(text.costS, {
        d: panels.cost.done, t: panels.cost.total, o: num(panels.cost.readableTables), t2: num(panels.cost.payments),
      }), panels.cost.steps,
      text.costSteps as Record<string, string>, text.costNote)}
      {checklistPanel(text.planT, fill(text.planS, {
        d: panels.plan.done, t: panels.plan.total, o: num(panels.plan.membersTotal), t2: num(panels.plan.mediaTotal),
      }), panels.plan.steps,
      text.planSteps as Record<string, string>, text.planNote)}
      {checklistPanel(text.limitsT, fill(text.limitsS, {
        d: panels.limits.done, t: panels.limits.total, o: num(panels.limits.posts30d), t2: num(panels.limits.media30d),
      }), panels.limits.steps,
      text.limitsSteps as Record<string, string>, text.limitsNote)}
      {checklistPanel(text.quotaT, fill(text.quotaS, {
        d: panels.quota.done, t: panels.quota.total, o: num(panels.quota.pushCount), t2: num(panels.quota.notificationPrefs),
      }), panels.quota.steps,
      text.quotaSteps as Record<string, string>, text.quotaNote)}
      {checklistPanel(text.rateLimitT, fill(text.rateLimitS, {
        d: panels.rateLimit.done, t: panels.rateLimit.total, o: num(panels.rateLimit.reports30d), t2: num(panels.rateLimit.blocks30d),
      }), panels.rateLimit.steps,
      text.rateLimitSteps as Record<string, string>, text.rateLimitNote)}
      {checklistPanel(text.cacheT, fill(text.cacheS, {
        d: panels.cache.done, t: panels.cache.total, o: num(panels.cache.errorsTotal), t2: num(panels.cache.postsTotal),
      }), panels.cache.steps,
      text.cacheSteps as Record<string, string>, text.cacheNote)}
      {checklistPanel(text.cdnT, fill(text.cdnS, {
        d: panels.cdn.done, t: panels.cdn.total, o: num(panels.cdn.mediaImages), t2: num(panels.cdn.mediaTotal),
      }), panels.cdn.steps,
      text.cdnSteps as Record<string, string>, text.cdnNote)}
      {checklistPanel(text.imageOptT, fill(text.imageOptS, {
        d: panels.imageOpt.done, t: panels.imageOpt.total, o: num(panels.imageOpt.profilesWithAvatar), t2: num(panels.imageOpt.mediaImages),
      }), panels.imageOpt.steps,
      text.imageOptSteps as Record<string, string>, text.imageOptNote)}
      {checklistPanel(text.bundleT, fill(text.bundleS, {
        d: panels.bundle.done, t: panels.bundle.total, o: num(panels.bundle.probeTotal), t2: num(panels.bundle.readableTables),
      }), panels.bundle.steps,
      text.bundleSteps as Record<string, string>, text.bundleNote)}
    </section>
  );
}
