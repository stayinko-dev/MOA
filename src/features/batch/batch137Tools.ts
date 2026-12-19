/**
 * Batch unit 137 (12 units in one PR): security and permission
 * verification readiness.
 * Master SQL applied 2026-12-18, 32 checks true.
 * No migration: counts only, unreadable stays null. Security and
 * permission checks, the two-account test, admin two-factor,
 * captcha, secret-key, session and token checks, lockout and
 * anomaly policy, access-log review and the incident drill stay
 * blocked until actually done, never faked.
 * Bodies, ids and personal data are never shown.
 */
import type { B136Input } from './batch136Tools';

export type B137Input = B136Input;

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


/** 1. SecurityCheck readiness. */
export function summarizeB137SecurityCheck(input: B137Input) {
  const reportsTotal = input.reportsTotal;
  const sanctionsTotal = input.sanctionsTotal;
  return { ...checklist(gateSteps(reportsTotal, sanctionsTotal)),
    reportsTotal, sanctionsTotal };
}


/** 2. PermissionCheck readiness. */
export function summarizeB137PermissionCheck(input: B137Input) {
  const auditTotal = input.auditTotal;
  const blocks = input.blocks;
  return { ...checklist(gateSteps(auditTotal, blocks)),
    auditTotal, blocks };
}


/** 3. TwoAccount readiness. */
export function summarizeB137TwoAccount(input: B137Input) {
  const membersTotal = input.membersTotal;
  const reports30d = input.reports30d;
  return { ...checklist(gateSteps(membersTotal, reports30d)),
    membersTotal, reports30d };
}


/** 4. Admin2fa readiness. */
export function summarizeB137Admin2fa(input: B137Input) {
  const audit30d = input.audit30d;
  const auditTotal = input.auditTotal;
  return { ...checklist(gateSteps(audit30d, auditTotal)),
    audit30d, auditTotal };
}


/** 5. Captcha readiness. */
export function summarizeB137Captcha(input: B137Input) {
  const members7d = input.members7d;
  const members30d = input.members30d;
  return { ...checklist(gateSteps(members7d, members30d)),
    members7d, members30d };
}


/** 6. SecretKey readiness. */
export function summarizeB137SecretKey(input: B137Input) {
  const errorsTotal = input.errorsTotal;
  const auditTotal = input.auditTotal;
  return { ...checklist(gateSteps(errorsTotal, auditTotal)),
    errorsTotal, auditTotal };
}


/** 7. SessionCheck readiness. */
export function summarizeB137SessionCheck(input: B137Input) {
  const membersTotal = input.membersTotal;
  const pushCount = input.pushCount;
  return { ...checklist(gateSteps(membersTotal, pushCount)),
    membersTotal, pushCount };
}


/** 8. LoginLockout readiness. */
export function summarizeB137LoginLockout(input: B137Input) {
  const errors24h = input.errors24h;
  const errors7d = input.errors7d;
  return { ...checklist(gateSteps(errors24h, errors7d)),
    errors24h, errors7d };
}


/** 9. Anomaly readiness. */
export function summarizeB137Anomaly(input: B137Input) {
  const reports30d = input.reports30d;
  const sanctionsTotal = input.sanctionsTotal;
  return { ...checklist(gateSteps(reports30d, sanctionsTotal)),
    reports30d, sanctionsTotal };
}


/** 10. AccessLog readiness. */
export function summarizeB137AccessLog(input: B137Input) {
  const auditTotal = input.auditTotal;
  const audit30d = input.audit30d;
  return { ...checklist(gateSteps(auditTotal, audit30d)),
    auditTotal, audit30d };
}


/** 11. TokenCheck readiness. */
export function summarizeB137TokenCheck(input: B137Input) {
  const pushCount = input.pushCount;
  const notificationPrefs = input.notificationPrefs;
  return { ...checklist(gateSteps(pushCount, notificationPrefs)),
    pushCount, notificationPrefs };
}


/** 12. SecurityIncident readiness. */
export function summarizeB137SecurityIncident(input: B137Input) {
  const errors7d = input.errors7d;
  const reportsTotal = input.reportsTotal;
  return { ...checklist(gateSteps(errors7d, reportsTotal)),
    errors7d, reportsTotal };
}


export type Batch137AdminMetrics = {
  b137SecurityCheckValue: number | null;
  b137SecurityCheckDone: number | null;
  b137PermissionCheckValue: number | null;
  b137PermissionCheckDone: number | null;
  b137TwoAccountValue: number | null;
  b137TwoAccountDone: number | null;
  b137Admin2faValue: number | null;
  b137Admin2faDone: number | null;
  b137CaptchaValue: number | null;
  b137CaptchaDone: number | null;
  b137SecretKeyValue: number | null;
  b137SecretKeyDone: number | null;
  b137SessionCheckValue: number | null;
  b137SessionCheckDone: number | null;
  b137LoginLockoutValue: number | null;
  b137LoginLockoutDone: number | null;
  b137AnomalyValue: number | null;
  b137AnomalyDone: number | null;
  b137AccessLogValue: number | null;
  b137AccessLogDone: number | null;
  b137TokenCheckValue: number | null;
  b137TokenCheckDone: number | null;
  b137SecurityIncidentValue: number | null;
  b137SecurityIncidentDone: number | null;
};

export function summarizeBatch137AdminMetrics(
  input: B137Input,
): Batch137AdminMetrics {
  const securityCheck = summarizeB137SecurityCheck(input);
  const permissionCheck = summarizeB137PermissionCheck(input);
  const twoAccount = summarizeB137TwoAccount(input);
  const admin2fa = summarizeB137Admin2fa(input);
  const captcha = summarizeB137Captcha(input);
  const secretKey = summarizeB137SecretKey(input);
  const sessionCheck = summarizeB137SessionCheck(input);
  const loginLockout = summarizeB137LoginLockout(input);
  const anomaly = summarizeB137Anomaly(input);
  const accessLog = summarizeB137AccessLog(input);
  const tokenCheck = summarizeB137TokenCheck(input);
  const securityIncident = summarizeB137SecurityIncident(input);
  return {
    b137SecurityCheckValue: securityCheck.reportsTotal,
    b137SecurityCheckDone: securityCheck.done,
    b137PermissionCheckValue: permissionCheck.auditTotal,
    b137PermissionCheckDone: permissionCheck.done,
    b137TwoAccountValue: twoAccount.membersTotal,
    b137TwoAccountDone: twoAccount.done,
    b137Admin2faValue: admin2fa.audit30d,
    b137Admin2faDone: admin2fa.done,
    b137CaptchaValue: captcha.members7d,
    b137CaptchaDone: captcha.done,
    b137SecretKeyValue: secretKey.errorsTotal,
    b137SecretKeyDone: secretKey.done,
    b137SessionCheckValue: sessionCheck.membersTotal,
    b137SessionCheckDone: sessionCheck.done,
    b137LoginLockoutValue: loginLockout.errors24h,
    b137LoginLockoutDone: loginLockout.done,
    b137AnomalyValue: anomaly.reports30d,
    b137AnomalyDone: anomaly.done,
    b137AccessLogValue: accessLog.auditTotal,
    b137AccessLogDone: accessLog.done,
    b137TokenCheckValue: tokenCheck.pushCount,
    b137TokenCheckDone: tokenCheck.done,
    b137SecurityIncidentValue: securityIncident.errors7d,
    b137SecurityIncidentDone: securityIncident.done,
  };
}
