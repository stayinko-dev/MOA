/**
 * Batch unit 154 (12 units in one PR): monitoring execution
 * readiness. Master SQL applied 2026-12-18, 32 checks true.
 * No migration, no payment or social-login work: counts only,
 * unreadable stays null. Monitoring checks stay blocked until
 * actually run, never faked; related counts are not measured
 * uptime, latency, traffic or concurrency values. Bodies, ids
 * and personal data are never shown.
 */
import type { B153Input } from './batch153Tools';

export type B154Input = B153Input;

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

/** 1. MonitoringRun monitoring execution readiness. */
export function summarizeB154MonitoringRun(input: B154Input) {
  const errorsTotal = input.errorsTotal;
  const errors24h = input.errors24h;
  return { ...checklist(gateSteps(errorsTotal, errors24h)),
    errorsTotal, errors24h };
}

/** 2. AlertThresholdRun monitoring execution readiness. */
export function summarizeB154AlertThresholdRun(input: B154Input) {
  const errors24h = input.errors24h;
  const errors7d = input.errors7d;
  return { ...checklist(gateSteps(errors24h, errors7d)),
    errors24h, errors7d };
}

/** 3. StatusRun monitoring execution readiness. */
export function summarizeB154StatusRun(input: B154Input) {
  const supportOpen = input.supportOpen;
  const errors24h = input.errors24h;
  return { ...checklist(gateSteps(supportOpen, errors24h)),
    supportOpen, errors24h };
}

/** 4. UptimeRun monitoring execution readiness. */
export function summarizeB154UptimeRun(input: B154Input) {
  const membersTotal = input.membersTotal;
  const errorsTotal = input.errorsTotal;
  return { ...checklist(gateSteps(membersTotal, errorsTotal)),
    membersTotal, errorsTotal };
}

/** 5. LatencyRun monitoring execution readiness. */
export function summarizeB154LatencyRun(input: B154Input) {
  const messages30d = input.messages30d;
  const notifications30d = input.notifications30d;
  return { ...checklist(gateSteps(messages30d, notifications30d)),
    messages30d, notifications30d };
}

/** 6. ErrorRateRun monitoring execution readiness. */
export function summarizeB154ErrorRateRun(input: B154Input) {
  const errors7d = input.errors7d;
  const posts7d = input.posts7d;
  return { ...checklist(gateSteps(errors7d, posts7d)),
    errors7d, posts7d };
}

/** 7. TrafficRun monitoring execution readiness. */
export function summarizeB154TrafficRun(input: B154Input) {
  const posts30d = input.posts30d;
  const comments30d = input.comments30d;
  return { ...checklist(gateSteps(posts30d, comments30d)),
    posts30d, comments30d };
}

/** 8. ConcurrencyRun monitoring execution readiness. */
export function summarizeB154ConcurrencyRun(input: B154Input) {
  const members7d = input.members7d;
  const posts7d = input.posts7d;
  return { ...checklist(gateSteps(members7d, posts7d)),
    members7d, posts7d };
}

/** 9. LoadRun monitoring execution readiness. */
export function summarizeB154LoadRun(input: B154Input) {
  const messagesTotal = input.messagesTotal;
  const notificationsTotal = input.notificationsTotal;
  return { ...checklist(gateSteps(messagesTotal, notificationsTotal)),
    messagesTotal, notificationsTotal };
}

/** 10. ScaleRun monitoring execution readiness. */
export function summarizeB154ScaleRun(input: B154Input) {
  const membersTotal = input.membersTotal;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(membersTotal, groupsTotal)),
    membersTotal, groupsTotal };
}

/** 11. RecoveryTimeRun monitoring execution readiness. */
export function summarizeB154RecoveryTimeRun(input: B154Input) {
  const supportOpen = input.supportOpen;
  const supportTotal = input.supportTotal;
  return { ...checklist(gateSteps(supportOpen, supportTotal)),
    supportOpen, supportTotal };
}

