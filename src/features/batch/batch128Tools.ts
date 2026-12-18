/**
 * Batch unit 128 (12 units in one PR): launch-gate closing, round 15.
 * Units 1-2 refresh launch docs/panel to PR #211. Units 3-12:
 * security/permission audit, access log, secret key, token,
 * session, password policy, account lock, anomalous login and
 * security incident response checks. No migration: counts only,
 * unreadable stays null. Passwords, tokens, secret keys, ids,
 * reasons, locations and devices are never read or shown.
 */
import type { B127Input } from './batch127Tools';

export type B128Input = B127Input;

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});
const readableTables = (input: B128Input) => (
  input.probes === null ? null
    : input.probes.filter((p) => p.readable === true).length);
const probeTotal = (input: B128Input) => (
  input.probes === null ? null : input.probes.length);

/** 3. SecAudit. */
export function summarizeB128SecAudit(input: B128Input) {
  const steps = [
    { id: 'auditReadable', done: input.auditTotal !== null },
    { id: 'policyDecided', done: false },
    { id: 'ownerDecided', done: false },
  ];
  return { ...checklist(steps),
    auditTotal: input.auditTotal, audit30d: input.audit30d };
}

/** 4. PermAudit. */
export function summarizeB128PermAudit(input: B128Input) {
  const steps = [
    { id: 'reportsReadable', done: input.reportsTotal !== null },
    { id: 'policyDecided', done: false },
    { id: 'ownerDecided', done: false },
  ];
  return { ...checklist(steps),
    reportsTotal: input.reportsTotal, blocks30d: input.blocks30d };
}

/** 5. AccessLog. */
export function summarizeB128AccessLog(input: B128Input) {
  const steps = [
    { id: 'auditReadable', done: input.audit30d !== null },
    { id: 'policyDecided', done: false },
    { id: 'ownerDecided', done: false },
  ];
  return { ...checklist(steps),
    audit30d: input.audit30d, errors7d: input.errors7d };
}

/** 6. SecretKey. */
export function summarizeB128SecretKey(input: B128Input) {
  const steps = [
    { id: 'tablesReadable', done: readableTables(input) !== null },
    { id: 'policyDecided', done: false },
    { id: 'ownerDecided', done: false },
  ];
  return { ...checklist(steps),
    readableTables: readableTables(input), probeTotal: probeTotal(input) };
}

/** 7. Token. */
export function summarizeB128Token(input: B128Input) {
  const steps = [
    { id: 'pushReadable', done: input.pushCount !== null },
    { id: 'policyDecided', done: false },
    { id: 'ownerDecided', done: false },
  ];
  return { ...checklist(steps),
    pushCount: input.pushCount, notificationPrefs: input.notificationPrefs };
}

/** 8. Session. */
export function summarizeB128Session(input: B128Input) {
  const steps = [
    { id: 'membersReadable', done: input.members30d !== null },
    { id: 'policyDecided', done: false },
    { id: 'ownerDecided', done: false },
  ];
  return { ...checklist(steps),
    members30d: input.members30d, membersTotal: input.membersTotal };
}

/** 9. PasswordPolicy. */
export function summarizeB128PasswordPolicy(input: B128Input) {
  const steps = [
    { id: 'membersReadable', done: input.membersTotal !== null },
    { id: 'policyDecided', done: false },
    { id: 'ownerDecided', done: false },
  ];
  return { ...checklist(steps),
    membersTotal: input.membersTotal, onboardingCompleted: input.onboardingCompleted };
}

/** 10. AccountLock. */
export function summarizeB128AccountLock(input: B128Input) {
  const steps = [
    { id: 'sanctionsReadable', done: input.sanctionsTotal !== null },
    { id: 'policyDecided', done: false },
    { id: 'ownerDecided', done: false },
  ];
  return { ...checklist(steps),
    sanctionsTotal: input.sanctionsTotal, reports30d: input.reports30d };
}

/** 11. AnomalyLogin. */
export function summarizeB128AnomalyLogin(input: B128Input) {
  const steps = [
    { id: 'errorsReadable', done: input.errors24h !== null },
    { id: 'policyDecided', done: false },
    { id: 'ownerDecided', done: false },
  ];
  return { ...checklist(steps),
    errors24h: input.errors24h, errors7d: input.errors7d };
}

/** 12. SecIncident. */
export function summarizeB128SecIncident(input: B128Input) {
  const steps = [
    { id: 'supportReadable', done: input.supportOpen !== null },
    { id: 'policyDecided', done: false },
    { id: 'ownerDecided', done: false },
  ];
  return { ...checklist(steps),
    supportOpen: input.supportOpen, errors24h: input.errors24h };
}

export type Batch128AdminMetrics = {
  b128SecAuditValue: number | null;
  b128SecAuditDone: number | null;
  b128PermAuditValue: number | null;
  b128PermAuditDone: number | null;
  b128AccessLogValue: number | null;
  b128AccessLogDone: number | null;
  b128SecretKeyValue: number | null;
  b128SecretKeyDone: number | null;
  b128TokenValue: number | null;
  b128TokenDone: number | null;
  b128SessionValue: number | null;
  b128SessionDone: number | null;
  b128PasswordPolicyValue: number | null;
  b128PasswordPolicyDone: number | null;
  b128AccountLockValue: number | null;
  b128AccountLockDone: number | null;
  b128AnomalyLoginValue: number | null;
  b128AnomalyLoginDone: number | null;
  b128SecIncidentValue: number | null;
  b128SecIncidentDone: number | null;
};

export function summarizeBatch128AdminMetrics(
  input: B128Input,
): Batch128AdminMetrics {
  const secAudit = summarizeB128SecAudit(input);
  const permAudit = summarizeB128PermAudit(input);
  const accessLog = summarizeB128AccessLog(input);
  const secretKey = summarizeB128SecretKey(input);
  const token = summarizeB128Token(input);
  const session = summarizeB128Session(input);
  const passwordPolicy = summarizeB128PasswordPolicy(input);
  const accountLock = summarizeB128AccountLock(input);
  const anomalyLogin = summarizeB128AnomalyLogin(input);
  const secIncident = summarizeB128SecIncident(input);
  return {
    b128SecAuditValue: secAudit.auditTotal,
    b128SecAuditDone: secAudit.done,
    b128PermAuditValue: permAudit.reportsTotal,
    b128PermAuditDone: permAudit.done,
    b128AccessLogValue: accessLog.audit30d,
    b128AccessLogDone: accessLog.done,
    b128SecretKeyValue: secretKey.readableTables,
    b128SecretKeyDone: secretKey.done,
    b128TokenValue: token.pushCount,
    b128TokenDone: token.done,
    b128SessionValue: session.members30d,
    b128SessionDone: session.done,
    b128PasswordPolicyValue: passwordPolicy.membersTotal,
    b128PasswordPolicyDone: passwordPolicy.done,
    b128AccountLockValue: accountLock.sanctionsTotal,
    b128AccountLockDone: accountLock.done,
    b128AnomalyLoginValue: anomalyLogin.errors24h,
    b128AnomalyLoginDone: anomalyLogin.done,
    b128SecIncidentValue: secIncident.supportOpen,
    b128SecIncidentDone: secIncident.done,
  };
}
