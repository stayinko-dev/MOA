import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB137SecurityCheck, summarizeB137PermissionCheck, summarizeB137TwoAccount, summarizeB137Admin2fa, summarizeB137Captcha, summarizeB137SecretKey, summarizeB137SessionCheck, summarizeB137LoginLockout, summarizeB137Anomaly, summarizeB137AccessLog, summarizeB137TokenCheck, summarizeB137SecurityIncident,
} from '../batch/batch137Tools';
import { loadBatch137Data, type Batch137Data } from './batch137Data';

/** Batch unit 137 admin panels, lazy-loaded: security and permissions. */
export default function Batch137AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch137Tools;
  const [data, setData] = useState<Batch137Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch137Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { securityCheck: summarizeB137SecurityCheck(data), permissionCheck: summarizeB137PermissionCheck(data), twoAccount: summarizeB137TwoAccount(data), admin2fa: summarizeB137Admin2fa(data), captcha: summarizeB137Captcha(data), secretKey: summarizeB137SecretKey(data), sessionCheck: summarizeB137SessionCheck(data), loginLockout: summarizeB137LoginLockout(data), anomaly: summarizeB137Anomaly(data), accessLog: summarizeB137AccessLog(data), tokenCheck: summarizeB137TokenCheck(data), securityIncident: summarizeB137SecurityIncident(data) } : null), [data]);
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
      {checklistPanel(text.securityCheckT, fill(text.securityCheckS, {
        d: panels.securityCheck.done, t: panels.securityCheck.total, o: num(panels.securityCheck.reportsTotal), t2: num(panels.securityCheck.sanctionsTotal),
      }), panels.securityCheck.steps,
      text.securityCheckSteps as Record<string, string>, text.securityCheckNote)}
      {checklistPanel(text.permissionCheckT, fill(text.permissionCheckS, {
        d: panels.permissionCheck.done, t: panels.permissionCheck.total, o: num(panels.permissionCheck.auditTotal), t2: num(panels.permissionCheck.blocks),
      }), panels.permissionCheck.steps,
      text.permissionCheckSteps as Record<string, string>, text.permissionCheckNote)}
      {checklistPanel(text.twoAccountT, fill(text.twoAccountS, {
        d: panels.twoAccount.done, t: panels.twoAccount.total, o: num(panels.twoAccount.membersTotal), t2: num(panels.twoAccount.reports30d),
      }), panels.twoAccount.steps,
      text.twoAccountSteps as Record<string, string>, text.twoAccountNote)}
      {checklistPanel(text.admin2faT, fill(text.admin2faS, {
        d: panels.admin2fa.done, t: panels.admin2fa.total, o: num(panels.admin2fa.audit30d), t2: num(panels.admin2fa.auditTotal),
      }), panels.admin2fa.steps,
      text.admin2faSteps as Record<string, string>, text.admin2faNote)}
      {checklistPanel(text.captchaT, fill(text.captchaS, {
        d: panels.captcha.done, t: panels.captcha.total, o: num(panels.captcha.members7d), t2: num(panels.captcha.members30d),
      }), panels.captcha.steps,
      text.captchaSteps as Record<string, string>, text.captchaNote)}
      {checklistPanel(text.secretKeyT, fill(text.secretKeyS, {
        d: panels.secretKey.done, t: panels.secretKey.total, o: num(panels.secretKey.errorsTotal), t2: num(panels.secretKey.auditTotal),
      }), panels.secretKey.steps,
      text.secretKeySteps as Record<string, string>, text.secretKeyNote)}
      {checklistPanel(text.sessionCheckT, fill(text.sessionCheckS, {
        d: panels.sessionCheck.done, t: panels.sessionCheck.total, o: num(panels.sessionCheck.membersTotal), t2: num(panels.sessionCheck.pushCount),
      }), panels.sessionCheck.steps,
      text.sessionCheckSteps as Record<string, string>, text.sessionCheckNote)}
      {checklistPanel(text.loginLockoutT, fill(text.loginLockoutS, {
        d: panels.loginLockout.done, t: panels.loginLockout.total, o: num(panels.loginLockout.errors24h), t2: num(panels.loginLockout.errors7d),
      }), panels.loginLockout.steps,
      text.loginLockoutSteps as Record<string, string>, text.loginLockoutNote)}
      {checklistPanel(text.anomalyT, fill(text.anomalyS, {
        d: panels.anomaly.done, t: panels.anomaly.total, o: num(panels.anomaly.reports30d), t2: num(panels.anomaly.sanctionsTotal),
      }), panels.anomaly.steps,
      text.anomalySteps as Record<string, string>, text.anomalyNote)}
      {checklistPanel(text.accessLogT, fill(text.accessLogS, {
        d: panels.accessLog.done, t: panels.accessLog.total, o: num(panels.accessLog.auditTotal), t2: num(panels.accessLog.audit30d),
      }), panels.accessLog.steps,
      text.accessLogSteps as Record<string, string>, text.accessLogNote)}
      {checklistPanel(text.tokenCheckT, fill(text.tokenCheckS, {
        d: panels.tokenCheck.done, t: panels.tokenCheck.total, o: num(panels.tokenCheck.pushCount), t2: num(panels.tokenCheck.notificationPrefs),
      }), panels.tokenCheck.steps,
      text.tokenCheckSteps as Record<string, string>, text.tokenCheckNote)}
      {checklistPanel(text.securityIncidentT, fill(text.securityIncidentS, {
        d: panels.securityIncident.done, t: panels.securityIncident.total, o: num(panels.securityIncident.errors7d), t2: num(panels.securityIncident.reportsTotal),
      }), panels.securityIncident.steps,
      text.securityIncidentSteps as Record<string, string>, text.securityIncidentNote)}
    </section>
  );
}
