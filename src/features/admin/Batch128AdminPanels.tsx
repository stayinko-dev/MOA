import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB128SecAudit, summarizeB128PermAudit, summarizeB128AccessLog, summarizeB128SecretKey, summarizeB128Token, summarizeB128Session, summarizeB128PasswordPolicy, summarizeB128AccountLock, summarizeB128AnomalyLogin, summarizeB128SecIncident,
} from '../batch/batch128Tools';
import { loadBatch128Data, type Batch128Data } from './batch128Data';

/** Batch unit 128 admin panels, lazy-loaded: security checks. */
export default function Batch128AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch128Tools;
  const [data, setData] = useState<Batch128Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch128Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { secAudit: summarizeB128SecAudit(data), permAudit: summarizeB128PermAudit(data), accessLog: summarizeB128AccessLog(data), secretKey: summarizeB128SecretKey(data), token: summarizeB128Token(data), session: summarizeB128Session(data), passwordPolicy: summarizeB128PasswordPolicy(data), accountLock: summarizeB128AccountLock(data), anomalyLogin: summarizeB128AnomalyLogin(data), secIncident: summarizeB128SecIncident(data) } : null), [data]);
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
      {checklistPanel(text.secAuditT, fill(text.secAuditS, {
        d: panels.secAudit.done, t: panels.secAudit.total, o: num(panels.secAudit.auditTotal), t2: num(panels.secAudit.audit30d),
      }), panels.secAudit.steps,
      text.secAuditSteps as Record<string, string>, text.secAuditNote)}
      {checklistPanel(text.permAuditT, fill(text.permAuditS, {
        d: panels.permAudit.done, t: panels.permAudit.total, o: num(panels.permAudit.reportsTotal), t2: num(panels.permAudit.blocks30d),
      }), panels.permAudit.steps,
      text.permAuditSteps as Record<string, string>, text.permAuditNote)}
      {checklistPanel(text.accessLogT, fill(text.accessLogS, {
        d: panels.accessLog.done, t: panels.accessLog.total, o: num(panels.accessLog.audit30d), t2: num(panels.accessLog.errors7d),
      }), panels.accessLog.steps,
      text.accessLogSteps as Record<string, string>, text.accessLogNote)}
      {checklistPanel(text.secretKeyT, fill(text.secretKeyS, {
        d: panels.secretKey.done, t: panels.secretKey.total, o: num(panels.secretKey.readableTables), t2: num(panels.secretKey.probeTotal),
      }), panels.secretKey.steps,
      text.secretKeySteps as Record<string, string>, text.secretKeyNote)}
      {checklistPanel(text.tokenT, fill(text.tokenS, {
        d: panels.token.done, t: panels.token.total, o: num(panels.token.pushCount), t2: num(panels.token.notificationPrefs),
      }), panels.token.steps,
      text.tokenSteps as Record<string, string>, text.tokenNote)}
      {checklistPanel(text.sessionT, fill(text.sessionS, {
        d: panels.session.done, t: panels.session.total, o: num(panels.session.members30d), t2: num(panels.session.membersTotal),
      }), panels.session.steps,
      text.sessionSteps as Record<string, string>, text.sessionNote)}
      {checklistPanel(text.passwordPolicyT, fill(text.passwordPolicyS, {
        d: panels.passwordPolicy.done, t: panels.passwordPolicy.total, o: num(panels.passwordPolicy.membersTotal), t2: num(panels.passwordPolicy.onboardingCompleted),
      }), panels.passwordPolicy.steps,
      text.passwordPolicySteps as Record<string, string>, text.passwordPolicyNote)}
      {checklistPanel(text.accountLockT, fill(text.accountLockS, {
        d: panels.accountLock.done, t: panels.accountLock.total, o: num(panels.accountLock.sanctionsTotal), t2: num(panels.accountLock.reports30d),
      }), panels.accountLock.steps,
      text.accountLockSteps as Record<string, string>, text.accountLockNote)}
      {checklistPanel(text.anomalyLoginT, fill(text.anomalyLoginS, {
        d: panels.anomalyLogin.done, t: panels.anomalyLogin.total, o: num(panels.anomalyLogin.errors24h), t2: num(panels.anomalyLogin.errors7d),
      }), panels.anomalyLogin.steps,
      text.anomalyLoginSteps as Record<string, string>, text.anomalyLoginNote)}
      {checklistPanel(text.secIncidentT, fill(text.secIncidentS, {
        d: panels.secIncident.done, t: panels.secIncident.total, o: num(panels.secIncident.supportOpen), t2: num(panels.secIncident.errors24h),
      }), panels.secIncident.steps,
      text.secIncidentSteps as Record<string, string>, text.secIncidentNote)}
    </section>
  );
}
