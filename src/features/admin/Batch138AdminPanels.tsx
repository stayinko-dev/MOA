import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB138ErrorRecords, summarizeB138ErrorTrend, summarizeB138ExternalErrors, summarizeB138Monitoring, summarizeB138AlertThreshold, summarizeB138StatusCheck, summarizeB138Uptime, summarizeB138Latency, summarizeB138ErrorRate, summarizeB138Traffic, summarizeB138Concurrency, summarizeB138RecoveryTime,
} from '../batch/batch138Tools';
import { loadBatch138Data, type Batch138Data } from './batch138Data';

/** Batch unit 138 admin panels, lazy-loaded: errors and monitoring. */
export default function Batch138AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch138Tools;
  const [data, setData] = useState<Batch138Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch138Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { errorRecords: summarizeB138ErrorRecords(data), errorTrend: summarizeB138ErrorTrend(data), externalErrors: summarizeB138ExternalErrors(data), monitoring: summarizeB138Monitoring(data), alertThreshold: summarizeB138AlertThreshold(data), statusCheck: summarizeB138StatusCheck(data), uptime: summarizeB138Uptime(data), latency: summarizeB138Latency(data), errorRate: summarizeB138ErrorRate(data), traffic: summarizeB138Traffic(data), concurrency: summarizeB138Concurrency(data), recoveryTime: summarizeB138RecoveryTime(data) } : null), [data]);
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
      {checklistPanel(text.errorRecordsT, fill(text.errorRecordsS, {
        d: panels.errorRecords.done, t: panels.errorRecords.total, o: num(panels.errorRecords.errorsTotal), t2: num(panels.errorRecords.errors7d),
      }), panels.errorRecords.steps,
      text.errorRecordsSteps as Record<string, string>, text.errorRecordsNote)}
      {checklistPanel(text.errorTrendT, fill(text.errorTrendS, {
        d: panels.errorTrend.done, t: panels.errorTrend.total, o: num(panels.errorTrend.errors7d), t2: num(panels.errorTrend.errors24h),
      }), panels.errorTrend.steps,
      text.errorTrendSteps as Record<string, string>, text.errorTrendNote)}
      {checklistPanel(text.externalErrorsT, fill(text.externalErrorsS, {
        d: panels.externalErrors.done, t: panels.externalErrors.total, o: num(panels.externalErrors.errorsTotal), t2: num(panels.externalErrors.errorsOld90),
      }), panels.externalErrors.steps,
      text.externalErrorsSteps as Record<string, string>, text.externalErrorsNote)}
      {checklistPanel(text.monitoringT, fill(text.monitoringS, {
        d: panels.monitoring.done, t: panels.monitoring.total, o: num(panels.monitoring.errors24h), t2: num(panels.monitoring.supportOpen),
      }), panels.monitoring.steps,
      text.monitoringSteps as Record<string, string>, text.monitoringNote)}
      {checklistPanel(text.alertThresholdT, fill(text.alertThresholdS, {
        d: panels.alertThreshold.done, t: panels.alertThreshold.total, o: num(panels.alertThreshold.errors24h), t2: num(panels.alertThreshold.notificationsUnread30d),
      }), panels.alertThreshold.steps,
      text.alertThresholdSteps as Record<string, string>, text.alertThresholdNote)}
      {checklistPanel(text.statusCheckT, fill(text.statusCheckS, {
        d: panels.statusCheck.done, t: panels.statusCheck.total, o: num(panels.statusCheck.errorsTotal), t2: num(panels.statusCheck.supportTotal),
      }), panels.statusCheck.steps,
      text.statusCheckSteps as Record<string, string>, text.statusCheckNote)}
      {checklistPanel(text.uptimeT, fill(text.uptimeS, {
        d: panels.uptime.done, t: panels.uptime.total, o: num(panels.uptime.errors7d), t2: num(panels.uptime.members7d),
      }), panels.uptime.steps,
      text.uptimeSteps as Record<string, string>, text.uptimeNote)}
      {checklistPanel(text.latencyT, fill(text.latencyS, {
        d: panels.latency.done, t: panels.latency.total, o: num(panels.latency.posts7d), t2: num(panels.latency.comments30d),
      }), panels.latency.steps,
      text.latencySteps as Record<string, string>, text.latencyNote)}
      {checklistPanel(text.errorRateT, fill(text.errorRateS, {
        d: panels.errorRate.done, t: panels.errorRate.total, o: num(panels.errorRate.errors7d), t2: num(panels.errorRate.posts7d),
      }), panels.errorRate.steps,
      text.errorRateSteps as Record<string, string>, text.errorRateNote)}
      {checklistPanel(text.trafficT, fill(text.trafficS, {
        d: panels.traffic.done, t: panels.traffic.total, o: num(panels.traffic.members7d), t2: num(panels.traffic.posts7d),
      }), panels.traffic.steps,
      text.trafficSteps as Record<string, string>, text.trafficNote)}
      {checklistPanel(text.concurrencyT, fill(text.concurrencyS, {
        d: panels.concurrency.done, t: panels.concurrency.total, o: num(panels.concurrency.membersTotal), t2: num(panels.concurrency.notifications30d),
      }), panels.concurrency.steps,
      text.concurrencySteps as Record<string, string>, text.concurrencyNote)}
      {checklistPanel(text.recoveryTimeT, fill(text.recoveryTimeS, {
        d: panels.recoveryTime.done, t: panels.recoveryTime.total, o: num(panels.recoveryTime.errors24h), t2: num(panels.recoveryTime.audit30d),
      }), panels.recoveryTime.steps,
      text.recoveryTimeSteps as Record<string, string>, text.recoveryTimeNote)}
    </section>
  );
}
