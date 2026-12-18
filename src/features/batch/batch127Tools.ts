/**
 * Batch unit 127 (12 units in one PR): launch-gate closing, round 14.
 * Monitoring, alert channel, incident notice, status page, uptime,
 * response time, error rate, traffic, concurrency, load, scaling
 * and recovery checks. No migration: counts only, unreadable stays
 * null. No uptime, latency, traffic or concurrency is measured or
 * claimed; tools, targets and channels stay owner decisions.
 */
import type { B126Input } from './batch126Tools';

export type B127Input = B126Input & {
  errors24h: number | null;
  errors7d: number | null;
};

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});
const readableTables = (input: B127Input) => (
  input.probes === null ? null
    : input.probes.filter((p) => p.readable === true).length);
const probeTotal = (input: B127Input) => (
  input.probes === null ? null : input.probes.length);

/** 1. Monitoring. */
export function summarizeB127Monitoring(input: B127Input) {
  const steps = [
    { id: 'errorsReadable', done: input.errors24h !== null },
    { id: 'toolDecided', done: false },
    { id: 'ownerDecided', done: false },
  ];
  return { ...checklist(steps),
    errors24h: input.errors24h, errors7d: input.errors7d };
}

/** 2. AlertChannel. */
export function summarizeB127AlertChannel(input: B127Input) {
  const steps = [
    { id: 'pushReadable', done: input.pushCount !== null },
    { id: 'channelDecided', done: false },
    { id: 'thresholdDecided', done: false },
  ];
  return { ...checklist(steps),
    pushCount: input.pushCount, notificationPrefs: input.notificationPrefs };
}

/** 3. IncidentNotice. */
export function summarizeB127IncidentNotice(input: B127Input) {
  const steps = [
    { id: 'errorsReadable', done: input.errors24h !== null },
    { id: 'templateDecided', done: false },
    { id: 'channelDecided', done: false },
  ];
  return { ...checklist(steps),
    errors24h: input.errors24h, supportOpen: input.supportOpen };
}

/** 4. StatusPage. */
export function summarizeB127StatusPage(input: B127Input) {
  const readable = readableTables(input);
  const steps = [
    { id: 'tablesReadable', done: readable !== null },
    { id: 'pageDecided', done: false },
    { id: 'ownerDecided', done: false },
  ];
  return { ...checklist(steps),
    readableTables: readable, probeTotal: probeTotal(input) };
}

/** 5. Uptime. */
export function summarizeB127Uptime(input: B127Input) {
  const steps = [
    { id: 'errorsReadable', done: input.errors7d !== null },
    { id: 'targetDecided', done: false },
    { id: 'probeDecided', done: false },
  ];
  return { ...checklist(steps),
    errors7d: input.errors7d, errorsTotal: input.errorsTotal };
}

/** 6. ResponseTime. */
export function summarizeB127ResponseTime(input: B127Input) {
  const steps = [
    { id: 'postsReadable', done: input.posts30d !== null },
    { id: 'targetDecided', done: false },
    { id: 'measureDecided', done: false },
  ];
  return { ...checklist(steps),
    posts30d: input.posts30d, members30d: input.members30d };
}

/** 7. ErrorRate. */
export function summarizeB127ErrorRate(input: B127Input) {
  const steps = [
    { id: 'errorsReadable', done: input.errors7d !== null },
    { id: 'thresholdDecided', done: false },
    { id: 'alertDecided', done: false },
  ];
  return { ...checklist(steps),
    errors7d: input.errors7d, posts7d: input.posts7d };
}

/** 8. Traffic. */
export function summarizeB127Traffic(input: B127Input) {
  const steps = [
    { id: 'postsReadable', done: input.posts30d !== null },
    { id: 'baselineDecided', done: false },
    { id: 'alertDecided', done: false },
  ];
  return { ...checklist(steps),
    posts30d: input.posts30d, comments30d: input.comments30d };
}

/** 9. Concurrency. */
export function summarizeB127Concurrency(input: B127Input) {
  const steps = [
    { id: 'membersReadable', done: input.members30d !== null },
    { id: 'limitDecided', done: false },
    { id: 'testDecided', done: false },
  ];
  return { ...checklist(steps),
    members30d: input.members30d, rsvpsGoing: input.rsvpsGoing };
}

