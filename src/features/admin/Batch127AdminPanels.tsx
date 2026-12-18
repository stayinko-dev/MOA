import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB127Monitoring, summarizeB127AlertChannel, summarizeB127IncidentNotice, summarizeB127StatusPage, summarizeB127Uptime, summarizeB127ResponseTime, summarizeB127ErrorRate, summarizeB127Traffic, summarizeB127Concurrency, summarizeB127Load, summarizeB127Scaling, summarizeB127Recovery,
} from '../batch/batch127Tools';
import { loadBatch127Data, type Batch127Data } from './batch127Data';

/** Batch unit 127 admin panels, lazy-loaded: monitoring, alert
 *  channel, incident notice, status page, uptime, response time,
 *  error rate, traffic, concurrency, load, scaling and recovery. */
export default function Batch127AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch127Tools;
  const [data, setData] = useState<Batch127Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch127Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { monitoring: summarizeB127Monitoring(data), alertChannel: summarizeB127AlertChannel(data), incidentNotice: summarizeB127IncidentNotice(data), statusPage: summarizeB127StatusPage(data), uptime: summarizeB127Uptime(data), responseTime: summarizeB127ResponseTime(data), errorRate: summarizeB127ErrorRate(data), traffic: summarizeB127Traffic(data), concurrency: summarizeB127Concurrency(data), load: summarizeB127Load(data), scaling: summarizeB127Scaling(data), recovery: summarizeB127Recovery(data) } : null), [data]);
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
      {checklistPanel(text.monitoringT, fill(text.monitoringS, {
        d: panels.monitoring.done, t: panels.monitoring.total, o: num(panels.monitoring.errors24h), t2: num(panels.monitoring.errors7d),
      }), panels.monitoring.steps,
      text.monitoringSteps as Record<string, string>, text.monitoringNote)}
      {checklistPanel(text.alertChannelT, fill(text.alertChannelS, {
        d: panels.alertChannel.done, t: panels.alertChannel.total, o: num(panels.alertChannel.pushCount), t2: num(panels.alertChannel.notificationPrefs),
      }), panels.alertChannel.steps,
      text.alertChannelSteps as Record<string, string>, text.alertChannelNote)}
      {checklistPanel(text.incidentNoticeT, fill(text.incidentNoticeS, {
        d: panels.incidentNotice.done, t: panels.incidentNotice.total, o: num(panels.incidentNotice.errors24h), t2: num(panels.incidentNotice.supportOpen),
      }), panels.incidentNotice.steps,
      text.incidentNoticeSteps as Record<string, string>, text.incidentNoticeNote)}
      {checklistPanel(text.statusPageT, fill(text.statusPageS, {
        d: panels.statusPage.done, t: panels.statusPage.total, o: num(panels.statusPage.readableTables), t2: num(panels.statusPage.probeTotal),
      }), panels.statusPage.steps,
      text.statusPageSteps as Record<string, string>, text.statusPageNote)}
      {checklistPanel(text.uptimeT, fill(text.uptimeS, {
        d: panels.uptime.done, t: panels.uptime.total, o: num(panels.uptime.errors7d), t2: num(panels.uptime.errorsTotal),
      }), panels.uptime.steps,
      text.uptimeSteps as Record<string, string>, text.uptimeNote)}
      {checklistPanel(text.responseTimeT, fill(text.responseTimeS, {
        d: panels.responseTime.done, t: panels.responseTime.total, o: num(panels.responseTime.posts30d), t2: num(panels.responseTime.members30d),
      }), panels.responseTime.steps,
      text.responseTimeSteps as Record<string, string>, text.responseTimeNote)}
      {checklistPanel(text.errorRateT, fill(text.errorRateS, {
        d: panels.errorRate.done, t: panels.errorRate.total, o: num(panels.errorRate.errors7d), t2: num(panels.errorRate.posts7d),
      }), panels.errorRate.steps,
      text.errorRateSteps as Record<string, string>, text.errorRateNote)}
      {checklistPanel(text.trafficT, fill(text.trafficS, {
        d: panels.traffic.done, t: panels.traffic.total, o: num(panels.traffic.posts30d), t2: num(panels.traffic.comments30d),
      }), panels.traffic.steps,
      text.trafficSteps as Record<string, string>, text.trafficNote)}
      {checklistPanel(text.concurrencyT, fill(text.concurrencyS, {
        d: panels.concurrency.done, t: panels.concurrency.total, o: num(panels.concurrency.members30d), t2: num(panels.concurrency.rsvpsGoing),
      }), panels.concurrency.steps,
      text.concurrencySteps as Record<string, string>, text.concurrencyNote)}
      {checklistPanel(text.loadT, fill(text.loadS, {
        d: panels.load.done, t: panels.load.total, o: num(panels.load.messages30d), t2: num(panels.load.notifications30d),
      }), panels.load.steps,
      text.loadSteps as Record<string, string>, text.loadNote)}
      {checklistPanel(text.scalingT, fill(text.scalingS, {
        d: panels.scaling.done, t: panels.scaling.total, o: num(panels.scaling.membersTotal), t2: num(panels.scaling.mediaTotal),
      }), panels.scaling.steps,
      text.scalingSteps as Record<string, string>, text.scalingNote)}
      {checklistPanel(text.recoveryT, fill(text.recoveryS, {
        d: panels.recovery.done, t: panels.recovery.total, o: num(panels.recovery.auditTotal), t2: num(panels.recovery.errorsTotal),
      }), panels.recovery.steps,
      text.recoverySteps as Record<string, string>, text.recoveryNote)}
    </section>
  );
}
