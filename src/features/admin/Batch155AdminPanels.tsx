import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB155DocsRun, summarizeB155SecurityRun, summarizeB155PermissionRun, summarizeB155TwoAccountRun, summarizeB155Admin2faRun, summarizeB155CaptchaRun, summarizeB155SecretRun, summarizeB155SessionRun, summarizeB155LockoutRun, summarizeB155AnomalyRun, summarizeB155AccessLogRun, summarizeB155TokenRun,
} from '../batch/batch155Tools';
import { loadBatch155Data, type Batch155Data } from './batch155Data';

/** Batch unit 155 admin panels, lazy-loaded: security execution readiness. */
export default function Batch155AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch155Tools;
  const [data, setData] = useState<Batch155Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch155Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { docsRun: summarizeB155DocsRun(data), securityRun: summarizeB155SecurityRun(data), permissionRun: summarizeB155PermissionRun(data), twoAccountRun: summarizeB155TwoAccountRun(data), admin2faRun: summarizeB155Admin2faRun(data), captchaRun: summarizeB155CaptchaRun(data), secretRun: summarizeB155SecretRun(data), sessionRun: summarizeB155SessionRun(data), lockoutRun: summarizeB155LockoutRun(data), anomalyRun: summarizeB155AnomalyRun(data), accessLogRun: summarizeB155AccessLogRun(data), tokenRun: summarizeB155TokenRun(data) } : null), [data]);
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
      {checklistPanel(text.docsRunT, fill(text.docsRunS, {
        d: panels.docsRun.done, t: panels.docsRun.total, o: num(panels.docsRun.membersTotal), t2: num(panels.docsRun.groupsTotal),
      }), panels.docsRun.steps,
      text.docsRunSteps as Record<string, string>, text.docsRunNote)}
      {checklistPanel(text.securityRunT, fill(text.securityRunS, {
        d: panels.securityRun.done, t: panels.securityRun.total, o: num(panels.securityRun.sanctionsTotal), t2: num(panels.securityRun.blocks),
      }), panels.securityRun.steps,
      text.securityRunSteps as Record<string, string>, text.securityRunNote)}
      {checklistPanel(text.permissionRunT, fill(text.permissionRunS, {
        d: panels.permissionRun.done, t: panels.permissionRun.total, o: num(panels.permissionRun.blocks), t2: num(panels.permissionRun.reportsTotal),
      }), panels.permissionRun.steps,
      text.permissionRunSteps as Record<string, string>, text.permissionRunNote)}
      {checklistPanel(text.twoAccountRunT, fill(text.twoAccountRunS, {
        d: panels.twoAccountRun.done, t: panels.twoAccountRun.total, o: num(panels.twoAccountRun.membersTotal), t2: num(panels.twoAccountRun.blocks30d),
      }), panels.twoAccountRun.steps,
      text.twoAccountRunSteps as Record<string, string>, text.twoAccountRunNote)}
      {checklistPanel(text.admin2faRunT, fill(text.admin2faRunS, {
        d: panels.admin2faRun.done, t: panels.admin2faRun.total, o: num(panels.admin2faRun.auditTotal), t2: num(panels.admin2faRun.membersTotal),
      }), panels.admin2faRun.steps,
      text.admin2faRunSteps as Record<string, string>, text.admin2faRunNote)}
      {checklistPanel(text.captchaRunT, fill(text.captchaRunS, {
        d: panels.captchaRun.done, t: panels.captchaRun.total, o: num(panels.captchaRun.members30d), t2: num(panels.captchaRun.reports30d),
      }), panels.captchaRun.steps,
      text.captchaRunSteps as Record<string, string>, text.captchaRunNote)}
      {checklistPanel(text.secretRunT, fill(text.secretRunS, {
        d: panels.secretRun.done, t: panels.secretRun.total, o: num(panels.secretRun.auditTotal), t2: num(panels.secretRun.errorsTotal),
      }), panels.secretRun.steps,
      text.secretRunSteps as Record<string, string>, text.secretRunNote)}
      {checklistPanel(text.sessionRunT, fill(text.sessionRunS, {
        d: panels.sessionRun.done, t: panels.sessionRun.total, o: num(panels.sessionRun.members7d), t2: num(panels.sessionRun.notificationsUnread30d),
      }), panels.sessionRun.steps,
      text.sessionRunSteps as Record<string, string>, text.sessionRunNote)}
      {checklistPanel(text.lockoutRunT, fill(text.lockoutRunS, {
        d: panels.lockoutRun.done, t: panels.lockoutRun.total, o: num(panels.lockoutRun.sanctionsTotal), t2: num(panels.lockoutRun.reports30d),
      }), panels.lockoutRun.steps,
      text.lockoutRunSteps as Record<string, string>, text.lockoutRunNote)}
      {checklistPanel(text.anomalyRunT, fill(text.anomalyRunS, {
        d: panels.anomalyRun.done, t: panels.anomalyRun.total, o: num(panels.anomalyRun.errors24h), t2: num(panels.anomalyRun.errors7d),
      }), panels.anomalyRun.steps,
      text.anomalyRunSteps as Record<string, string>, text.anomalyRunNote)}
      {checklistPanel(text.accessLogRunT, fill(text.accessLogRunS, {
        d: panels.accessLogRun.done, t: panels.accessLogRun.total, o: num(panels.accessLogRun.auditTotal), t2: num(panels.accessLogRun.audit30d),
      }), panels.accessLogRun.steps,
      text.accessLogRunSteps as Record<string, string>, text.accessLogRunNote)}
      {checklistPanel(text.tokenRunT, fill(text.tokenRunS, {
        d: panels.tokenRun.done, t: panels.tokenRun.total, o: num(panels.tokenRun.pushCount), t2: num(panels.tokenRun.notificationPrefs),
      }), panels.tokenRun.steps,
      text.tokenRunSteps as Record<string, string>, text.tokenRunNote)}
    </section>
  );
}
