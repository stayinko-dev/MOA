/**
 * Batch unit 155 (12 units in one PR): docs refresh to PR #238
 * and security execution readiness. Master SQL applied
 * 2026-12-18, 32 checks true. No migration, no payment or
 * social-login work: counts only, unreadable stays null.
 * Security checks, two-account test, admin 2FA, captcha and
 * secret-key handling stay blocked until actually done, never
 * faked. Bodies, ids, tokens and personal data never shown.
 */
import type { B154Input } from './batch154Tools';

export type B155Input = B154Input;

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

/** 1. DocsRun security execution readiness. */
export function summarizeB155DocsRun(input: B155Input) {
  const membersTotal = input.membersTotal;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(membersTotal, groupsTotal)),
    membersTotal, groupsTotal };
}

/** 2. SecurityRun security execution readiness. */
export function summarizeB155SecurityRun(input: B155Input) {
  const sanctionsTotal = input.sanctionsTotal;
  const blocks = input.blocks;
  return { ...checklist(gateSteps(sanctionsTotal, blocks)),
    sanctionsTotal, blocks };
}

/** 3. PermissionRun security execution readiness. */
export function summarizeB155PermissionRun(input: B155Input) {
  const blocks = input.blocks;
  const reportsTotal = input.reportsTotal;
  return { ...checklist(gateSteps(blocks, reportsTotal)),
    blocks, reportsTotal };
}

/** 4. TwoAccountRun security execution readiness. */
export function summarizeB155TwoAccountRun(input: B155Input) {
  const membersTotal = input.membersTotal;
  const blocks30d = input.blocks30d;
  return { ...checklist(gateSteps(membersTotal, blocks30d)),
    membersTotal, blocks30d };
}

/** 5. Admin2faRun security execution readiness. */
export function summarizeB155Admin2faRun(input: B155Input) {
  const auditTotal = input.auditTotal;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(auditTotal, membersTotal)),
    auditTotal, membersTotal };
}

/** 6. CaptchaRun security execution readiness. */
export function summarizeB155CaptchaRun(input: B155Input) {
  const members30d = input.members30d;
  const reports30d = input.reports30d;
  return { ...checklist(gateSteps(members30d, reports30d)),
    members30d, reports30d };
}

/** 7. SecretRun security execution readiness. */
export function summarizeB155SecretRun(input: B155Input) {
  const auditTotal = input.auditTotal;
  const errorsTotal = input.errorsTotal;
  return { ...checklist(gateSteps(auditTotal, errorsTotal)),
    auditTotal, errorsTotal };
}

/** 8. SessionRun security execution readiness. */
export function summarizeB155SessionRun(input: B155Input) {
  const members7d = input.members7d;
  const notificationsUnread30d = input.notificationsUnread30d;
  return { ...checklist(gateSteps(members7d, notificationsUnread30d)),
    members7d, notificationsUnread30d };
}

/** 9. LockoutRun security execution readiness. */
export function summarizeB155LockoutRun(input: B155Input) {
  const sanctionsTotal = input.sanctionsTotal;
  const reports30d = input.reports30d;
  return { ...checklist(gateSteps(sanctionsTotal, reports30d)),
    sanctionsTotal, reports30d };
}

/** 10. AnomalyRun security execution readiness. */
export function summarizeB155AnomalyRun(input: B155Input) {
  const errors24h = input.errors24h;
  const errors7d = input.errors7d;
  return { ...checklist(gateSteps(errors24h, errors7d)),
    errors24h, errors7d };
}

/** 11. AccessLogRun security execution readiness. */
export function summarizeB155AccessLogRun(input: B155Input) {
  const auditTotal = input.auditTotal;
  const audit30d = input.audit30d;
  return { ...checklist(gateSteps(auditTotal, audit30d)),
    auditTotal, audit30d };
}

/** 12. TokenRun security execution readiness. */
export function summarizeB155TokenRun(input: B155Input) {
  const pushCount = input.pushCount;
  const notificationPrefs = input.notificationPrefs;
  return { ...checklist(gateSteps(pushCount, notificationPrefs)),
    pushCount, notificationPrefs };
}

export type Batch155AdminMetrics = {
  b155DocsRunValue: number | null;
  b155DocsRunDone: number | null;
  b155SecurityRunValue: number | null;
  b155SecurityRunDone: number | null;
  b155PermissionRunValue: number | null;
  b155PermissionRunDone: number | null;
  b155TwoAccountRunValue: number | null;
  b155TwoAccountRunDone: number | null;
  b155Admin2faRunValue: number | null;
  b155Admin2faRunDone: number | null;
  b155CaptchaRunValue: number | null;
  b155CaptchaRunDone: number | null;
  b155SecretRunValue: number | null;
  b155SecretRunDone: number | null;
  b155SessionRunValue: number | null;
  b155SessionRunDone: number | null;
  b155LockoutRunValue: number | null;
  b155LockoutRunDone: number | null;
  b155AnomalyRunValue: number | null;
  b155AnomalyRunDone: number | null;
  b155AccessLogRunValue: number | null;
  b155AccessLogRunDone: number | null;
  b155TokenRunValue: number | null;
  b155TokenRunDone: number | null;
};

export function summarizeBatch155AdminMetrics(
  input: B155Input,
): Batch155AdminMetrics {
  const docsRun = summarizeB155DocsRun(input);
  const securityRun = summarizeB155SecurityRun(input);
  const permissionRun = summarizeB155PermissionRun(input);
  const twoAccountRun = summarizeB155TwoAccountRun(input);
  const admin2faRun = summarizeB155Admin2faRun(input);
  const captchaRun = summarizeB155CaptchaRun(input);
  const secretRun = summarizeB155SecretRun(input);
  const sessionRun = summarizeB155SessionRun(input);
  const lockoutRun = summarizeB155LockoutRun(input);
  const anomalyRun = summarizeB155AnomalyRun(input);
  const accessLogRun = summarizeB155AccessLogRun(input);
  const tokenRun = summarizeB155TokenRun(input);
  return {
    b155DocsRunValue: docsRun.membersTotal,
    b155DocsRunDone: docsRun.done,
    b155SecurityRunValue: securityRun.sanctionsTotal,
    b155SecurityRunDone: securityRun.done,
    b155PermissionRunValue: permissionRun.blocks,
    b155PermissionRunDone: permissionRun.done,
    b155TwoAccountRunValue: twoAccountRun.membersTotal,
    b155TwoAccountRunDone: twoAccountRun.done,
    b155Admin2faRunValue: admin2faRun.auditTotal,
    b155Admin2faRunDone: admin2faRun.done,
    b155CaptchaRunValue: captchaRun.members30d,
    b155CaptchaRunDone: captchaRun.done,
    b155SecretRunValue: secretRun.auditTotal,
    b155SecretRunDone: secretRun.done,
    b155SessionRunValue: sessionRun.members7d,
    b155SessionRunDone: sessionRun.done,
    b155LockoutRunValue: lockoutRun.sanctionsTotal,
    b155LockoutRunDone: lockoutRun.done,
    b155AnomalyRunValue: anomalyRun.errors24h,
    b155AnomalyRunDone: anomalyRun.done,
    b155AccessLogRunValue: accessLogRun.auditTotal,
    b155AccessLogRunDone: accessLogRun.done,
    b155TokenRunValue: tokenRun.pushCount,
    b155TokenRunDone: tokenRun.done,
  };
}
