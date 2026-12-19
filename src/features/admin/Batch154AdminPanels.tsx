import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB154MonitoringRun, summarizeB154AlertThresholdRun, summarizeB154StatusRun, summarizeB154UptimeRun, summarizeB154LatencyRun, summarizeB154ErrorRateRun, summarizeB154TrafficRun, summarizeB154ConcurrencyRun, summarizeB154LoadRun, summarizeB154ScaleRun, summarizeB154RecoveryTimeRun, summarizeB154IncidentRun,
} from '../batch/batch154Tools';
import { loadBatch154Data, type Batch154Data } from './batch154Data';

/** Batch unit 153 admin panels, lazy-loaded: monitoring execution readiness. */
export default function Batch154AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch154Tools;
  const [data, setData] = useState<Batch154Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch154Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { monitoringRun: summarizeB154MonitoringRun(data), alertThresholdRun: summarizeB154AlertThresholdRun(data), statusRun: summarizeB154StatusRun(data), uptimeRun: summarizeB154UptimeRun(data), latencyRun: summarizeB154LatencyRun(data), errorRateRun: summarizeB154ErrorRateRun(data), trafficRun: summarizeB154TrafficRun(data), concurrencyRun: summarizeB154ConcurrencyRun(data), loadRun: summarizeB154LoadRun(data), scaleRun: summarizeB154ScaleRun(data), recoveryTimeRun: summarizeB154RecoveryTimeRun(data), incidentRun: summarizeB154IncidentRun(data) } : null), [data]);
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
      {checklistPanel(text.monitoringRunT, fill(text.monitoringRunS, {
        d: panels.monitoringRun.done, t: panels.monitoringRun.total, o: num(panels.monitoringRun.errorsTotal), t2: num(panels.monitoringRun.errors24h),
      }), panels.monitoringRun.steps,
      text.monitoringRunSteps as Record<string, string>, text.monitoringRunNote)}
      {checklistPanel(text.alertThresholdRunT, fill(text.alertThresholdRunS, {
        d: panels.alertThresholdRun.done, t: panels.alertThresholdRun.total, o: num(panels.alertThresholdRun.errors24h), t2: num(panels.alertThresholdRun.errors7d),
      }), panels.alertThresholdRun.steps,
      text.alertThresholdRunSteps as Record<string, string>, text.alertThresholdRunNote)}
      {checklistPanel(text.statusRunT, fill(text.statusRunS, {
        d: panels.statusRun.done, t: panels.statusRun.total, o: num(panels.statusRun.supportOpen), t2: num(panels.statusRun.errors24h),
      }), panels.statusRun.steps,
      text.statusRunSteps as Record<string, string>, text.statusRunNote)}
      {checklistPanel(text.uptimeRunT, fill(text.uptimeRunS, {
        d: panels.uptimeRun.done, t: panels.uptimeRun.total, o: num(panels.uptimeRun.membersTotal), t2: num(panels.uptimeRun.errorsTotal),
      }), panels.uptimeRun.steps,
      text.uptimeRunSteps as Record<string, string>, text.uptimeRunNote)}
      {checklistPanel(text.latencyRunT, fill(text.latencyRunS, {
        d: panels.latencyRun.done, t: panels.latencyRun.total, o: num(panels.latencyRun.messages30d), t2: num(panels.latencyRun.notifications30d),
      }), panels.latencyRun.steps,
      text.latencyRunSteps as Record<string, string>, text.latencyRunNote)}
      {checklistPanel(text.errorRateRunT, fill(text.errorRateRunS, {
        d: panels.errorRateRun.done, t: panels.errorRateRun.total, o: num(panels.errorRateRun.errors7d), t2: num(panels.errorRateRun.posts7d),
      }), panels.errorRateRun.steps,
      text.errorRateRunSteps as Record<string, string>, text.errorRateRunNote)}
      {checklistPanel(text.trafficRunT, fill(text.trafficRunS, {
        d: panels.trafficRun.done, t: panels.trafficRun.total, o: num(panels.trafficRun.posts30d), t2: num(panels.trafficRun.comments30d),
      }), panels.trafficRun.steps,
      text.trafficRunSteps as Record<string, string>, text.trafficRunNote)}
      {checklistPanel(text.concurrencyRunT, fill(text.concurrencyRunS, {
        d: panels.concurrencyRun.done, t: panels.concurrencyRun.total, o: num(panels.concurrencyRun.members7d), t2: num(panels.concurrencyRun.posts7d),
      }), panels.concurrencyRun.steps,
      text.concurrencyRunSteps as Record<string, string>, text.concurrencyRunNote)}
      {checklistPanel(text.loadRunT, fill(text.loadRunS, {
        d: panels.loadRun.done, t: panels.loadRun.total, o: num(panels.loadRun.messagesTotal), t2: num(panels.loadRun.notificationsTotal),
      }), panels.loadRun.steps,
      text.loadRunSteps as Record<string, string>, text.loadRunNote)}
      {checklistPanel(text.scaleRunT, fill(text.scaleRunS, {
        d: panels.scaleRun.done, t: panels.scaleRun.total, o: num(panels.scaleRun.membersTotal), t2: num(panels.scaleRun.groupsTotal),
      }), panels.scaleRun.steps,
      text.scaleRunSteps as Record<string, string>, text.scaleRunNote)}
      {checklistPanel(text.recoveryTimeRunT, fill(text.recoveryTimeRunS, {
        d: panels.recoveryTimeRun.done, t: panels.recoveryTimeRun.total, o: num(panels.recoveryTimeRun.supportOpen), t2: num(panels.recoveryTimeRun.supportTotal),
      }), panels.recoveryTimeRun.steps,
      text.recoveryTimeRunSteps as Record<string, string>, text.recoveryTimeRunNote)}
      {checklistPanel(text.incidentRunT, fill(text.incidentRunS, {
        d: panels.incidentRun.done, t: panels.incidentRun.total, o: num(panels.incidentRun.reports30d), t2: num(panels.incidentRun.sanctionsTotal),
      }), panels.incidentRun.steps,
      text.incidentRunSteps as Record<string, string>, text.incidentRunNote)}
    </section>
  );
}
