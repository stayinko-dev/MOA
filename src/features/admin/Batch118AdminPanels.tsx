import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB118Handbook,
  summarizeB118IncidentNotice,
  summarizeB118BetaFeedback,
  summarizeB118SeedQuality,
  summarizeB118RegionFocus,
  summarizeB118CategoryFocus,
  summarizeB118HostRecruit,
  summarizeB118CommunityRules,
  summarizeB118SafetyGuide,
  summarizeB118LaunchComms,
} from '../batch/batch118Tools';
import { loadBatch118Data, type Batch118Data } from './batch118Data';

/**
 * Batch unit 118 admin panels, lazy-loaded out of the admin chunk:
 * launch-gate closing round 5 (handbook, incident notice, beta
 * feedback, seed quality, region/category focus, host recruiting,
 * community rules, safety guide, launch communications).
 */
export default function Batch118AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch118Tools;
  const [data, setData] = useState<Batch118Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch118Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const panels = useMemo(() => (data ? {
    handbook: summarizeB118Handbook(data),
    notice: summarizeB118IncidentNotice(data),
    feedback: summarizeB118BetaFeedback(data),
    seed: summarizeB118SeedQuality(data),
    region: summarizeB118RegionFocus(data),
    category: summarizeB118CategoryFocus(data),
    host: summarizeB118HostRecruit(data),
    rules: summarizeB118CommunityRules(data),
    safety: summarizeB118SafetyGuide(data),
    comms: summarizeB118LaunchComms(data),
  } : null), [data]);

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
  const level = (value: string | null) => (
    value === null ? text.unknown
      : (text.levels as Record<string, string>)[value] ?? value);

  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      {note(text.body)}

      {checklistPanel(text.handbookT, fill(text.handbookS, {
        d: panels.handbook.done, t: panels.handbook.total, dd: num(panels.handbook.dailyDone), wd: num(panels.handbook.weeklyDone),
      }), panels.handbook.steps,
      text.handbookSteps as Record<string, string>, text.handbookNote)}

      {checklistPanel(text.noticeT, fill(text.noticeS, {
        d: panels.notice.done, t: panels.notice.total, l: level(panels.notice.level), e: num(panels.notice.errors24h),
      }), panels.notice.steps,
      text.noticeSteps as Record<string, string>, text.noticeNote)}

      {checklistPanel(text.feedbackT, fill(text.feedbackS, {
        d: panels.feedback.done, t: panels.feedback.total, o: num(panels.feedback.open), n: num(panels.feedback.totalRequests), m: num(panels.feedback.support30d), s: num(panels.feedback.openSharePercent),
      }), panels.feedback.steps,
      text.feedbackSteps as Record<string, string>, text.feedbackNote)}

      {checklistPanel(text.seedT, fill(text.seedS, {
        d: panels.seed.done, t: panels.seed.total, g: num(panels.seed.seedGroups), m: num(panels.seed.seedMeetups), s: num(panels.seed.seedSharePercent),
      }), panels.seed.steps,
      text.seedSteps as Record<string, string>, text.seedNote)}

      {checklistPanel(text.regionT, fill(text.regionS, {
        d: panels.region.done, t: panels.region.total, g: num(panels.region.groupsTotal), m: num(panels.region.meetupsUpcoming), n: num(panels.region.meetups30d),
      }), panels.region.steps,
      text.regionSteps as Record<string, string>, text.regionNote)}

      {checklistPanel(text.categoryT, fill(text.categoryS, {
        d: panels.category.done, t: panels.category.total, c: num(panels.category.challengesTotal), m: num(panels.category.challenges30d), s: num(panels.category.recentSharePercent),
      }), panels.category.steps,
      text.categorySteps as Record<string, string>, text.categoryNote)}

      {checklistPanel(text.hostT, fill(text.hostS, {
        d: panels.host.done, t: panels.host.total, m: num(panels.host.meetups30d), g: num(panels.host.rsvpsGoing), u: num(panels.host.meetupsUpcoming),
      }), panels.host.steps,
      text.hostSteps as Record<string, string>, text.hostNote)}

      {checklistPanel(text.rulesT, fill(text.rulesS, {
        d: panels.rules.done, t: panels.rules.total, p: num(panels.rules.placeholders), u: panels.rules.unknownPages,
      }), panels.rules.steps,
      text.rulesSteps as Record<string, string>, text.rulesNote)}

      {checklistPanel(text.safetyT, fill(text.safetyS, {
        d: panels.safety.done, t: panels.safety.total, b: num(panels.safety.blocks), a: num(panels.safety.activeSanctions), r: num(panels.safety.repeatSanctioned),
      }), panels.safety.steps,
      text.safetySteps as Record<string, string>, text.safetyNote)}

      {checklistPanel(text.commsT, fill(text.commsS, {
        d: panels.comms.done, t: panels.comms.total, l: panels.comms.launchDone, lt: panels.comms.launchTotal, g: panels.comms.gatesRemaining,
      }), panels.comms.steps,
      text.commsSteps as Record<string, string>, text.commsNote)}
    </section>
  );
}