/** 10. Load. */
export function summarizeB127Load(input: B127Input) {
  const steps = [
    { id: 'messagesReadable', done: input.messages30d !== null },
    { id: 'testDecided', done: false },
    { id: 'targetDecided', done: false },
  ];
  return { ...checklist(steps),
    messages30d: input.messages30d, notifications30d: input.notifications30d };
}

/** 11. Scaling. */
export function summarizeB127Scaling(input: B127Input) {
  const steps = [
    { id: 'membersReadable', done: input.membersTotal !== null },
    { id: 'planDecided', done: false },
    { id: 'triggerDecided', done: false },
  ];
  return { ...checklist(steps),
    membersTotal: input.membersTotal, mediaTotal: input.mediaTotal };
}

/** 12. Recovery. */
export function summarizeB127Recovery(input: B127Input) {
  const steps = [
    { id: 'auditReadable', done: input.auditTotal !== null },
    { id: 'runbookDecided', done: false },
    { id: 'drillDecided', done: false },
  ];
  return { ...checklist(steps),
    auditTotal: input.auditTotal, errorsTotal: input.errorsTotal };
}

export type Batch127AdminMetrics = {
  b127MonitoringValue: number | null;
  b127MonitoringDone: number | null;
  b127AlertChannelValue: number | null;
  b127AlertChannelDone: number | null;
  b127IncidentNoticeValue: number | null;
  b127IncidentNoticeDone: number | null;
  b127StatusPageValue: number | null;
  b127StatusPageDone: number | null;
  b127UptimeValue: number | null;
  b127UptimeDone: number | null;
  b127ResponseTimeValue: number | null;
  b127ResponseTimeDone: number | null;
  b127ErrorRateValue: number | null;
  b127ErrorRateDone: number | null;
  b127TrafficValue: number | null;
  b127TrafficDone: number | null;
  b127ConcurrencyValue: number | null;
  b127ConcurrencyDone: number | null;
  b127LoadValue: number | null;
  b127LoadDone: number | null;
  b127ScalingValue: number | null;
  b127ScalingDone: number | null;
  b127RecoveryValue: number | null;
  b127RecoveryDone: number | null;
};

export function summarizeBatch127AdminMetrics(
  input: B127Input,
): Batch127AdminMetrics {
  const monitoring = summarizeB127Monitoring(input);
  const alertChannel = summarizeB127AlertChannel(input);
  const incidentNotice = summarizeB127IncidentNotice(input);
  const statusPage = summarizeB127StatusPage(input);
  const uptime = summarizeB127Uptime(input);
  const responseTime = summarizeB127ResponseTime(input);
  const errorRate = summarizeB127ErrorRate(input);
  const traffic = summarizeB127Traffic(input);
  const concurrency = summarizeB127Concurrency(input);
  const load = summarizeB127Load(input);
  const scaling = summarizeB127Scaling(input);
  const recovery = summarizeB127Recovery(input);
  return {
    b127MonitoringValue: monitoring.errors24h,
    b127MonitoringDone: monitoring.done,
    b127AlertChannelValue: alertChannel.pushCount,
    b127AlertChannelDone: alertChannel.done,
    b127IncidentNoticeValue: incidentNotice.errors24h,
    b127IncidentNoticeDone: incidentNotice.done,
    b127StatusPageValue: statusPage.readableTables,
    b127StatusPageDone: statusPage.done,
    b127UptimeValue: uptime.errors7d,
    b127UptimeDone: uptime.done,
    b127ResponseTimeValue: responseTime.posts30d,
    b127ResponseTimeDone: responseTime.done,
    b127ErrorRateValue: errorRate.errors7d,
    b127ErrorRateDone: errorRate.done,
    b127TrafficValue: traffic.posts30d,
    b127TrafficDone: traffic.done,
    b127ConcurrencyValue: concurrency.members30d,
    b127ConcurrencyDone: concurrency.done,
    b127LoadValue: load.messages30d,
    b127LoadDone: load.done,
    b127ScalingValue: scaling.membersTotal,
    b127ScalingDone: scaling.done,
    b127RecoveryValue: recovery.auditTotal,
    b127RecoveryDone: recovery.done,
  };
}
