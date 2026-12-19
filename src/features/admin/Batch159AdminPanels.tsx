import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB159SeedRun, summarizeB159SupplyRun, summarizeB159FocusRun, summarizeB159HostRecruitRun, summarizeB159GroupSupplyRun, summarizeB159MeetupSupplyRun, summarizeB159ChallengeSupplyRun, summarizeB159PostSupplyRun, summarizeB159PhotoSupplyRun, summarizeB159CommentSupplyRun, summarizeB159InviteSupplyRun, summarizeB159FirstActivityRun,
} from '../batch/batch159Tools';
import { loadBatch159Data, type Batch159Data } from './batch159Data';

/** Batch unit 159 admin panels, lazy-loaded: seed execution readiness. */
export default function Batch159AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch159Tools;
  const [data, setData] = useState<Batch159Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch159Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { seedRun: summarizeB159SeedRun(data), supplyRun: summarizeB159SupplyRun(data), focusRun: summarizeB159FocusRun(data), hostRecruitRun: summarizeB159HostRecruitRun(data), groupSupplyRun: summarizeB159GroupSupplyRun(data), meetupSupplyRun: summarizeB159MeetupSupplyRun(data), challengeSupplyRun: summarizeB159ChallengeSupplyRun(data), postSupplyRun: summarizeB159PostSupplyRun(data), photoSupplyRun: summarizeB159PhotoSupplyRun(data), commentSupplyRun: summarizeB159CommentSupplyRun(data), inviteSupplyRun: summarizeB159InviteSupplyRun(data), firstActivityRun: summarizeB159FirstActivityRun(data) } : null), [data]);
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
      {checklistPanel(text.seedRunT, fill(text.seedRunS, {
        d: panels.seedRun.done, t: panels.seedRun.total, o: num(panels.seedRun.seedGroups), t2: num(panels.seedRun.seedMeetups),
      }), panels.seedRun.steps,
      text.seedRunSteps as Record<string, string>, text.seedRunNote)}
      {checklistPanel(text.supplyRunT, fill(text.supplyRunS, {
        d: panels.supplyRun.done, t: panels.supplyRun.total, o: num(panels.supplyRun.groupsTotal), t2: num(panels.supplyRun.challengesTotal),
      }), panels.supplyRun.steps,
      text.supplyRunSteps as Record<string, string>, text.supplyRunNote)}
      {checklistPanel(text.focusRunT, fill(text.focusRunS, {
        d: panels.focusRun.done, t: panels.focusRun.total, o: num(panels.focusRun.seedGroups), t2: num(panels.focusRun.groupsTotal),
      }), panels.focusRun.steps,
      text.focusRunSteps as Record<string, string>, text.focusRunNote)}
      {checklistPanel(text.hostRecruitRunT, fill(text.hostRecruitRunS, {
        d: panels.hostRecruitRun.done, t: panels.hostRecruitRun.total, o: num(panels.hostRecruitRun.meetupsUpcoming), t2: num(panels.hostRecruitRun.rsvpsGoing),
      }), panels.hostRecruitRun.steps,
      text.hostRecruitRunSteps as Record<string, string>, text.hostRecruitRunNote)}
      {checklistPanel(text.groupSupplyRunT, fill(text.groupSupplyRunS, {
        d: panels.groupSupplyRun.done, t: panels.groupSupplyRun.total, o: num(panels.groupSupplyRun.groupsTotal), t2: num(panels.groupSupplyRun.seedGroups),
      }), panels.groupSupplyRun.steps,
      text.groupSupplyRunSteps as Record<string, string>, text.groupSupplyRunNote)}
      {checklistPanel(text.meetupSupplyRunT, fill(text.meetupSupplyRunS, {
        d: panels.meetupSupplyRun.done, t: panels.meetupSupplyRun.total, o: num(panels.meetupSupplyRun.meetupsUpcoming), t2: num(panels.meetupSupplyRun.seedMeetups),
      }), panels.meetupSupplyRun.steps,
      text.meetupSupplyRunSteps as Record<string, string>, text.meetupSupplyRunNote)}
      {checklistPanel(text.challengeSupplyRunT, fill(text.challengeSupplyRunS, {
        d: panels.challengeSupplyRun.done, t: panels.challengeSupplyRun.total, o: num(panels.challengeSupplyRun.challengesTotal), t2: num(panels.challengeSupplyRun.challenges30d),
      }), panels.challengeSupplyRun.steps,
      text.challengeSupplyRunSteps as Record<string, string>, text.challengeSupplyRunNote)}
      {checklistPanel(text.postSupplyRunT, fill(text.postSupplyRunS, {
        d: panels.postSupplyRun.done, t: panels.postSupplyRun.total, o: num(panels.postSupplyRun.postsTotal), t2: num(panels.postSupplyRun.posts30d),
      }), panels.postSupplyRun.steps,
      text.postSupplyRunSteps as Record<string, string>, text.postSupplyRunNote)}
      {checklistPanel(text.photoSupplyRunT, fill(text.photoSupplyRunS, {
        d: panels.photoSupplyRun.done, t: panels.photoSupplyRun.total, o: num(panels.photoSupplyRun.mediaImages), t2: num(panels.photoSupplyRun.mediaTotal),
      }), panels.photoSupplyRun.steps,
      text.photoSupplyRunSteps as Record<string, string>, text.photoSupplyRunNote)}
      {checklistPanel(text.commentSupplyRunT, fill(text.commentSupplyRunS, {
        d: panels.commentSupplyRun.done, t: panels.commentSupplyRun.total, o: num(panels.commentSupplyRun.commentsTotal), t2: num(panels.commentSupplyRun.comments30d),
      }), panels.commentSupplyRun.steps,
      text.commentSupplyRunSteps as Record<string, string>, text.commentSupplyRunNote)}
      {checklistPanel(text.inviteSupplyRunT, fill(text.inviteSupplyRunS, {
        d: panels.inviteSupplyRun.done, t: panels.inviteSupplyRun.total, o: num(panels.inviteSupplyRun.referrals), t2: num(panels.inviteSupplyRun.referrals30d),
      }), panels.inviteSupplyRun.steps,
      text.inviteSupplyRunSteps as Record<string, string>, text.inviteSupplyRunNote)}
      {checklistPanel(text.firstActivityRunT, fill(text.firstActivityRunS, {
        d: panels.firstActivityRun.done, t: panels.firstActivityRun.total, o: num(panels.firstActivityRun.onboardingCompleted), t2: num(panels.firstActivityRun.membersTotal),
      }), panels.firstActivityRun.steps,
      text.firstActivityRunSteps as Record<string, string>, text.firstActivityRunNote)}
    </section>
  );
}
