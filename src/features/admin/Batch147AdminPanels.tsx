import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB147GrowthRun, summarizeB147InviteGrowthRun, summarizeB147RevisitRun, summarizeB147FirstActivityRun, summarizeB147FirstMeetupRun, summarizeB147HostGrowthRun, summarizeB147GroupGrowthRun, summarizeB147ChallengeGrowthRun, summarizeB147PostGrowthRun, summarizeB147CommentGrowthRun, summarizeB147RecommendRun, summarizeB147RetentionRun,
} from '../batch/batch147Tools';
import { loadBatch147Data, type Batch147Data } from './batch147Data';

/** Batch unit 147 admin panels, lazy-loaded: growth execution readiness. */
export default function Batch147AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch147Tools;
  const [data, setData] = useState<Batch147Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch147Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { growthRun: summarizeB147GrowthRun(data), inviteGrowthRun: summarizeB147InviteGrowthRun(data), revisitRun: summarizeB147RevisitRun(data), firstActivityRun: summarizeB147FirstActivityRun(data), firstMeetupRun: summarizeB147FirstMeetupRun(data), hostGrowthRun: summarizeB147HostGrowthRun(data), groupGrowthRun: summarizeB147GroupGrowthRun(data), challengeGrowthRun: summarizeB147ChallengeGrowthRun(data), postGrowthRun: summarizeB147PostGrowthRun(data), commentGrowthRun: summarizeB147CommentGrowthRun(data), recommendRun: summarizeB147RecommendRun(data), retentionRun: summarizeB147RetentionRun(data) } : null), [data]);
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
      {checklistPanel(text.growthRunT, fill(text.growthRunS, {
        d: panels.growthRun.done, t: panels.growthRun.total, o: num(panels.growthRun.members30d), t2: num(panels.growthRun.members7d),
      }), panels.growthRun.steps,
      text.growthRunSteps as Record<string, string>, text.growthRunNote)}
      {checklistPanel(text.inviteGrowthRunT, fill(text.inviteGrowthRunS, {
        d: panels.inviteGrowthRun.done, t: panels.inviteGrowthRun.total, o: num(panels.inviteGrowthRun.referrals), t2: num(panels.inviteGrowthRun.referrals7d),
      }), panels.inviteGrowthRun.steps,
      text.inviteGrowthRunSteps as Record<string, string>, text.inviteGrowthRunNote)}
      {checklistPanel(text.revisitRunT, fill(text.revisitRunS, {
        d: panels.revisitRun.done, t: panels.revisitRun.total, o: num(panels.revisitRun.members7d), t2: num(panels.revisitRun.posts7d),
      }), panels.revisitRun.steps,
      text.revisitRunSteps as Record<string, string>, text.revisitRunNote)}
      {checklistPanel(text.firstActivityRunT, fill(text.firstActivityRunS, {
        d: panels.firstActivityRun.done, t: panels.firstActivityRun.total, o: num(panels.firstActivityRun.onboardingCompleted), t2: num(panels.firstActivityRun.posts7d),
      }), panels.firstActivityRun.steps,
      text.firstActivityRunSteps as Record<string, string>, text.firstActivityRunNote)}
      {checklistPanel(text.firstMeetupRunT, fill(text.firstMeetupRunS, {
        d: panels.firstMeetupRun.done, t: panels.firstMeetupRun.total, o: num(panels.firstMeetupRun.meetupsUpcoming), t2: num(panels.firstMeetupRun.rsvpsGoing),
      }), panels.firstMeetupRun.steps,
      text.firstMeetupRunSteps as Record<string, string>, text.firstMeetupRunNote)}
      {checklistPanel(text.hostGrowthRunT, fill(text.hostGrowthRunS, {
        d: panels.hostGrowthRun.done, t: panels.hostGrowthRun.total, o: num(panels.hostGrowthRun.groupsTotal), t2: num(panels.hostGrowthRun.meetupsUpcoming),
      }), panels.hostGrowthRun.steps,
      text.hostGrowthRunSteps as Record<string, string>, text.hostGrowthRunNote)}
      {checklistPanel(text.groupGrowthRunT, fill(text.groupGrowthRunS, {
        d: panels.groupGrowthRun.done, t: panels.groupGrowthRun.total, o: num(panels.groupGrowthRun.groupsTotal), t2: num(panels.groupGrowthRun.seedGroups),
      }), panels.groupGrowthRun.steps,
      text.groupGrowthRunSteps as Record<string, string>, text.groupGrowthRunNote)}
      {checklistPanel(text.challengeGrowthRunT, fill(text.challengeGrowthRunS, {
        d: panels.challengeGrowthRun.done, t: panels.challengeGrowthRun.total, o: num(panels.challengeGrowthRun.challengesTotal), t2: num(panels.challengeGrowthRun.challenges30d),
      }), panels.challengeGrowthRun.steps,
      text.challengeGrowthRunSteps as Record<string, string>, text.challengeGrowthRunNote)}
      {checklistPanel(text.postGrowthRunT, fill(text.postGrowthRunS, {
        d: panels.postGrowthRun.done, t: panels.postGrowthRun.total, o: num(panels.postGrowthRun.posts30d), t2: num(panels.postGrowthRun.posts7d),
      }), panels.postGrowthRun.steps,
      text.postGrowthRunSteps as Record<string, string>, text.postGrowthRunNote)}
      {checklistPanel(text.commentGrowthRunT, fill(text.commentGrowthRunS, {
        d: panels.commentGrowthRun.done, t: panels.commentGrowthRun.total, o: num(panels.commentGrowthRun.comments30d), t2: num(panels.commentGrowthRun.likes30d),
      }), panels.commentGrowthRun.steps,
      text.commentGrowthRunSteps as Record<string, string>, text.commentGrowthRunNote)}
      {checklistPanel(text.recommendRunT, fill(text.recommendRunS, {
        d: panels.recommendRun.done, t: panels.recommendRun.total, o: num(panels.recommendRun.followsTotal), t2: num(panels.recommendRun.follows30d),
      }), panels.recommendRun.steps,
      text.recommendRunSteps as Record<string, string>, text.recommendRunNote)}
      {checklistPanel(text.retentionRunT, fill(text.retentionRunS, {
        d: panels.retentionRun.done, t: panels.retentionRun.total, o: num(panels.retentionRun.membersTotal), t2: num(panels.retentionRun.members30d),
      }), panels.retentionRun.steps,
      text.retentionRunSteps as Record<string, string>, text.retentionRunNote)}
    </section>
  );
}
