import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB165DocsRun, summarizeB165GrowthRun, summarizeB165InviteGrowthRun, summarizeB165RevisitRun, summarizeB165FirstActivityRun, summarizeB165FirstMeetupRun, summarizeB165HostGrowthRun, summarizeB165GroupGrowthRun, summarizeB165ChallengeGrowthRun, summarizeB165PostGrowthRun, summarizeB165CommentGrowthRun, summarizeB165RecommendationRun,
} from '../batch/batch165Tools';
import { loadBatch165Data, type Batch165Data } from './batch165Data';

/** Batch unit 165 admin panels, lazy-loaded: growth execution readiness. */
export default function Batch165AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch165Tools;
  const [data, setData] = useState<Batch165Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch165Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { docsRun: summarizeB165DocsRun(data), growthRun: summarizeB165GrowthRun(data), inviteGrowthRun: summarizeB165InviteGrowthRun(data), revisitRun: summarizeB165RevisitRun(data), firstActivityRun: summarizeB165FirstActivityRun(data), firstMeetupRun: summarizeB165FirstMeetupRun(data), hostGrowthRun: summarizeB165HostGrowthRun(data), groupGrowthRun: summarizeB165GroupGrowthRun(data), challengeGrowthRun: summarizeB165ChallengeGrowthRun(data), postGrowthRun: summarizeB165PostGrowthRun(data), commentGrowthRun: summarizeB165CommentGrowthRun(data), recommendationRun: summarizeB165RecommendationRun(data) } : null), [data]);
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
      {checklistPanel(text.growthRunT, fill(text.growthRunS, {
        d: panels.growthRun.done, t: panels.growthRun.total, o: num(panels.growthRun.members30d), t2: num(panels.growthRun.members7d),
      }), panels.growthRun.steps,
      text.growthRunSteps as Record<string, string>, text.growthRunNote)}
      {checklistPanel(text.inviteGrowthRunT, fill(text.inviteGrowthRunS, {
        d: panels.inviteGrowthRun.done, t: panels.inviteGrowthRun.total, o: num(panels.inviteGrowthRun.referrals30d), t2: num(panels.inviteGrowthRun.referrals),
      }), panels.inviteGrowthRun.steps,
      text.inviteGrowthRunSteps as Record<string, string>, text.inviteGrowthRunNote)}
      {checklistPanel(text.revisitRunT, fill(text.revisitRunS, {
        d: panels.revisitRun.done, t: panels.revisitRun.total, o: num(panels.revisitRun.posts7d), t2: num(panels.revisitRun.members7d),
      }), panels.revisitRun.steps,
      text.revisitRunSteps as Record<string, string>, text.revisitRunNote)}
      {checklistPanel(text.firstActivityRunT, fill(text.firstActivityRunS, {
        d: panels.firstActivityRun.done, t: panels.firstActivityRun.total, o: num(panels.firstActivityRun.onboardingCompleted), t2: num(panels.firstActivityRun.membersTotal),
      }), panels.firstActivityRun.steps,
      text.firstActivityRunSteps as Record<string, string>, text.firstActivityRunNote)}
      {checklistPanel(text.firstMeetupRunT, fill(text.firstMeetupRunS, {
        d: panels.firstMeetupRun.done, t: panels.firstMeetupRun.total, o: num(panels.firstMeetupRun.meetupsUpcoming), t2: num(panels.firstMeetupRun.rsvpsGoing),
      }), panels.firstMeetupRun.steps,
      text.firstMeetupRunSteps as Record<string, string>, text.firstMeetupRunNote)}
      {checklistPanel(text.hostGrowthRunT, fill(text.hostGrowthRunS, {
        d: panels.hostGrowthRun.done, t: panels.hostGrowthRun.total, o: num(panels.hostGrowthRun.meetups30d), t2: num(panels.hostGrowthRun.meetupsUpcoming),
      }), panels.hostGrowthRun.steps,
      text.hostGrowthRunSteps as Record<string, string>, text.hostGrowthRunNote)}
      {checklistPanel(text.groupGrowthRunT, fill(text.groupGrowthRunS, {
        d: panels.groupGrowthRun.done, t: panels.groupGrowthRun.total, o: num(panels.groupGrowthRun.groupsTotal), t2: num(panels.groupGrowthRun.seedGroups),
      }), panels.groupGrowthRun.steps,
      text.groupGrowthRunSteps as Record<string, string>, text.groupGrowthRunNote)}
      {checklistPanel(text.challengeGrowthRunT, fill(text.challengeGrowthRunS, {
        d: panels.challengeGrowthRun.done, t: panels.challengeGrowthRun.total, o: num(panels.challengeGrowthRun.challenges30d), t2: num(panels.challengeGrowthRun.challengesTotal),
      }), panels.challengeGrowthRun.steps,
      text.challengeGrowthRunSteps as Record<string, string>, text.challengeGrowthRunNote)}
      {checklistPanel(text.postGrowthRunT, fill(text.postGrowthRunS, {
        d: panels.postGrowthRun.done, t: panels.postGrowthRun.total, o: num(panels.postGrowthRun.posts30d), t2: num(panels.postGrowthRun.postsTotal),
      }), panels.postGrowthRun.steps,
      text.postGrowthRunSteps as Record<string, string>, text.postGrowthRunNote)}
      {checklistPanel(text.commentGrowthRunT, fill(text.commentGrowthRunS, {
        d: panels.commentGrowthRun.done, t: panels.commentGrowthRun.total, o: num(panels.commentGrowthRun.comments30d), t2: num(panels.commentGrowthRun.commentsTotal),
      }), panels.commentGrowthRun.steps,
      text.commentGrowthRunSteps as Record<string, string>, text.commentGrowthRunNote)}
      {checklistPanel(text.recommendationRunT, fill(text.recommendationRunS, {
        d: panels.recommendationRun.done, t: panels.recommendationRun.total, o: num(panels.recommendationRun.topicsTotal), t2: num(panels.recommendationRun.followsTotal),
      }), panels.recommendationRun.steps,
      text.recommendationRunSteps as Record<string, string>, text.recommendationRunNote)}
    </section>
  );
}
