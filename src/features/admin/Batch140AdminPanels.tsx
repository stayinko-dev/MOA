import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB140DocsUpdate, summarizeB140LaunchChecklist, summarizeB140ReadmeUpdate, summarizeB140VariableChecklist, summarizeB140EssentialVars13, summarizeB140SignupEssential, summarizeB140UsageEssential, summarizeB140SafetyEssential, summarizeB140LogoutEssential, summarizeB140ErrorVars, summarizeB140NetworkVars, summarizeB140DeviceVars,
} from '../batch/batch140Tools';
import { loadBatch140Data, type Batch140Data } from './batch140Data';

/** Batch unit 140 admin panels, lazy-loaded: docs and variable follow-up. */
export default function Batch140AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch140Tools;
  const [data, setData] = useState<Batch140Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch140Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { docsUpdate: summarizeB140DocsUpdate(data), launchChecklist: summarizeB140LaunchChecklist(data), readmeUpdate: summarizeB140ReadmeUpdate(data), variableChecklist: summarizeB140VariableChecklist(data), essentialVars13: summarizeB140EssentialVars13(data), signupEssential: summarizeB140SignupEssential(data), usageEssential: summarizeB140UsageEssential(data), safetyEssential: summarizeB140SafetyEssential(data), logoutEssential: summarizeB140LogoutEssential(data), errorVars: summarizeB140ErrorVars(data), networkVars: summarizeB140NetworkVars(data), deviceVars: summarizeB140DeviceVars(data) } : null), [data]);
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
      {checklistPanel(text.docsUpdateT, fill(text.docsUpdateS, {
        d: panels.docsUpdate.done, t: panels.docsUpdate.total, o: num(panels.docsUpdate.membersTotal), t2: num(panels.docsUpdate.postsTotal),
      }), panels.docsUpdate.steps,
      text.docsUpdateSteps as Record<string, string>, text.docsUpdateNote)}
      {checklistPanel(text.launchChecklistT, fill(text.launchChecklistS, {
        d: panels.launchChecklist.done, t: panels.launchChecklist.total, o: num(panels.launchChecklist.auditTotal), t2: num(panels.launchChecklist.errorsTotal),
      }), panels.launchChecklist.steps,
      text.launchChecklistSteps as Record<string, string>, text.launchChecklistNote)}
      {checklistPanel(text.readmeUpdateT, fill(text.readmeUpdateS, {
        d: panels.readmeUpdate.done, t: panels.readmeUpdate.total, o: num(panels.readmeUpdate.groupsTotal), t2: num(panels.readmeUpdate.challengesTotal),
      }), panels.readmeUpdate.steps,
      text.readmeUpdateSteps as Record<string, string>, text.readmeUpdateNote)}
      {checklistPanel(text.variableChecklistT, fill(text.variableChecklistS, {
        d: panels.variableChecklist.done, t: panels.variableChecklist.total, o: num(panels.variableChecklist.members7d), t2: num(panels.variableChecklist.posts7d),
      }), panels.variableChecklist.steps,
      text.variableChecklistSteps as Record<string, string>, text.variableChecklistNote)}
      {checklistPanel(text.essentialVars13T, fill(text.essentialVars13S, {
        d: panels.essentialVars13.done, t: panels.essentialVars13.total, o: num(panels.essentialVars13.onboardingCompleted), t2: num(panels.essentialVars13.rsvpsGoing),
      }), panels.essentialVars13.steps,
      text.essentialVars13Steps as Record<string, string>, text.essentialVars13Note)}
      {checklistPanel(text.signupEssentialT, fill(text.signupEssentialS, {
        d: panels.signupEssential.done, t: panels.signupEssential.total, o: num(panels.signupEssential.members7d), t2: num(panels.signupEssential.members30d),
      }), panels.signupEssential.steps,
      text.signupEssentialSteps as Record<string, string>, text.signupEssentialNote)}
      {checklistPanel(text.usageEssentialT, fill(text.usageEssentialS, {
        d: panels.usageEssential.done, t: panels.usageEssential.total, o: num(panels.usageEssential.posts7d), t2: num(panels.usageEssential.meetupsUpcoming),
      }), panels.usageEssential.steps,
      text.usageEssentialSteps as Record<string, string>, text.usageEssentialNote)}
      {checklistPanel(text.safetyEssentialT, fill(text.safetyEssentialS, {
        d: panels.safetyEssential.done, t: panels.safetyEssential.total, o: num(panels.safetyEssential.reportsTotal), t2: num(panels.safetyEssential.blocks),
      }), panels.safetyEssential.steps,
      text.safetyEssentialSteps as Record<string, string>, text.safetyEssentialNote)}
      {checklistPanel(text.logoutEssentialT, fill(text.logoutEssentialS, {
        d: panels.logoutEssential.done, t: panels.logoutEssential.total, o: num(panels.logoutEssential.membersTotal), t2: num(panels.logoutEssential.pushCount),
      }), panels.logoutEssential.steps,
      text.logoutEssentialSteps as Record<string, string>, text.logoutEssentialNote)}
      {checklistPanel(text.errorVarsT, fill(text.errorVarsS, {
        d: panels.errorVars.done, t: panels.errorVars.total, o: num(panels.errorVars.errors7d), t2: num(panels.errorVars.errorsTotal),
      }), panels.errorVars.steps,
      text.errorVarsSteps as Record<string, string>, text.errorVarsNote)}
      {checklistPanel(text.networkVarsT, fill(text.networkVarsS, {
        d: panels.networkVars.done, t: panels.networkVars.total, o: num(panels.networkVars.errors24h), t2: num(panels.networkVars.notificationsUnread30d),
      }), panels.networkVars.steps,
      text.networkVarsSteps as Record<string, string>, text.networkVarsNote)}
      {checklistPanel(text.deviceVarsT, fill(text.deviceVarsS, {
        d: panels.deviceVars.done, t: panels.deviceVars.total, o: num(panels.deviceVars.pushCount), t2: num(panels.deviceVars.notificationPrefs),
      }), panels.deviceVars.steps,
      text.deviceVarsSteps as Record<string, string>, text.deviceVarsNote)}
    </section>
  );
}
