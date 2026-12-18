import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB117Daily, summarizeB117DataExport,
  summarizeB117FirstMeetup, summarizeB117FirstWeek,
  summarizeB117Incident, summarizeB117InviteConversion,
  summarizeB117Moderation, summarizeB117Onboarding,
  summarizeB117PrivacyRequests, summarizeB117Return,
  summarizeB117Spam, summarizeB117Weekly,
} from '../batch/batch117Tools';
import { loadBatch117Data, type Batch117Data } from './batch117Data';

/**
 * Batch unit 117 admin panels, lazy-loaded out of the admin chunk:
 * launch-gate closing round 4 (operator daily/weekly, incident,
 * data export, privacy requests, moderation, spam, onboarding,
 * first meetup, return signals, invite conversion, first week).
 * Owner steps stay blocked; unreadable sources show preparing.
 */
export default function Batch117AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch117Tools;
  const [data, setData] = useState<Batch117Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch117Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const panels = useMemo(() => (data ? {
    daily: summarizeB117Daily(data),
    weekly: summarizeB117Weekly(data),
    incident: summarizeB117Incident(data),
    exportsPanel: summarizeB117DataExport(data),
    privacy: summarizeB117PrivacyRequests(data),
    moderation: summarizeB117Moderation(data),
    spam: summarizeB117Spam(data),
    onboarding: summarizeB117Onboarding(data),
    firstMeetup: summarizeB117FirstMeetup(data),
    returning: summarizeB117Return(data),
    invite: summarizeB117InviteConversion(data),
    firstWeek: summarizeB117FirstWeek(data),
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

      {checklistPanel(text.dailyT, fill(text.dailyS, {
        d: panels.daily.done, t: panels.daily.total,
        e: num(panels.daily.errors24h), l: level(panels.daily.level),
        p: num(panels.daily.pendingReports),
        o: num(panels.daily.supportOpen),
      }), panels.daily.steps,
      text.dailySteps as Record<string, string>, text.dailyNote)}

      {checklistPanel(text.weeklyT, fill(text.weeklyS, {
        d: panels.weekly.done, t: panels.weekly.total,
        m: num(panels.weekly.members7d), p: num(panels.weekly.posts7d),
        r: num(panels.weekly.referrals7d),
      }), panels.weekly.steps,
      text.weeklySteps as Record<string, string>, text.weeklyNote)}

      {checklistPanel(text.incidentT, fill(text.incidentS, {
        d: panels.incident.done, t: panels.incident.total,
        l: level(panels.incident.level),
        e: num(panels.incident.errors24h),
        s: num(panels.incident.server24h),
      }), panels.incident.steps,
      text.incidentSteps as Record<string, string>, text.incidentNote)}

      {checklistPanel(text.exportT, fill(text.exportS, {
        d: panels.exportsPanel.done, t: panels.exportsPanel.total,
        n: num(panels.exportsPanel.exports),
        m: num(panels.exportsPanel.exports30d),
      }), panels.exportsPanel.steps,
      text.exportSteps as Record<string, string>, text.exportNote)}

      {checklistPanel(text.privacyT, fill(text.privacyS, {
        d: panels.privacy.done, t: panels.privacy.total,
        o: num(panels.privacy.open), n: num(panels.privacy.totalRequests),
      }), panels.privacy.steps,
      text.privacySteps as Record<string, string>, text.privacyNote)}

      {checklistPanel(text.moderationT, fill(text.moderationS, {
        d: panels.moderation.done, t: panels.moderation.total,
        p: num(panels.moderation.pending),
        h: num(panels.moderation.handled),
        a: num(panels.moderation.activeSanctions),
      }), panels.moderation.steps,
      text.moderationSteps as Record<string, string>, text.moderationNote)}

      {checklistPanel(text.spamT, fill(text.spamS, {
        d: panels.spam.done, t: panels.spam.total,
        b: num(panels.spam.blocks), r: num(panels.spam.repeatSanctioned),
      }), panels.spam.steps,
      text.spamSteps as Record<string, string>, text.spamNote)}

      {checklistPanel(text.onboardingT, fill(text.onboardingS, {
        d: panels.onboarding.done, t: panels.onboarding.total,
        c: num(panels.onboarding.completed),
        s: num(panels.onboarding.skipped),
        p: num(panels.onboarding.completionPercent),
      }), panels.onboarding.steps,
      text.onboardingSteps as Record<string, string>, text.onboardingNote)}

      {checklistPanel(text.firstMeetupT, fill(text.firstMeetupS, {
        d: panels.firstMeetup.done, t: panels.firstMeetup.total,
        m: num(panels.firstMeetup.meetupsUpcoming),
        g: num(panels.firstMeetup.rsvpsGoing),
        a: num(panels.firstMeetup.goingPerMeetup),
      }), panels.firstMeetup.steps,
      text.firstMeetupSteps as Record<string, string>,
      text.firstMeetupNote)}

      {checklistPanel(text.returnT, fill(text.returnS, {
        d: panels.returning.done, t: panels.returning.total,
        p: num(panels.returning.posts7d),
        m: num(panels.returning.posts30d),
        s: num(panels.returning.postWeekShare),
      }), panels.returning.steps,
      text.returnSteps as Record<string, string>, text.returnNote)}

      {checklistPanel(text.inviteT, fill(text.inviteS, {
        d: panels.invite.done, t: panels.invite.total,
        r: num(panels.invite.referrals30d),
        m: num(panels.invite.members30d),
        s: num(panels.invite.inviteSharePercent),
      }), panels.invite.steps,
      text.inviteSteps as Record<string, string>, text.inviteNote)}

      {checklistPanel(text.firstWeekT, fill(text.firstWeekS, {
        d: panels.firstWeek.done, t: panels.firstWeek.total,
        l: panels.firstWeek.launchDone,
        lt: panels.firstWeek.launchTotal,
        g: panels.firstWeek.gatesRemaining,
        e: num(panels.firstWeek.errors24h),
      }), panels.firstWeek.steps,
      text.firstWeekSteps as Record<string, string>, text.firstWeekNote)}
    </section>
  );
}