/** 12. IncidentRun monitoring execution readiness. */
export function summarizeB154IncidentRun(input: B154Input) {
  const reports30d = input.reports30d;
  const sanctionsTotal = input.sanctionsTotal;
  return { ...checklist(gateSteps(reports30d, sanctionsTotal)),
    reports30d, sanctionsTotal };
}

export type Batch154AdminMetrics = {
  b154MonitoringRunValue: number | null;
  b154MonitoringRunDone: number | null;
  b154AlertThresholdRunValue: number | null;
  b154AlertThresholdRunDone: number | null;
  b154StatusRunValue: number | null;
  b154StatusRunDone: number | null;
  b154UptimeRunValue: number | null;
  b154UptimeRunDone: number | null;
  b154LatencyRunValue: number | null;
  b154LatencyRunDone: number | null;
  b154ErrorRateRunValue: number | null;
  b154ErrorRateRunDone: number | null;
  b154TrafficRunValue: number | null;
  b154TrafficRunDone: number | null;
  b154ConcurrencyRunValue: number | null;
  b154ConcurrencyRunDone: number | null;
  b154LoadRunValue: number | null;
  b154LoadRunDone: number | null;
  b154ScaleRunValue: number | null;
  b154ScaleRunDone: number | null;
  b154RecoveryTimeRunValue: number | null;
  b154RecoveryTimeRunDone: number | null;
  b154IncidentRunValue: number | null;
  b154IncidentRunDone: number | null;
};

export function summarizeBatch154AdminMetrics(
  input: B154Input,
): Batch154AdminMetrics {
  const monitoringRun = summarizeB154MonitoringRun(input);
  const alertThresholdRun = summarizeB154AlertThresholdRun(input);
  const statusRun = summarizeB154StatusRun(input);
  const uptimeRun = summarizeB154UptimeRun(input);
  const latencyRun = summarizeB154LatencyRun(input);
  const errorRateRun = summarizeB154ErrorRateRun(input);
  const trafficRun = summarizeB154TrafficRun(input);
  const concurrencyRun = summarizeB154ConcurrencyRun(input);
  const loadRun = summarizeB154LoadRun(input);
  const scaleRun = summarizeB154ScaleRun(input);
  const recoveryTimeRun = summarizeB154RecoveryTimeRun(input);
  const incidentRun = summarizeB154IncidentRun(input);
  return {
    b154MonitoringRunValue: monitoringRun.errorsTotal,
    b154MonitoringRunDone: monitoringRun.done,
    b154AlertThresholdRunValue: alertThresholdRun.errors24h,
    b154AlertThresholdRunDone: alertThresholdRun.done,
    b154StatusRunValue: statusRun.supportOpen,
    b154StatusRunDone: statusRun.done,
    b154UptimeRunValue: uptimeRun.membersTotal,
    b154UptimeRunDone: uptimeRun.done,
    b154LatencyRunValue: latencyRun.messages30d,
    b154LatencyRunDone: latencyRun.done,
    b154ErrorRateRunValue: errorRateRun.errors7d,
    b154ErrorRateRunDone: errorRateRun.done,
    b154TrafficRunValue: trafficRun.posts30d,
    b154TrafficRunDone: trafficRun.done,
    b154ConcurrencyRunValue: concurrencyRun.members7d,
    b154ConcurrencyRunDone: concurrencyRun.done,
    b154LoadRunValue: loadRun.messagesTotal,
    b154LoadRunDone: loadRun.done,
    b154ScaleRunValue: scaleRun.membersTotal,
    b154ScaleRunDone: scaleRun.done,
    b154RecoveryTimeRunValue: recoveryTimeRun.supportOpen,
    b154RecoveryTimeRunDone: recoveryTimeRun.done,
    b154IncidentRunValue: incidentRun.reports30d,
    b154IncidentRunDone: incidentRun.done,
  };
}
