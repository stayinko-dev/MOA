import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB116Admin2fa, summarizeB116Backup, summarizeB116BetaInvite,
  summarizeB116Captcha, summarizeB116Domain, summarizeB116LaunchDay,
  summarizeB116Native, summarizeB116ReportSla,
  summarizeB116SanctionPolicy, summarizeB116Seed, summarizeB116Store,
  summarizeB116Support,
} from '../batch/batch116Tools';
import { loadBatch116Data, type Batch116Data } from './batch116Data';

/**
 * Batch unit 116 admin panels, lazy-loaded out of the admin chunk:
 * launch-gate closing round 3 (beta invite, seed, support, report
 * SLA, sanction policy, backup, admin 2FA, captcha, domain,
 * native, store, launch day). Owner/dashboard steps stay blocked
 * until done; unreadable sources show preparing, never fake zero.
 */
export default function Batch116AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch116Tools;
  const [data, setData] = useState<Batch116Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch116Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const panels = useMemo(() => (data ? {
    invite: summarizeB116BetaInvite(data),
    seed: summarizeB116Seed(data),
    support: summarizeB116Support(data),
    sla: summarizeB116ReportSla(data.reports),
    sanction: summarizeB116SanctionPolicy(data.sanctions),
    backup: summarizeB116Backup(data),
    launch: summarizeB116LaunchDay(data),
  } : null), [data]);

  if (!data || !panels) return <p role="status">{copy.ops.loading}</p>;

  const fill = (template: string, values: Record<string, string | number>) => (
    Object.entries(values).reduce(
      (out, [key, value]) => out.replace(`{${key}}`, String(value)), template)
  );
  const note = (value: string) => (
    <p className="feed-sample-note">{value}</p>);
  const preparing = note(text.preparing);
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

      {checklistPanel(text.inviteT, fill(text.inviteS, {
        d: panels.invite.done, t: panels.invite.total,
        n: num(panels.invite.referrals),
      }), panels.invite.steps,
      text.inviteSteps as Record<string, string>, text.inviteNote)}

      {checklistPanel(text.seedT, fill(text.seedS, {
        d: panels.seed.done, t: panels.seed.total,
        g: num(panels.seed.seedGroups), m: num(panels.seed.seedMeetups),
      }), panels.seed.steps,
      text.seedSteps as Record<string, string>, text.seedNote)}

      {checklistPanel(text.supportT, fill(text.supportS, {
        d: panels.support.done, t: panels.support.total,
        o: num(panels.support.open), n: num(panels.support.totalRequests),
      }), panels.support.steps,
      text.supportSteps as Record<string, string>, text.supportNote)}

      <h4 className="home-section-title">{text.slaT}</h4>
      {panels.sla === null ? preparing : (
        <>
          {note(fill(text.slaS, {
            p: panels.sla.pending, b: panels.sla.breached,
            o: num(panels.sla.oldestDays), h: panels.sla.handled,
            y: panels.sla.withinSla ? text.yes : text.no,
          }))}
          {note(text.slaNote)}
        </>
      )}

      {checklistPanel(text.sanctionT, fill(text.sanctionS, {
        d: panels.sanction.done, t: panels.sanction.total,
        a: num(panels.sanction.active), n: num(panels.sanction.totalRows),
        r: num(panels.sanction.repeat),
      }), panels.sanction.steps,
      text.sanctionSteps as Record<string, string>, text.sanctionNote)}

      {checklistPanel(text.backupT, fill(text.backupS, {
        d: panels.backup.done, t: panels.backup.total,
        r: panels.backup.readable, p: panels.backup.probes,
      }), panels.backup.steps,
      text.backupSteps as Record<string, string>, text.backupNote)}

      {checklistPanel(text.twofaT, fill(text.checkS, {
        d: summarizeB116Admin2fa().done, t: summarizeB116Admin2fa().total,
      }), summarizeB116Admin2fa().steps,
      text.twofaSteps as Record<string, string>, text.twofaNote)}

      {checklistPanel(text.captchaT, fill(text.checkS, {
        d: summarizeB116Captcha().done, t: summarizeB116Captcha().total,
      }), summarizeB116Captcha().steps,
      text.captchaSteps as Record<string, string>, text.captchaNote)}

      {checklistPanel(text.domainT, fill(text.checkS, {
        d: summarizeB116Domain().done, t: summarizeB116Domain().total,
      }), summarizeB116Domain().steps,
      text.domainSteps as Record<string, string>, text.domainNote)}

      {checklistPanel(text.nativeT, fill(text.checkS, {
        d: summarizeB116Native().done, t: summarizeB116Native().total,
      }), summarizeB116Native().steps,
      text.nativeSteps as Record<string, string>, text.nativeNote)}

      {checklistPanel(text.storeT, fill(text.checkS, {
        d: summarizeB116Store().done, t: summarizeB116Store().total,
      }), summarizeB116Store().steps,
      text.storeSteps as Record<string, string>, text.storeNote)}

      {checklistPanel(text.launchT, fill(text.launchS, {
        d: panels.launch.done, t: panels.launch.total,
        g: panels.launch.gatesRemaining,
        m: panels.launch.masterReady,
        p: num(panels.launch.placeholders),
      }), panels.launch.steps,
      text.launchSteps as Record<string, string>, text.launchNote)}
    </section>
  );
}
