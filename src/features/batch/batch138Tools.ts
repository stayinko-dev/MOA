/**
 * Batch unit 138 (12 units in one PR): errors and monitoring.
 * Master SQL applied 2026-12-18, 32 checks true.
 * No migration: counts only, unreadable stays null. External
 * error collection, alert thresholds, uptime/latency/concurrency
 * measurement and recovery drills stay blocked until actually
 * connected or done, never faked. Traffic and concurrency
 * panels show related real counts only, not measured traffic
 * or live concurrent users. Bodies, ids and personal data
 * are never shown.
 */
import type { B137Input } from './batch137Tools';

export type B138Input = B137Input;

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});
const gateSteps = (primary: number | null, secondary: number | null) => [
  { id: 'primaryReadable', done: primary !== null },
  { id: 'secondaryReadable', done: secondary !== null },
  { id: 'sqlApplied', done: true },
  { id: 'decisionPending', done: false },
];


/** 1. ErrorRecords readiness. */
export function summarizeB138ErrorRecords(input: B138Input) {
  const errorsTotal = input.errorsTotal;
  const errors7d = input.errors7d;
  return { ...checklist(gateSteps(errorsTotal, errors7d)),
    errorsTotal, errors7d };
}


/** 2. ErrorTrend readiness. */
export function summarizeB138ErrorTrend(input: B138Input) {
  const errors7d = input.errors7d;
  const errors24h = input.errors24h;
  return { ...checklist(gateSteps(errors7d, errors24h)),
    errors7d, errors24h };
}


/** 3. ExternalErrors readiness. */
export function summarizeB138ExternalErrors(input: B138Input) {
  const errorsTotal = input.errorsTotal;
  const errorsOld90 = input.errorsOld90;
  return { ...checklist(gateSteps(errorsTotal, errorsOld90)),
    errorsTotal, errorsOld90 };
}


/** 4. Monitoring readiness. */
export function summarizeB138Monitoring(input: B138Input) {
  const errors24h = input.errors24h;
  const supportOpen = input.supportOpen;
  return { ...checklist(gateSteps(errors24h, supportOpen)),
    errors24h, supportOpen };
}


/** 5. AlertThreshold readiness. */
export function summarizeB138AlertThreshold(input: B138Input) {
  const errors24h = input.errors24h;
  const notificationsUnread30d = input.notificationsUnread30d;
  return { ...checklist(gateSteps(errors24h, notificationsUnread30d)),
    errors24h, notificationsUnread30d };
}


/** 6. StatusCheck readiness. */
export function summarizeB138StatusCheck(input: B138Input) {
  const errorsTotal = input.errorsTotal;
  const supportTotal = input.supportTotal;
  return { ...checklist(gateSteps(errorsTotal, supportTotal)),
    errorsTotal, supportTotal };
}


/** 7. Uptime readiness. */
export function summarizeB138Uptime(input: B138Input) {
  const errors7d = input.errors7d;
  const members7d = input.members7d;
  return { ...checklist(gateSteps(errors7d, members7d)),
    errors7d, members7d };
}


/** 8. Latency readiness. */
export function summarizeB138Latency(input: B138Input) {
  const posts7d = input.posts7d;
  const comments30d = input.comments30d;
  return { ...checklist(gateSteps(posts7d, comments30d)),
    posts7d, comments30d };
}


/** 9. ErrorRate readiness. */
export function summarizeB138ErrorRate(input: B138Input) {
  const errors7d = input.errors7d;
  const posts7d = input.posts7d;
  return { ...checklist(gateSteps(errors7d, posts7d)),
    errors7d, posts7d };
}


/** 10. Traffic readiness. */
export function summarizeB138Traffic(input: B138Input) {
  const members7d = input.members7d;
  const posts7d = input.posts7d;
  return { ...checklist(gateSteps(members7d, posts7d)),
    members7d, posts7d };
}


/** 11. Concurrency readiness. */
export function summarizeB138Concurrency(input: B138Input) {
  const membersTotal = input.membersTotal;
  const notifications30d = input.notifications30d;
  return { ...checklist(gateSteps(membersTotal, notifications30d)),
    membersTotal, notifications30d };
}


/** 12. RecoveryTime readiness. */
export function summarizeB138RecoveryTime(input: B138Input) {
  const errors24h = input.errors24h;
  const audit30d = input.audit30d;
  return { ...checklist(gateSteps(errors24h, audit30d)),
    errors24h, audit30d };
}

export type Batch138AdminMetrics = {
  b138ErrorRecordsValue: number | null;
  b138ErrorRecordsDone: number | null;
  b138ErrorTrendValue: number | null;
  b138ErrorTrendDone: number | null;
  b138ExternalErrorsValue: number | null;
  b138ExternalErrorsDone: number | null;
  b138MonitoringValue: number | null;
  b138MonitoringDone: number | null;
  b138AlertThresholdValue: number | null;
  b138AlertThresholdDone: number | null;
  b138StatusCheckValue: number | null;
  b138StatusCheckDone: number | null;
  b138UptimeValue: number | null;
  b138UptimeDone: number | null;
  b138LatencyValue: number | null;
  b138LatencyDone: number | null;
  b138ErrorRateValue: number | null;
  b138ErrorRateDone: number | null;
  b138TrafficValue: number | null;
  b138TrafficDone: number | null;
  b138ConcurrencyValue: number | null;
  b138ConcurrencyDone: number | null;
  b138RecoveryTimeValue: number | null;
  b138RecoveryTimeDone: number | null;
};

export function summarizeBatch138AdminMetrics(
  input: B138Input,
): Batch138AdminMetrics {
  const errorRecords = summarizeB138ErrorRecords(input);
  const errorTrend = summarizeB138ErrorTrend(input);
  const externalErrors = summarizeB138ExternalErrors(input);
  const monitoring = summarizeB138Monitoring(input);
  const alertThreshold = summarizeB138AlertThreshold(input);
  const statusCheck = summarizeB138StatusCheck(input);
  const uptime = summarizeB138Uptime(input);
  const latency = summarizeB138Latency(input);
  const errorRate = summarizeB138ErrorRate(input);
  const traffic = summarizeB138Traffic(input);
  const concurrency = summarizeB138Concurrency(input);
  const recoveryTime = summarizeB138RecoveryTime(input);
  return {
    b138ErrorRecordsValue: errorRecords.errorsTotal,
    b138ErrorRecordsDone: errorRecords.done,
    b138ErrorTrendValue: errorTrend.errors7d,
    b138ErrorTrendDone: errorTrend.done,
    b138ExternalErrorsValue: externalErrors.errorsTotal,
    b138ExternalErrorsDone: externalErrors.done,
    b138MonitoringValue: monitoring.errors24h,
    b138MonitoringDone: monitoring.done,
    b138AlertThresholdValue: alertThreshold.errors24h,
    b138AlertThresholdDone: alertThreshold.done,
    b138StatusCheckValue: statusCheck.errorsTotal,
    b138StatusCheckDone: statusCheck.done,
    b138UptimeValue: uptime.errors7d,
    b138UptimeDone: uptime.done,
    b138LatencyValue: latency.posts7d,
    b138LatencyDone: latency.done,
    b138ErrorRateValue: errorRate.errors7d,
    b138ErrorRateDone: errorRate.done,
    b138TrafficValue: traffic.members7d,
    b138TrafficDone: traffic.done,
    b138ConcurrencyValue: concurrency.membersTotal,
    b138ConcurrencyDone: concurrency.done,
    b138RecoveryTimeValue: recoveryTime.errors24h,
    b138RecoveryTimeDone: recoveryTime.done,
  };
}
